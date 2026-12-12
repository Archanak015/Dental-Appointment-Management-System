require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { Sequelize, DataTypes } = require('sequelize');
const Twilio = require('twilio');

const app = express();
app.use(express.json());

// --- CORS CONFIGURATION ---
const rawCorsOrigins = process.env.CORS_ORIGINS || process.env.CLIENT_URL || '';
const allowedOrigins = rawCorsOrigins
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

if (process.env.NODE_ENV !== 'production' && allowedOrigins.length > 0 && !allowedOrigins.includes('http://localhost:3000')) {
  allowedOrigins.push('http://localhost:3000');
}

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (e.g., server-to-server, curl, Render health checks)
      if (!origin) return callback(null, true);

      const normalizedOrigin = origin.replace(/\/+$/, '');
      if (allowedOrigins.length === 0 || allowedOrigins.includes('*') || allowedOrigins.includes(normalizedOrigin)) {
        return callback(null, true);
      }

      return callback(new Error(`CORS policy: Origin ${origin} is not allowed`));
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// --- 1. CONNECT TO DATABASE (LOCAL OR CLOUD MYSQL) ---
function createSequelizeInstance() {
  const connectionUrl = process.env.DATABASE_URL || process.env.MYSQL_URL;
  const defaultHost = process.env.NODE_ENV === 'production' ? '' : 'localhost';
  const dbHost = process.env.DB_HOST || process.env.MYSQLHOST || defaultHost;
  const dbPort = Number(process.env.DB_PORT || process.env.MYSQLPORT || 3306);
  const dbName = process.env.DB_NAME || process.env.MYSQLDATABASE || 'dental_db';
  const dbUser = process.env.DB_USER || process.env.MYSQLUSER || 'root';
  const dbPassword = process.env.DB_PASSWORD ?? process.env.MYSQLPASSWORD ?? '';

  let sslEnabled = process.env.DB_SSL === 'true';
  let parsedConfig = {
    host: dbHost,
    port: dbPort,
    database: dbName,
    username: dbUser,
    password: dbPassword,
  };

  if (connectionUrl) {
    const parsed = new URL(connectionUrl);
    const sslMode = parsed.searchParams.get('ssl-mode') || parsed.searchParams.get('sslmode');
    if (sslMode && sslMode.toUpperCase() !== 'DISABLED') {
      sslEnabled = true;
    }

    parsedConfig = {
      host: parsed.hostname,
      port: Number(parsed.port || 3306),
      database: parsed.pathname.replace(/^\//, ''),
      username: decodeURIComponent(parsed.username),
      password: decodeURIComponent(parsed.password),
    };
  }

  const dialectOptions = {};
  if (sslEnabled) {
    dialectOptions.ssl = {
      require: true,
      rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED === 'true',
    };
  }

  return new Sequelize(parsedConfig.database, parsedConfig.username, parsedConfig.password, {
    host: parsedConfig.host,
    port: parsedConfig.port,
    dialect: 'mysql',
    dialectOptions,
    logging: false,
    pool: {
      max: 5,
      min: 0,
      acquire: 30000,
      idle: 10000,
    },
  });
}

const sequelize = createSequelizeInstance();

// --- 2. DEFINE MODELS ---
const User = sequelize.define('User', {
  username: DataTypes.STRING,
  phone: DataTypes.STRING,
  email: DataTypes.STRING,
  age: DataTypes.STRING,
  role: { type: DataTypes.STRING, defaultValue: 'patient' },
});

const Appointment = sequelize.define('Appointment', {
  date: DataTypes.STRING,
  time: DataTypes.STRING,
  service: DataTypes.STRING,
  status: { type: DataTypes.STRING, defaultValue: 'pending' },
  rating: { type: DataTypes.INTEGER, defaultValue: 0 },
  review: { type: DataTypes.STRING, defaultValue: '' },
  isVisible: { type: DataTypes.BOOLEAN, defaultValue: false },
  totalSittings: { type: DataTypes.INTEGER, defaultValue: 1 },
  currentSitting: { type: DataTypes.INTEGER, defaultValue: 0 },
});

const ClinicInfo = sequelize.define('ClinicInfo', {
  openTime: DataTypes.STRING,
  closeTime: DataTypes.STRING,
  days: DataTypes.STRING,
  address: DataTypes.STRING,
  contactPhone: DataTypes.STRING,
  contactEmail: DataTypes.STRING,
});

User.hasMany(Appointment);
Appointment.belongsTo(User);

let dbConnected = false;

// --- OPTIONAL TWILIO SMS CLIENT ---
const hasTwilioCreds = Boolean(
  process.env.TWILIO_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_PHONE
);

let twilioClient = null;
if (hasTwilioCreds) {
  try {
    twilioClient = new Twilio(process.env.TWILIO_SID, process.env.TWILIO_AUTH_TOKEN);
    console.log('📱 Twilio SMS enabled.');
  } catch (error) {
    console.warn('⚠️ Invalid Twilio credentials, disabling SMS (Demo OTP mode active):', error.message);
    twilioClient = null;
  }
} else {
  console.log('ℹ️ Twilio credentials not set. SMS disabled; running in Demo OTP mode (OTP: 123456).');
}

async function sendSms(to, body) {
  if (!twilioClient || !to) {
    return { sent: false, demoMode: true };
  }
  await twilioClient.messages.create({
    body,
    from: process.env.TWILIO_PHONE,
    to,
  });
  return { sent: true, demoMode: false };
}

// --- 3. ROUTES ---
app.get('/', (req, res) => {
  res.json({
    message: 'Dental Appointment API is running successfully!',
    status: 'ok',
    database: dbConnected ? 'connected' : 'disconnected',
    otpMode: twilioClient ? 'twilio' : 'demo',
  });
});

app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    database: dbConnected ? 'connected' : 'disconnected',
    otpMode: twilioClient ? 'twilio' : 'demo',
  });
});

const otpStore = {};
const DEMO_OTP = '123456';

app.post('/send-otp', async (req, res) => {
  const { phone, name } = req.body || {};
  if (!phone) {
    return res.status(400).json({ success: false, message: 'Phone number is required' });
  }

  const formattedNum = String(phone).startsWith('+') ? String(phone) : '+91' + phone;

  if (!twilioClient) {
    otpStore[formattedNum] = DEMO_OTP;
    console.log(`🔑 DEMO OTP for ${formattedNum}: ${DEMO_OTP}`);
    return res.json({
      success: true,
      message: `Demo Mode: Use OTP ${DEMO_OTP}`,
      demoMode: true,
    });
  }

  const otp = Math.floor(100000 + Math.random() * 900000);
  otpStore[formattedNum] = otp;
  console.log(`🔑 GENERATED OTP for ${formattedNum}: ${otp}`);

  try {
    await sendSms(formattedNum, `Hello ${name || 'User'}, your OTP is: ${otp}`);
    return res.json({ success: true, message: 'OTP Sent', demoMode: false });
  } catch (error) {
    console.error('Twilio send error:', error.message);
    return res.status(500).json({ success: false, message: 'Failed to send SMS' });
  }
});

app.post('/verify-otp', (req, res) => {
  const { phone, otp } = req.body || {};
  if (!phone || !otp) {
    return res.status(400).json({ success: false, message: 'Phone and OTP are required' });
  }

  const formattedNum = String(phone).startsWith('+') ? String(phone) : '+91' + phone;
  const savedOtp = otpStore[formattedNum];
  const isDemoFallbackValid = !twilioClient && String(otp) === DEMO_OTP;

  if ((savedOtp && String(savedOtp) === String(otp)) || isDemoFallbackValid) {
    delete otpStore[formattedNum];
    return res.json({ success: true, message: 'Verification Successful' });
  }

  return res.status(400).json({ success: false, message: 'Invalid or Expired OTP' });
});

app.post('/register', async (req, res) => {
  const { username, phone, secret } = req.body || {};
  if (!username || !phone) {
    return res.status(400).json({ message: 'Username and phone are required' });
  }

  const formattedPhone = String(phone).startsWith('+') ? String(phone) : '+91' + phone;
  const adminSecret = process.env.ADMIN_SECRET;
  let role = 'patient';

  if (secret) {
    if (!adminSecret) {
      return res.status(503).json({ message: 'Doctor portal secret is not configured on the server' });
    }
    if (secret !== adminSecret) {
      return res.status(401).json({ message: 'Invalid doctor secret code' });
    }
    role = 'admin';
  }

  try {
    let user = await User.findOne({ where: { phone: formattedPhone } });
    if (!user) {
      user = await User.create({ username, phone: formattedPhone, role });
    } else if (role === 'admin') {
      user.role = 'admin';
      user.username = username;
      await user.save();
    }
    res.json(user);
  } catch (e) {
    res.status(500).json({ message: 'Registration failed', error: e.message });
  }
});

app.post('/book', async (req, res) => {
  const { date, service, UserId, totalSittings } = req.body || {};
  if (!date || !service || !UserId) {
    return res.status(400).json({ message: 'date, service, and UserId are required' });
  }
  try {
    const appt = await Appointment.create({
      date,
      service,
      UserId,
      totalSittings: totalSittings || 1,
    });
    res.json(appt);
  } catch (e) {
    res.status(500).json({ message: 'Booking failed', error: e.message });
  }
});

app.get('/my-appointments/:userId', async (req, res) => {
  try {
    const list = await Appointment.findAll({
      where: { UserId: req.params.userId },
      order: [['createdAt', 'DESC']],
    });
    res.json(list);
  } catch (e) {
    res.status(500).json({ message: 'Failed to load appointments', error: e.message });
  }
});

app.get('/appointments', async (req, res) => {
  try {
    const list = await Appointment.findAll({
      include: User,
      order: [
        ['date', 'ASC'],
        ['time', 'ASC'],
      ],
    });
    res.json(list);
  } catch (e) {
    res.status(500).json({ message: 'Failed to load appointments', error: e.message });
  }
});

app.get('/reviews', async (req, res) => {
  try {
    const reviews = await Appointment.findAll({
      where: { isVisible: true, status: 'completed' },
      include: [{ model: User, attributes: ['username'] }],
      order: [['updatedAt', 'DESC']],
    });
    res.json(reviews);
  } catch (e) {
    res.status(500).json({ message: 'Failed to load reviews', error: e.message });
  }
});

app.put('/accept/:id', async (req, res) => {
  const { time } = req.body || {};
  if (!time) {
    return res.status(400).json({ message: 'Appointment time is required' });
  }
  try {
    const appt = await Appointment.findByPk(req.params.id, { include: User });
    if (!appt) return res.status(404).json({ message: 'Not Found' });

    appt.status = 'confirmed';
    appt.time = time;
    await appt.save();

    try {
      const sms = await sendSms(
        appt.User?.phone,
        `Hello ${appt.User?.username || 'Patient'}, appointment confirmed for ${appt.service} on ${appt.date} at ${time}.`
      );
      return res.json({ message: sms.sent ? 'Confirmed & SMS Sent' : 'Confirmed' });
    } catch (e) {
      return res.json({ message: 'Confirmed (SMS Failed)' });
    }
  } catch (e) {
    res.status(500).json({ message: 'Error confirming appointment', error: e.message });
  }
});

app.put('/complete/:id', async (req, res) => {
  try {
    const appt = await Appointment.findByPk(req.params.id, { include: User });
    if (!appt) return res.status(404).json({ message: 'Not Found' });

    appt.status = 'completed';
    await appt.save();

    try {
      const sms = await sendSms(
        appt.User?.phone,
        `Your appointment for ${appt.service} on ${appt.date} is complete. Thank you for choosing Amrutha Dental Clinic.`
      );
      return res.json({ message: sms.sent ? 'Completed & SMS Sent' : 'Completed' });
    } catch (e) {
      return res.json({ message: 'Completed (SMS Failed)' });
    }
  } catch (e) {
    res.status(500).json({ message: 'Error completing appointment', error: e.message });
  }
});

app.put('/complete-sitting/:id', async (req, res) => {
  const { nextDate, nextTime } = req.body || {};
  try {
    const appt = await Appointment.findByPk(req.params.id, { include: User });
    if (!appt) return res.status(404).json({ message: 'Not Found' });

    const nextSittingCount = appt.currentSitting + 1;

    if (nextSittingCount < appt.totalSittings) {
      if (!nextDate || !nextTime) {
        return res.status(400).json({ message: 'nextDate and nextTime are required for remaining sittings' });
      }
      appt.currentSitting = nextSittingCount;
      appt.date = nextDate;
      appt.time = nextTime;
      appt.status = 'confirmed';
      await appt.save();

      try {
        const sms = await sendSms(
          appt.User?.phone,
          `Sitting ${appt.currentSitting} for ${appt.service} is done. Next sitting: ${nextDate} at ${nextTime}.`
        );
        return res.json({ message: sms.sent ? 'Sitting Updated & SMS Sent' : 'Sitting Updated' });
      } catch (e) {
        return res.json({ message: 'Sitting Updated (SMS Failed)' });
      }
    } else {
      appt.currentSitting = nextSittingCount;
      appt.status = 'completed';
      await appt.save();

      try {
        const sms = await sendSms(
          appt.User?.phone,
          `Treatment for ${appt.service} is fully completed! Thank you for choosing Amrutha Dental Clinic.`
        );
        return res.json({
          message: sms.sent ? 'Treatment Completed & Final SMS Sent' : 'Treatment Completed',
        });
      } catch (e) {
        return res.json({ message: 'Treatment Completed (SMS Failed)' });
      }
    }
  } catch (e) {
    res.status(500).json({ message: 'Error updating sitting', error: e.message });
  }
});

app.put('/decline/:id', async (req, res) => {
  try {
    const appt = await Appointment.findByPk(req.params.id, { include: User });
    if (!appt) return res.status(404).json({ message: 'Not found' });

    appt.status = 'cancelled';
    await appt.save();

    try {
      const sms = await sendSms(
        appt.User?.phone,
        `Appointment on ${appt.date} has been CANCELLED.`
      );
      return res.json({ message: sms.sent ? 'Cancelled & SMS Sent' : 'Cancelled' });
    } catch (e) {
      return res.json({ message: 'Cancelled (SMS Failed)' });
    }
  } catch (e) {
    res.status(500).json({ message: 'Error cancelling appointment' });
  }
});

app.delete('/appointment/:id', async (req, res) => {
  try {
    const result = await Appointment.destroy({ where: { id: req.params.id } });
    res.json({ message: result ? 'Deleted' : 'Not Found' });
  } catch (e) {
    res.status(500).json({ message: 'Delete failed', error: e.message });
  }
});

app.get('/info', async (req, res) => {
  try {
    const info = await ClinicInfo.findOne();
    res.json(info);
  } catch (e) {
    res.status(500).json({ message: 'Failed to load clinic info', error: e.message });
  }
});

app.put('/info', async (req, res) => {
  try {
    const info = await ClinicInfo.findOne();
    if (!info) {
      const created = await ClinicInfo.create(req.body || {});
      return res.json(created);
    }
    await info.update(req.body || {});
    res.json(info);
  } catch (e) {
    res.status(500).json({ message: 'Failed to update clinic info', error: e.message });
  }
});

app.put('/user/:id', async (req, res) => {
  try {
    const user = await User.findByPk(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    const { username, email, age } = req.body || {};
    if (username) user.username = username;
    if (email !== undefined) user.email = email;
    if (age !== undefined) user.age = age;
    await user.save();
    res.json(user);
  } catch (e) {
    res.status(500).json({ message: 'Profile update failed', error: e.message });
  }
});

app.put('/feedback/:id', async (req, res) => {
  const { rating, review } = req.body || {};
  if (!rating || Number(rating) < 1 || Number(rating) > 5) {
    return res.status(400).json({ message: 'Rating between 1 and 5 is required' });
  }
  try {
    const appt = await Appointment.findByPk(req.params.id);
    if (!appt) return res.status(404).json({ message: 'Appointment not found' });
    appt.rating = rating;
    appt.review = review || '';
    await appt.save();
    res.json({ message: 'Feedback Submitted' });
  } catch (e) {
    res.status(500).json({ message: 'Feedback failed', error: e.message });
  }
});

app.put('/feedback-visibility/:id', async (req, res) => {
  try {
    const appt = await Appointment.findByPk(req.params.id);
    if (!appt) return res.status(404).json({ message: 'Appointment not found' });
    appt.isVisible = Boolean(req.body?.isVisible);
    await appt.save();
    res.json({ message: 'Visibility Updated' });
  } catch (e) {
    res.status(500).json({ message: 'Visibility update failed', error: e.message });
  }
});

app.use((err, req, res, next) => {
  if (err && err.message && err.message.startsWith('CORS policy:')) {
    return res.status(403).json({ message: err.message });
  }
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Invalid JSON payload' });
  }
  return res.status(500).json({ message: 'Internal server error' });
});

// --- 4. STARTUP SEQUENCE: AUTHENTICATE -> SYNC -> LISTEN ---
async function startServer() {
  if (process.env.NODE_ENV === 'production' && allowedOrigins.length === 0) {
    console.warn('⚠️ CORS_ORIGINS is not set in production. Allowing all origins.');
  }

  await sequelize.authenticate();
  const syncOptions = process.env.DB_SYNC_ALTER === 'true' ? { alter: true } : {};
  await sequelize.sync(syncOptions);

  const info = await ClinicInfo.findOne();
  if (!info) {
    await ClinicInfo.create({
      openTime: '09:00 AM',
      closeTime: '06:00 PM',
      days: 'Mon - Sat',
      address: 'Vidyanagara extension, Chitradurga, Karnataka 577502',
      contactPhone: '+91 85537 67320',
      contactEmail: 'contact@amruthadental.com',
    });
  }

  dbConnected = true;
  console.log('✅ Database Authenticated, Synced & Ready!');

  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
}

startServer().catch((error) => {
  dbConnected = false;
  const detail = error?.message || error?.parent?.message || error?.name || String(error);
  console.error('❌ Database Connection/Startup Failed:', detail);
  process.exit(1);
});

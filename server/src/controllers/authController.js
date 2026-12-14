const { User } = require('../models');
const { AppError, asyncHandler } = require('../middlewares/errorHandler');
const {
  formatPhoneNumber,
  generateAndSendOtp,
  verifyOtp,
  consumeVerifiedPhone,
} = require('../services/otpService');
const {
  hashSecret,
  generateRandomPasswordHash,
  compareSecret,
  verifyAdminSecret,
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  generateOtpVerificationToken,
  verifyOtpVerificationToken,
} = require('../services/tokenService');
const { ensureDefaultDoctorAccount } = require('../services/doctorSeedService');
const logger = require('../config/logger');

const sendOtp = asyncHandler(async (req, res) => {
  const { phone, name } = req.body;
  try {
    const result = await generateAndSendOtp(phone, name);
    return res.json(result);
  } catch (error) {
    logger.error('Twilio send error', { error: error.message });
    throw new AppError(500, 'Failed to send SMS', 'SMS_SEND_FAILED');
  }
});

const verifyOtpCode = asyncHandler(async (req, res) => {
  const { phone, otp } = req.body;
  const isValid = verifyOtp(phone, otp);
  if (!isValid) {
    throw new AppError(400, 'Invalid or Expired OTP', 'INVALID_OTP');
  }
  const formattedPhone = formatPhoneNumber(phone);
  const verificationToken = generateOtpVerificationToken(formattedPhone);
  return res.json({
    success: true,
    message: 'Verification Successful',
    verificationToken,
  });
});

async function authenticateDoctor({ username, phone, credential }) {
  await ensureDefaultDoctorAccount();

  if (username) {
    const matchedDoctor = await User.findOne({ where: { username, role: 'admin' } });
    if (matchedDoctor && (await compareSecret(credential, matchedDoctor.passwordHash))) {
      return matchedDoctor;
    }
  }

  const isEnvSecretValid = await verifyAdminSecret(credential);
  if (isEnvSecretValid === true) {
    const formattedPhone = formatPhoneNumber(phone || '9999999999');
    const passwordHash = await hashSecret(credential);
    let user = await User.findOne({ where: { phone: formattedPhone } });
    if (!user) {
      user = await User.create({
        username: username || 'Doctor',
        phone: formattedPhone,
        role: 'admin',
        passwordHash,
      });
    } else {
      user.role = 'admin';
      if (username) user.username = username;
      user.passwordHash = passwordHash;
      await user.save();
    }
    return user;
  }

  return null;
}

const register = asyncHandler(async (req, res) => {
  const { username, phone, secret, password, verificationToken } = req.body;
  const formattedPhone = formatPhoneNumber(phone);

  if (secret) {
    const doctorUser = await authenticateDoctor({ username, phone, credential: secret });
    if (!doctorUser) {
      throw new AppError(401, 'Invalid doctor username or password', 'INVALID_ADMIN_SECRET');
    }

    const token = generateAccessToken(doctorUser);
    const refreshToken = generateRefreshToken(doctorUser);
    return res.status(200).json({
      ...doctorUser.toJSON(),
      token,
      refreshToken,
    });
  }

  if (!password) {
    const hasVerifiedToken = verifyOtpVerificationToken(verificationToken, formattedPhone);
    const hasVerifiedSession = hasVerifiedToken || consumeVerifiedPhone(formattedPhone);
    if (!hasVerifiedSession) {
      throw new AppError(
        401,
        'OTP verification is required before registration',
        'OTP_VERIFICATION_REQUIRED'
      );
    }
  }

  const passwordHash = password ? await hashSecret(password) : await generateRandomPasswordHash();

  let user = await User.findOne({ where: { phone: formattedPhone } });
  let isNewUser = false;

  if (!user) {
    try {
      user = await User.create({
        username,
        phone: formattedPhone,
        role: 'patient',
        passwordHash,
      });
      isNewUser = true;
    } catch (error) {
      if (error.name === 'SequelizeUniqueConstraintError') {
        if (password) {
          throw new AppError(409, 'Phone number is already registered', 'DUPLICATE_PHONE');
        }
        user = await User.findOne({ where: { phone: formattedPhone } });
        if (!user) throw error;
      } else {
        throw error;
      }
    }
  } else if (password) {
    throw new AppError(409, 'Phone number is already registered', 'DUPLICATE_PHONE');
  } else if (!user.passwordHash) {
    user.passwordHash = passwordHash;
    await user.save();
  }

  const token = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);

  return res.status(isNewUser ? 201 : 200).json({
    ...user.toJSON(),
    token,
    refreshToken,
  });
});

const login = asyncHandler(async (req, res) => {
  const { username, phone, secret, password, verificationToken } = req.body;
  const doctorCredential = secret || (!phone ? password : null);

  if (doctorCredential) {
    const doctorUser = await authenticateDoctor({
      username,
      phone,
      credential: doctorCredential,
    });
    if (!doctorUser) {
      throw new AppError(401, 'Invalid doctor username or password', 'INVALID_ADMIN_SECRET');
    }

    const token = generateAccessToken(doctorUser);
    const refreshToken = generateRefreshToken(doctorUser);
    return res.json({ ...doctorUser.toJSON(), token, refreshToken });
  }

  const formattedPhone = formatPhoneNumber(phone);
  const user = await User.findOne({ where: { phone: formattedPhone } });
  if (!user) {
    throw new AppError(404, 'User not found', 'USER_NOT_FOUND');
  }

  const hasVerifiedOtp =
    verifyOtpVerificationToken(verificationToken, formattedPhone) ||
    consumeVerifiedPhone(formattedPhone);

  if (!hasVerifiedOtp) {
    if (!password) {
      throw new AppError(401, 'Password or OTP verification is required', 'AUTH_REQUIRED');
    }
    const validPassword = await compareSecret(password, user.passwordHash);
    if (!validPassword) {
      throw new AppError(401, 'Invalid credentials', 'INVALID_CREDENTIALS');
    }
  }

  const token = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);
  return res.json({ ...user.toJSON(), token, refreshToken });
});

const refreshAccessToken = asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;
  let decoded;
  try {
    decoded = verifyRefreshToken(refreshToken);
  } catch (error) {
    throw new AppError(401, 'Invalid or expired refresh token', 'INVALID_REFRESH_TOKEN');
  }

  const user = await User.findByPk(decoded.id);
  if (!user) {
    throw new AppError(404, 'User not found', 'USER_NOT_FOUND');
  }

  return res.json({
    success: true,
    token: generateAccessToken(user),
    refreshToken: generateRefreshToken(user),
  });
});

const updateUser = asyncHandler(async (req, res) => {
  const user = await User.findByPk(req.params.id);
  if (!user) {
    throw new AppError(404, 'User not found', 'USER_NOT_FOUND');
  }

  const { username, email, age } = req.body;
  if (username !== undefined) user.username = username;
  if (email !== undefined) user.email = email;
  if (age !== undefined) user.age = age;
  await user.save();

  return res.json(user.toJSON());
});

module.exports = {
  sendOtp,
  verifyOtpCode,
  register,
  login,
  refreshAccessToken,
  updateUser,
};

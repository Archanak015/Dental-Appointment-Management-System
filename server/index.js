require('dotenv').config();

const app = require('./src/app');
const { sequelize, ClinicInfo } = require('./src/models');
const { setDbConnected } = require('./src/controllers/healthController');
const { ensureDefaultDoctorAccount } = require('./src/services/doctorSeedService');
const {
  port,
  isProduction,
  hasExplicitJwtSecret,
  getAllowedOrigins,
} = require('./src/config/env');
const logger = require('./src/config/logger');

async function startServer() {
  if (isProduction && getAllowedOrigins().length === 0) {
    logger.warn('CORS_ORIGINS is not set in production; allowing all origins.');
  }
  if (isProduction && !hasExplicitJwtSecret) {
    logger.warn('JWT_SECRET is not set; using ephemeral runtime secret (set JWT_SECRET in production).');
  }

  await sequelize.authenticate();

  const shouldSync = !isProduction || process.env.DB_SYNC !== 'false';
  if (shouldSync) {
    const syncOptions = !isProduction && process.env.DB_SYNC_ALTER === 'true' ? { alter: true } : {};
    await sequelize.sync(syncOptions);
  }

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

  await ensureDefaultDoctorAccount();

  setDbConnected(true);
  logger.info('Database authenticated, synced, and ready.');

  app.listen(port, () => {
    logger.info(`Server running on port ${port}`);
  });
}

if (require.main === module) {
  startServer().catch((error) => {
    setDbConnected(false);
    const detail = error?.message || error?.parent?.message || error?.name || String(error);
    logger.error('Database connection or server startup failed.', { error: detail });
    process.exit(1);
  });
}

module.exports = { app, startServer };

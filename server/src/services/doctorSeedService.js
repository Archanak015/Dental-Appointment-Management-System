const { User } = require('../models');
const { hashSecret } = require('./tokenService');
const { formatPhoneNumber } = require('./otpService');
const logger = require('../config/logger');

function getDefaultDoctorConfig() {
  return {
    username: (process.env.DOCTOR_USERNAME || 'admin').trim(),
    password: process.env.DOCTOR_PASSWORD || 'admin123',
    phone: formatPhoneNumber(process.env.DOCTOR_PHONE || '9999999999'),
  };
}

async function ensureDefaultDoctorAccount() {
  const { username, password, phone } = getDefaultDoctorConfig();

  let doctor = await User.findOne({ where: { role: 'admin' } });
  if (doctor) {
    return doctor;
  }

  const passwordHash = await hashSecret(password);
  const existingByPhone = await User.findOne({ where: { phone } });

  if (existingByPhone) {
    existingByPhone.role = 'admin';
    existingByPhone.username = username;
    existingByPhone.passwordHash = passwordHash;
    await existingByPhone.save();
    logger.info('Upgraded default doctor account in Users table.', { username, phone });
    return existingByPhone;
  }

  doctor = await User.create({
    username,
    phone,
    role: 'admin',
    passwordHash,
  });

  logger.info('Seeded default doctor account in Users table.', { username, phone });
  return doctor;
}

module.exports = {
  getDefaultDoctorConfig,
  ensureDefaultDoctorAccount,
};

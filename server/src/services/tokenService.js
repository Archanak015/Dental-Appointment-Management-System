const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const {
  jwtSecret,
  jwtRefreshSecret,
  jwtExpiresIn,
  jwtRefreshExpiresIn,
} = require('../config/env');

const BCRYPT_ROUNDS = 10;

async function hashSecret(plainText) {
  return bcrypt.hash(String(plainText), BCRYPT_ROUNDS);
}

async function generateRandomPasswordHash() {
  const randomPassword = crypto.randomBytes(32).toString('hex');
  return hashSecret(randomPassword);
}

async function compareSecret(plainText, hash) {
  if (!plainText || !hash) return false;
  return bcrypt.compare(String(plainText), String(hash));
}

function getConfiguredAdminHash() {
  if (process.env.ADMIN_PASSWORD_HASH) {
    return process.env.ADMIN_PASSWORD_HASH;
  }
  if (process.env.ADMIN_SECRET) {
    return bcrypt.hashSync(process.env.ADMIN_SECRET, BCRYPT_ROUNDS);
  }
  return null;
}

let cachedPlainAdminSecret = process.env.ADMIN_SECRET;
let cachedAdminHash = getConfiguredAdminHash();

async function verifyAdminSecret(candidateSecret) {
  const currentEnvHash = process.env.ADMIN_PASSWORD_HASH;
  if (currentEnvHash) {
    return compareSecret(candidateSecret, currentEnvHash);
  }

  const currentPlainSecret = process.env.ADMIN_SECRET;
  if (!currentPlainSecret) {
    return null; // Not configured on server
  }

  if (currentPlainSecret !== cachedPlainAdminSecret || !cachedAdminHash) {
    cachedPlainAdminSecret = currentPlainSecret;
    cachedAdminHash = bcrypt.hashSync(currentPlainSecret, BCRYPT_ROUNDS);
  }

  return compareSecret(candidateSecret, cachedAdminHash);
}

function generateAccessToken(user) {
  return jwt.sign(
    {
      id: user.id,
      role: user.role,
      phone: user.phone,
    },
    jwtSecret,
    { expiresIn: jwtExpiresIn }
  );
}

function generateRefreshToken(user) {
  return jwt.sign(
    {
      id: user.id,
      role: user.role,
      type: 'refresh',
    },
    jwtRefreshSecret,
    { expiresIn: jwtRefreshExpiresIn }
  );
}

function verifyAccessToken(token) {
  return jwt.verify(token, jwtSecret);
}

function verifyRefreshToken(token) {
  return jwt.verify(token, jwtRefreshSecret);
}

function generateOtpVerificationToken(phone) {
  return jwt.sign(
    { phone, purpose: 'otp_verified' },
    jwtSecret,
    { expiresIn: '10m' }
  );
}

function verifyOtpVerificationToken(token, expectedPhone) {
  if (!token) return false;
  try {
    const decoded = jwt.verify(token, jwtSecret);
    return decoded.purpose === 'otp_verified' && decoded.phone === expectedPhone;
  } catch (e) {
    return false;
  }
}

module.exports = {
  hashSecret,
  generateRandomPasswordHash,
  compareSecret,
  verifyAdminSecret,
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  generateOtpVerificationToken,
  verifyOtpVerificationToken,
};

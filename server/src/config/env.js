const crypto = require('crypto');

const isProduction = process.env.NODE_ENV === 'production';
const isTest = process.env.NODE_ENV === 'test';

let runtimeJwtSecret = process.env.JWT_SECRET;
if (!runtimeJwtSecret) {
  runtimeJwtSecret = crypto.randomBytes(32).toString('hex');
}

let runtimeRefreshSecret = process.env.JWT_REFRESH_SECRET || runtimeJwtSecret;

function getAllowedOrigins() {
  const raw = process.env.CORS_ORIGINS || process.env.CLIENT_URL || '';
  const origins = raw
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  if (!isProduction && origins.length > 0 && !origins.includes('http://localhost:3000')) {
    origins.push('http://localhost:3000');
  }

  return origins;
}

module.exports = {
  isProduction,
  isTest,
  port: Number(process.env.PORT || 5000),
  jwtSecret: runtimeJwtSecret,
  jwtRefreshSecret: runtimeRefreshSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '24h',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  hasExplicitJwtSecret: Boolean(process.env.JWT_SECRET),
  getAllowedOrigins,
};

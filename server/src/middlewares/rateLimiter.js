const { rateLimit } = require('express-rate-limit');
const { isTest } = require('../config/env');

function createLimiter({ windowMs, max, message }) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => isTest && process.env.ENABLE_RATE_LIMIT_TEST !== 'true',
    handler: (req, res) => {
      res.status(429).json({
        success: false,
        message,
        errorCode: 'RATE_LIMIT_EXCEEDED',
      });
    },
  });
}

const otpRateLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Too many OTP requests. Please try again after 15 minutes.',
});

const authRateLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 25,
  message: 'Too many authentication attempts. Please try again later.',
});

const apiRateLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 300,
  message: 'Too many requests from this IP. Please try again shortly.',
});

module.exports = {
  otpRateLimiter,
  authRateLimiter,
  apiRateLimiter,
};

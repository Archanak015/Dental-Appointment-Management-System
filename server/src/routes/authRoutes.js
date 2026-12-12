const express = require('express');
const {
  sendOtp,
  verifyOtpCode,
  register,
  login,
  refreshAccessToken,
  updateUser,
} = require('../controllers/authController');
const { authenticate, requireSelfOrAdmin } = require('../middlewares/auth');
const { otpRateLimiter, authRateLimiter } = require('../middlewares/rateLimiter');
const { validate, schemas } = require('../middlewares/validate');

const router = express.Router();

router.post('/send-otp', otpRateLimiter, validate(schemas.sendOtp), sendOtp);
router.post('/verify-otp', otpRateLimiter, validate(schemas.verifyOtp), verifyOtpCode);
router.post('/register', authRateLimiter, validate(schemas.register), register);
router.post('/login', authRateLimiter, validate(schemas.login), login);
router.post('/refresh-token', authRateLimiter, validate(schemas.refreshToken), refreshAccessToken);
router.put('/user/:id', authenticate, requireSelfOrAdmin('id'), validate(schemas.updateUser), updateUser);

module.exports = router;

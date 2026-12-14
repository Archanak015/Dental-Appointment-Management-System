const { User } = require('../models');
const { AppError, asyncHandler } = require('../middlewares/errorHandler');
const { formatPhoneNumber, generateAndSendOtp, verifyOtp } = require('../services/otpService');
const {
  hashSecret,
  generateRandomPasswordHash,
  compareSecret,
  verifyAdminSecret,
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
} = require('../services/tokenService');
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
  return res.json({ success: true, message: 'Verification Successful' });
});

const register = asyncHandler(async (req, res) => {
  const { username, phone, secret, password } = req.body;
  const formattedPhone = formatPhoneNumber(phone);

  let role = 'patient';
  let passwordHash;

  if (secret) {
    const isValidAdmin = await verifyAdminSecret(secret);
    if (isValidAdmin === null) {
      throw new AppError(
        503,
        'Doctor portal secret is not configured on the server',
        'ADMIN_SECRET_UNCONFIGURED'
      );
    }
    if (!isValidAdmin) {
      throw new AppError(401, 'Invalid doctor secret code', 'INVALID_ADMIN_SECRET');
    }
    role = 'admin';
    passwordHash = await hashSecret(secret);
  } else if (password) {
    passwordHash = await hashSecret(password);
  } else {
    passwordHash = await generateRandomPasswordHash();
  }

  let user = await User.findOne({ where: { phone: formattedPhone } });
  let isNewUser = false;

  if (!user) {
    try {
      user = await User.create({
        username,
        phone: formattedPhone,
        role,
        passwordHash,
      });
      isNewUser = true;
    } catch (error) {
      if (error.name === 'SequelizeUniqueConstraintError') {
        if (password && !secret) {
          throw new AppError(409, 'Phone number is already registered', 'DUPLICATE_PHONE');
        }
        user = await User.findOne({ where: { phone: formattedPhone } });
        if (!user) throw error;
      } else {
        throw error;
      }
    }
  } else if (role === 'admin') {
    user.role = 'admin';
    user.username = username;
    user.passwordHash = passwordHash;
    await user.save();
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
  const { username, phone, secret, password } = req.body;

  if (secret) {
    const isValidAdmin = await verifyAdminSecret(secret);
    if (isValidAdmin === null) {
      throw new AppError(
        503,
        'Doctor portal secret is not configured on the server',
        'ADMIN_SECRET_UNCONFIGURED'
      );
    }
    if (!isValidAdmin) {
      throw new AppError(401, 'Invalid doctor secret code', 'INVALID_ADMIN_SECRET');
    }

    const formattedPhone = formatPhoneNumber(phone || '9999999999');
    const passwordHash = await hashSecret(secret);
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

    const token = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);
    return res.json({ ...user.toJSON(), token, refreshToken });
  }

  const formattedPhone = formatPhoneNumber(phone);
  const user = await User.findOne({ where: { phone: formattedPhone } });
  if (!user) {
    throw new AppError(404, 'User not found', 'USER_NOT_FOUND');
  }

  if (user.passwordHash) {
    if (!password) {
      throw new AppError(401, 'Password is required', 'PASSWORD_REQUIRED');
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

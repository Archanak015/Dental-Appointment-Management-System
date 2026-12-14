const { isSmsEnabled, sendSms } = require('./smsService');
const logger = require('../config/logger');

const DEMO_OTP = '123456';
const OTP_TTL_MS = 10 * 60 * 1000;
const VERIFIED_TTL_MS = 10 * 60 * 1000;
const otpStore = new Map();
const verifiedPhoneStore = new Map();

function formatPhoneNumber(phone) {
  const raw = String(phone).trim();
  return raw.startsWith('+') ? raw : `+91${raw}`;
}

async function generateAndSendOtp(phone, name) {
  const formattedNum = formatPhoneNumber(phone);

  if (!isSmsEnabled()) {
    otpStore.set(formattedNum, {
      code: DEMO_OTP,
      expiresAt: Date.now() + OTP_TTL_MS,
    });
    logger.info('Demo OTP generated for login.', { phone: formattedNum });
    return {
      success: true,
      message: `Demo Mode: Use OTP ${DEMO_OTP}`,
      demoMode: true,
    };
  }

  const otp = String(Math.floor(100000 + Math.random() * 900000));
  otpStore.set(formattedNum, {
    code: otp,
    expiresAt: Date.now() + OTP_TTL_MS,
  });
  logger.info('Twilio OTP generated.', { phone: formattedNum });

  await sendSms(formattedNum, `Hello ${name || 'User'}, your OTP is: ${otp}`);

  return {
    success: true,
    message: 'OTP Sent',
    demoMode: false,
  };
}

function verifyOtp(phone, otp) {
  const formattedNum = formatPhoneNumber(phone);
  const entry = otpStore.get(formattedNum);

  if (entry && Date.now() > entry.expiresAt) {
    otpStore.delete(formattedNum);
  }

  const activeEntry = otpStore.get(formattedNum);
  const isValidStoredOtp = Boolean(activeEntry && String(activeEntry.code) === String(otp));
  const isDemoFallbackValid = !isSmsEnabled() && String(otp) === DEMO_OTP;

  if (isValidStoredOtp || isDemoFallbackValid) {
    otpStore.delete(formattedNum);
    verifiedPhoneStore.set(formattedNum, Date.now() + VERIFIED_TTL_MS);
    return true;
  }

  return false;
}

function consumeVerifiedPhone(phone) {
  const formattedNum = formatPhoneNumber(phone);
  const expiresAt = verifiedPhoneStore.get(formattedNum);
  if (!expiresAt) return false;
  verifiedPhoneStore.delete(formattedNum);
  return Date.now() <= expiresAt;
}

module.exports = {
  DEMO_OTP,
  formatPhoneNumber,
  generateAndSendOtp,
  verifyOtp,
  consumeVerifiedPhone,
  _otpStore: otpStore,
  _verifiedPhoneStore: verifiedPhoneStore,
};

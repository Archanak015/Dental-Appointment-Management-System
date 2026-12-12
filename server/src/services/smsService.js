const Twilio = require('twilio');
const logger = require('../config/logger');

const hasTwilioCreds = Boolean(
  process.env.TWILIO_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_PHONE
);

let twilioClient = null;

if (hasTwilioCreds) {
  try {
    twilioClient = new Twilio(process.env.TWILIO_SID, process.env.TWILIO_AUTH_TOKEN);
    logger.info('Twilio SMS enabled.');
  } catch (error) {
    logger.warn('Invalid Twilio credentials; SMS disabled (Demo OTP mode active).', {
      reason: error.message,
    });
    twilioClient = null;
  }
} else {
  logger.info('Twilio credentials not set; SMS disabled (Demo OTP mode active).');
}

function isSmsEnabled() {
  return Boolean(twilioClient);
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

module.exports = {
  isSmsEnabled,
  sendSms,
};

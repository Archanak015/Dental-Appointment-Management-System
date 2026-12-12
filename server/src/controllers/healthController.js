const { sequelize } = require('../models');
const { isSmsEnabled } = require('../services/smsService');

let dbConnected = false;

function setDbConnected(status) {
  dbConnected = Boolean(status);
}

async function getRoot(req, res) {
  let healthyDb = dbConnected;
  if (!healthyDb) {
    try {
      await sequelize.authenticate();
      healthyDb = true;
    } catch (e) {
      healthyDb = false;
    }
  }

  return res.json({
    success: true,
    message: 'Dental Appointment API is running successfully!',
    status: 'ok',
    database: healthyDb ? 'connected' : 'disconnected',
    otpMode: isSmsEnabled() ? 'twilio' : 'demo',
  });
}

async function getHealth(req, res) {
  return res.status(200).json({
    success: true,
    status: 'ok',
    database: dbConnected ? 'connected' : 'disconnected',
    otpMode: isSmsEnabled() ? 'twilio' : 'demo',
  });
}

module.exports = {
  setDbConnected,
  getRoot,
  getHealth,
};

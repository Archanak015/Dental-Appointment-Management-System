const { createLogger, format, transports } = require('winston');
const { isProduction, isTest } = require('./env');

const logger = createLogger({
  level: isTest ? 'error' : process.env.LOG_LEVEL || (isProduction ? 'info' : 'debug'),
  format: format.combine(
    format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    format.errors({ stack: true }),
    format.printf(({ timestamp, level, message, ...meta }) => {
      const cleanMeta = { ...meta };
      delete cleanMeta.password;
      delete cleanMeta.passwordHash;
      delete cleanMeta.secret;
      delete cleanMeta.token;
      delete cleanMeta.TWILIO_AUTH_TOKEN;
      const metaStr = Object.keys(cleanMeta).length > 0 ? ` ${JSON.stringify(cleanMeta)}` : '';
      return `[${timestamp}] ${level.toUpperCase()}: ${message}${metaStr}`;
    })
  ),
  transports: [
    new transports.Console({
      silent: isTest,
    }),
  ],
});

module.exports = logger;

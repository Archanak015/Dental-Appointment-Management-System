const logger = require('../config/logger');
const { isProduction } = require('../config/env');

class AppError extends Error {
  constructor(statusCode, message, errorCode = 'INTERNAL_ERROR', details = undefined) {
    super(message);
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    this.details = details;
  }
}

function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

function notFoundHandler(req, res, next) {
  next(new AppError(404, `Route ${req.method} ${req.originalUrl} not found`, 'ROUTE_NOT_FOUND'));
}

function errorHandler(err, req, res, next) {
  if (err && err.message && err.message.startsWith('CORS policy:')) {
    return res.status(403).json({
      success: false,
      message: err.message,
      errorCode: 'CORS_FORBIDDEN',
    });
  }

  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({
      success: false,
      message: 'Invalid JSON payload',
      errorCode: 'INVALID_JSON',
    });
  }

  if (err && (err.name === 'SequelizeValidationError' || err.name === 'SequelizeUniqueConstraintError')) {
    return res.status(400).json({
      success: false,
      message: err.errors?.[0]?.message || 'Database validation error',
      errorCode: 'DATABASE_VALIDATION_ERROR',
    });
  }

  const statusCode = err?.statusCode || 500;
  const errorCode = err?.errorCode || 'INTERNAL_SERVER_ERROR';
  const message =
    statusCode >= 500 && isProduction
      ? 'Internal server error'
      : err?.message || 'Internal server error';

  logger.error('Request error', {
    method: req.method,
    path: req.originalUrl,
    statusCode,
    errorCode,
    error: err?.message,
  });

  const payload = {
    success: false,
    message,
    errorCode,
  };

  if (err?.details) {
    payload.details = err.details;
  }

  return res.status(statusCode).json(payload);
}

module.exports = {
  AppError,
  asyncHandler,
  notFoundHandler,
  errorHandler,
};

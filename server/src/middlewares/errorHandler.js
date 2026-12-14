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

  if (err && err.name === 'SequelizeUniqueConstraintError') {
    const field = err.errors?.[0]?.path || 'record';
    return res.status(409).json({
      success: false,
      message: `A record with this ${field} already exists`,
      errorCode: 'DUPLICATE_RECORD',
    });
  }

  if (err && err.name === 'SequelizeValidationError') {
    return res.status(400).json({
      success: false,
      message: err.errors?.[0]?.message || 'Database validation error',
      errorCode: 'DATABASE_VALIDATION_ERROR',
    });
  }

  if (err && err.name === 'SequelizeForeignKeyConstraintError') {
    return res.status(400).json({
      success: false,
      message: 'Referenced record does not exist',
      errorCode: 'INVALID_REFERENCE',
    });
  }

  if (
    err &&
    (err.name === 'SequelizeConnectionError' ||
      err.name === 'SequelizeConnectionRefusedError' ||
      err.name === 'SequelizeAccessDeniedError' ||
      err.name === 'SequelizeHostNotFoundError')
  ) {
    logger.error('Database connection error', { error: err.message });
    return res.status(503).json({
      success: false,
      message: 'Database service unavailable',
      errorCode: 'DATABASE_UNAVAILABLE',
    });
  }

  if (err && err.name === 'SequelizeDatabaseError') {
    const sqlCode = err.parent?.code || err.original?.code;
    logger.error('Database query error', {
      code: sqlCode,
      error: err.parent?.sqlMessage || err.message,
      path: req.originalUrl,
    });
    if (sqlCode === 'ER_BAD_NULL_ERROR' || sqlCode === 'ER_DATA_TOO_LONG' || sqlCode === 'ER_TRUNCATED_WRONG_VALUE') {
      return res.status(400).json({
        success: false,
        message: 'Invalid or incomplete data submitted',
        errorCode: 'DATABASE_CONSTRAINT_ERROR',
      });
    }
    return res.status(500).json({
      success: false,
      message: 'Database operation failed',
      errorCode: 'DATABASE_ERROR',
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

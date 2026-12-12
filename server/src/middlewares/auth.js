const { verifyAccessToken } = require('../services/tokenService');
const { AppError } = require('./errorHandler');

function authenticate(req, res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return next(new AppError(401, 'Authentication token is required', 'AUTH_TOKEN_MISSING'));
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return next(new AppError(401, 'Authentication token is required', 'AUTH_TOKEN_MISSING'));
  }

  try {
    const decoded = verifyAccessToken(token);
    req.user = decoded;
    return next();
  } catch (error) {
    const isExpired = error.name === 'TokenExpiredError';
    return next(
      new AppError(
        401,
        isExpired ? 'Authentication token expired' : 'Invalid authentication token',
        isExpired ? 'AUTH_TOKEN_EXPIRED' : 'AUTH_TOKEN_INVALID'
      )
    );
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError(401, 'Authentication required', 'AUTH_REQUIRED'));
    }
    if (!roles.includes(req.user.role)) {
      return next(new AppError(403, 'Insufficient permissions for this action', 'FORBIDDEN'));
    }
    return next();
  };
}

function requireSelfOrAdmin(paramName = 'id') {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError(401, 'Authentication required', 'AUTH_REQUIRED'));
    }
    const targetId = Number(req.params[paramName]);
    if (req.user.role === 'admin' || req.user.id === targetId) {
      return next();
    }
    return next(new AppError(403, 'Access denied to this resource', 'FORBIDDEN'));
  };
}

module.exports = {
  authenticate,
  requireRole,
  requireSelfOrAdmin,
};

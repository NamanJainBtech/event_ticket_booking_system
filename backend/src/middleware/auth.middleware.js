const { verifyToken } = require('../services/token.service');

function extractBearerToken(authHeader) {
  if (typeof authHeader !== 'string') {
    return null;
  }

  const parts = authHeader.trim().split(/\s+/);
  if (parts.length !== 2 || parts[0] !== 'Bearer' || !parts[1]) {
    return null;
  }

  return parts[1];
}

function sendAuthError(res, statusCode, message) {
  return res.status(statusCode).json({ message });
}

function authenticateToken(req, res, next) {
  const token = extractBearerToken(req.headers && req.headers.authorization);
  if (!token) {
    return sendAuthError(res, 401, 'Authentication token is required');
  }

  try {
    req.user = verifyToken(token);
    return next();
  } catch (error) {
    return sendAuthError(res, 401, 'Invalid or expired authentication token');
  }
}

function authorizeRoles(...roles) {
  return (req, res, next) => {
    if (!req.user || !req.user.role) {
      return sendAuthError(res, 401, 'Authentication required');
    }

    if (!roles.includes(req.user.role)) {
      return sendAuthError(res, 403, 'Forbidden: insufficient permissions');
    }

    return next();
  };
}

module.exports = {
  authenticateToken,
  authorizeRoles,
};

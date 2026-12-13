const jwt = require('jsonwebtoken');
const env = require('../config/env');

function createUnauthorizedError(message) {
  const error = new Error(message);
  error.statusCode = 401;
  return error;
}

function generateToken(user) {
  const secret = env.jwtSecret;
  const userId = user && (user.id || user._id);

  if (!userId || !user.role) {
    throw new Error('User id and role are required to generate a token');
  }

  return jwt.sign(
    {
      id: String(userId),
      role: user.role,
    },
    secret,
    {
      expiresIn: env.jwtExpiresIn,
    }
  );
}

function verifyToken(token) {
  const secret = env.jwtSecret;

  if (typeof token !== 'string' || !token.trim()) {
    throw createUnauthorizedError('Invalid or missing authentication token');
  }

  try {
    return jwt.verify(token, secret);
  } catch (error) {
    throw createUnauthorizedError('Invalid or expired authentication token');
  }
}

module.exports = {
  generateToken,
  verifyToken,
};

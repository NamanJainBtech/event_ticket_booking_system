const bcrypt = require('bcryptjs');
const User = require('../models/User');

const SALT_ROUNDS = 10;
const MIN_PASSWORD_LENGTH = 8;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const INVALID_CREDENTIALS_MESSAGE = 'Invalid email or password';
const DUPLICATE_EMAIL_MESSAGE = 'Email is already registered';

function createHttpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function validateAndNormalizeEmail(email) {
  if (typeof email !== 'string' || !email.trim()) {
    throw createHttpError(400, 'Email is required');
  }

  const normalizedEmail = email.trim().toLowerCase();
  if (!EMAIL_REGEX.test(normalizedEmail)) {
    throw createHttpError(400, 'Please provide a valid email address');
  }

  return normalizedEmail;
}

function validateRegistrationInput({ name, email, password } = {}) {
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 100) {
    throw createHttpError(400, 'Name is required and must be between 2 and 100 characters');
  }

  const normalizedEmail = validateAndNormalizeEmail(email);

  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    throw createHttpError(400, `Password must be at least ${MIN_PASSWORD_LENGTH} characters`);
  }

  return {
    name: name.trim(),
    email: normalizedEmail,
    password,
  };
}

function validateLoginInput({ email, password } = {}) {
  const normalizedEmail = validateAndNormalizeEmail(email);

  if (typeof password !== 'string' || password.length === 0) {
    throw createHttpError(400, 'Password is required');
  }

  return {
    email: normalizedEmail,
    password,
  };
}

function sanitizeUser(user) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

async function registerUser(input) {
  const { name, email, password } = validateRegistrationInput(input);

  const existingUser = await User.findOne({ email });
  if (existingUser) {
    throw createHttpError(409, DUPLICATE_EMAIL_MESSAGE);
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  let user;
  try {
    user = await User.create({
      name,
      email,
      passwordHash,
      role: 'user',
    });
  } catch (error) {
    if (error && error.code === 11000) {
      throw createHttpError(409, DUPLICATE_EMAIL_MESSAGE);
    }
    throw error;
  }

  return sanitizeUser(user);
}

async function loginUser(input) {
  const { email, password } = validateLoginInput(input);

  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user || !user.passwordHash) {
    throw createHttpError(401, INVALID_CREDENTIALS_MESSAGE);
  }

  const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
  if (!isPasswordValid) {
    throw createHttpError(401, INVALID_CREDENTIALS_MESSAGE);
  }

  return sanitizeUser(user);
}

module.exports = {
  registerUser,
  loginUser,
};

const { registerUser, loginUser } = require('../services/auth.service');
const { generateToken } = require('../services/token.service');

/**
 * Handle POST /api/auth/register requests.
 */
async function register(req, res, next) {
  try {
    const { name, email, password } = req.body || {};
    const user = await registerUser({ name, email, password });
    const token = generateToken(user);
    res.status(201).json({ ...user, token });
  } catch (error) {
    next(error);
  }
}

/**
 * Handle POST /api/auth/login requests.
 */
async function login(req, res, next) {
  try {
    const { email, password } = req.body || {};
    const user = await loginUser({ email, password });
    const token = generateToken(user);
    res.status(200).json({ ...user, token });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  register,
  login,
};

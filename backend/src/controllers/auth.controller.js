const { registerUser } = require('../services/auth.service');

async function register(req, res, next) {
  try {
    const { name, email, password } = req.body || {};
    const user = await registerUser({ name, email, password });
    res.status(201).json(user);
  } catch (error) {
    next(error);
  }
}

module.exports = {
  register,
};

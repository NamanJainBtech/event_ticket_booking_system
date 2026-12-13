const app = require('../src/app');
const env = require('../src/config/env');
const { connectDB } = require('../src/config/db');

async function handler(req, res) {
  try {
    const pathname = (req.url || '').split('?')[0];
    if (pathname !== '/api/health') {
      await connectDB(env.mongoUri);
    }
    return app(req, res);
  } catch (error) {
    console.error('Database connection error during request handling');
    return res.status(500).json({ message: 'Database connection error' });
  }
}

module.exports = handler;

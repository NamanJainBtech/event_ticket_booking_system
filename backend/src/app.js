const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const env = require('./config/env');
const healthRoutes = require('./routes/health.routes');
const authRoutes = require('./routes/auth.routes');
const eventRoutes = require('./routes/event.routes');
const bookingRoutes = require('./routes/booking.routes');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

function parseCorsOrigins(rawOrigin) {
  if (!rawOrigin || typeof rawOrigin !== 'string') {
    return false;
  }
  const origins = rawOrigin
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (origins.length === 0) return false;
  return origins.length === 1 ? origins[0] : origins;
}

const app = express();

app.use(helmet());
app.use(cors({ origin: parseCorsOrigins(env.corsOrigin) }));
app.use(express.json());

app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/bookings', bookingRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;

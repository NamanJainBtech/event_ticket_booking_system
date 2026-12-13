const mongoose = require('mongoose');

function getCache() {
  if (!globalThis.__mongooseCache) {
    globalThis.__mongooseCache = { conn: null, promise: null };
  }
  return globalThis.__mongooseCache;
}

async function connectDB(uri) {
  if (!uri) {
    throw new Error('MONGODB_URI is required to connect to MongoDB');
  }

  const cache = getCache();
  if (cache.conn && mongoose.connection.readyState === 1) {
    return cache.conn;
  }

  if (!cache.promise) {
    cache.promise = mongoose.connect(uri).then(() => mongoose.connection);
  }

  try {
    cache.conn = await cache.promise;
    return cache.conn;
  } catch (error) {
    cache.promise = null;
    cache.conn = null;
    throw error;
  }
}

async function disconnectDB() {
  const cache = getCache();
  cache.conn = null;
  cache.promise = null;
  await mongoose.disconnect();
}

module.exports = {
  connectDB,
  disconnectDB,
};

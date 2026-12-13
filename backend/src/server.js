const app = require('./app');
const env = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');

function closeHttpServer(server) {
  return new Promise((resolve, reject) => {
    if (!server || typeof server.close !== 'function') {
      resolve();
      return;
    }

    server.close((error) => {
      if (error) {
        reject(error);
        return;
      }
      resolve();
    });
  });
}

function createShutdownHandler(getServer) {
  let shutdownPromise = null;

  return function shutdown(signal) {
    if (shutdownPromise) {
      return shutdownPromise;
    }

    shutdownPromise = (async () => {
      let hasError = false;
      console.log(`Received ${signal}. Starting graceful shutdown...`);

      try {
        await closeHttpServer(getServer());
      } catch (error) {
        hasError = true;
        console.error('Error closing HTTP server:', error.message);
      }

      try {
        await disconnectDB();
      } catch (error) {
        hasError = true;
        console.error('Error disconnecting MongoDB:', error.message);
      }

      process.exit(hasError ? 1 : 0);
    })();

    return shutdownPromise;
  };
}

async function startServer() {
  try {
    await connectDB(env.mongoUri);
    const server = app.listen(env.port, () => {
      console.log(`Server running in ${env.nodeEnv} mode on port ${env.port}`);
    });

    const shutdown = createShutdownHandler(() => server);
    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));

    return server;
  } catch (error) {
    console.error('Failed to start server:', error.message);
    process.exit(1);
    return null;
  }
}

if (require.main === module) {
  startServer();
}

module.exports = {
  startServer,
  createShutdownHandler,
};

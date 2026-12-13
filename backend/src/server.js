const app = require('./app');
const env = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');

const SHUTDOWN_SIGNALS = ['SIGINT', 'SIGTERM'];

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

async function runShutdownStep(errorPrefix, step) {
  try {
    await step();
    return false;
  } catch (error) {
    console.error(errorPrefix, error.message);
    return true;
  }
}

function createShutdownHandler(getServer) {
  let shutdownPromise = null;

  return function shutdown(signal) {
    if (shutdownPromise) {
      return shutdownPromise;
    }

    shutdownPromise = (async () => {
      console.log(`Received ${signal}. Starting graceful shutdown...`);

      const serverCloseFailed = await runShutdownStep(
        'Error closing HTTP server:',
        () => closeHttpServer(getServer())
      );
      const dbDisconnectFailed = await runShutdownStep(
        'Error disconnecting MongoDB:',
        () => disconnectDB()
      );

      process.exit(serverCloseFailed || dbDisconnectFailed ? 1 : 0);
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
    SHUTDOWN_SIGNALS.forEach((signal) => {
      process.on(signal, () => shutdown(signal));
    });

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

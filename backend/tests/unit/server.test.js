jest.mock('../../src/app', () => ({
  listen: jest.fn(),
}));

jest.mock('../../src/config/db', () => ({
  connectDB: jest.fn(),
  disconnectDB: jest.fn(),
}));

jest.mock('../../src/config/env', () => ({
  port: 5000,
  nodeEnv: 'test',
  mongoUri: 'mongodb+srv://mock-uri',
}));

const app = require('../../src/app');
const { connectDB, disconnectDB } = require('../../src/config/db');
const { startServer, createShutdownHandler } = require('../../src/server');

describe('Server Startup and Graceful Shutdown', () => {
  let exitSpy;
  let logSpy;
  let errorSpy;

  beforeEach(() => {
    jest.clearAllMocks();
    exitSpy = jest.spyOn(process, 'exit').mockImplementation(() => {});
    logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    exitSpy.mockRestore();
    logSpy.mockRestore();
    errorSpy.mockRestore();
  });

  describe('startServer', () => {
    it('connects to MongoDB, starts HTTP server, and registers SIGINT and SIGTERM handlers', async () => {
      const mockServer = { close: jest.fn() };
      connectDB.mockResolvedValue({});
      app.listen.mockImplementation((port, cb) => {
        if (cb) cb();
        return mockServer;
      });
      const processOnSpy = jest.spyOn(process, 'on').mockImplementation(() => process);

      const server = await startServer();

      expect(connectDB).toHaveBeenCalledWith('mongodb+srv://mock-uri');
      expect(app.listen).toHaveBeenCalledWith(5000, expect.any(Function));
      expect(processOnSpy).toHaveBeenCalledWith('SIGINT', expect.any(Function));
      expect(processOnSpy).toHaveBeenCalledWith('SIGTERM', expect.any(Function));
      expect(server).toBe(mockServer);

      processOnSpy.mockRestore();
    });

    it('logs an error and exits with code 1 when database connection fails', async () => {
      connectDB.mockRejectedValue(new Error('Atlas connection refused'));

      await startServer();

      expect(app.listen).not.toHaveBeenCalled();
      expect(errorSpy).toHaveBeenCalledWith(
        'Failed to start server:',
        'Atlas connection refused'
      );
      expect(exitSpy).toHaveBeenCalledWith(1);
    });
  });

  describe('createShutdownHandler', () => {
    it('closes HTTP server, disconnects Mongoose, and exits with code 0', async () => {
      const mockServer = {
        close: jest.fn((cb) => cb()),
      };
      disconnectDB.mockResolvedValue(undefined);

      const shutdown = createShutdownHandler(() => mockServer);
      await shutdown('SIGTERM');

      expect(mockServer.close).toHaveBeenCalledTimes(1);
      expect(disconnectDB).toHaveBeenCalledTimes(1);
      expect(exitSpy).toHaveBeenCalledWith(0);
    });

    it('prevents multiple shutdown operations from running simultaneously', async () => {
      let closeCallback;
      const mockServer = {
        close: jest.fn((cb) => {
          closeCallback = cb;
        }),
      };
      disconnectDB.mockResolvedValue(undefined);

      const shutdown = createShutdownHandler(() => mockServer);
      const firstCall = shutdown('SIGINT');
      const secondCall = shutdown('SIGTERM');

      expect(mockServer.close).toHaveBeenCalledTimes(1);

      closeCallback();
      await Promise.all([firstCall, secondCall]);

      expect(disconnectDB).toHaveBeenCalledTimes(1);
      expect(exitSpy).toHaveBeenCalledTimes(1);
      expect(exitSpy).toHaveBeenCalledWith(0);
    });

    it('exits with code 1 if closing the HTTP server fails', async () => {
      const mockServer = {
        close: jest.fn((cb) => cb(new Error('Server close failed'))),
      };
      disconnectDB.mockResolvedValue(undefined);

      const shutdown = createShutdownHandler(() => mockServer);
      await shutdown('SIGINT');

      expect(errorSpy).toHaveBeenCalled();
      expect(disconnectDB).toHaveBeenCalledTimes(1);
      expect(exitSpy).toHaveBeenCalledWith(1);
    });

    it('exits with code 1 if disconnecting Mongoose fails', async () => {
      const mockServer = {
        close: jest.fn((cb) => cb()),
      };
      disconnectDB.mockRejectedValue(new Error('Disconnect failed'));

      const shutdown = createShutdownHandler(() => mockServer);
      await shutdown('SIGTERM');

      expect(errorSpy).toHaveBeenCalled();
      expect(exitSpy).toHaveBeenCalledWith(1);
    });
  });
});

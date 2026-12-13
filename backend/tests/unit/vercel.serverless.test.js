describe('Vercel Serverless Backend & MongoDB Connection Caching', () => {
  beforeEach(() => {
    jest.resetModules();
    jest.clearAllMocks();
    delete globalThis.__mongooseCache;
  });

  describe('db.js connection caching', () => {
    it('reuses cached MongoDB connection across multiple connectDB calls', async () => {
      const mockConnect = jest.fn().mockResolvedValue({});
      const mockDisconnect = jest.fn().mockResolvedValue(undefined);
      const mockConnection = { readyState: 1 };

      jest.doMock('mongoose', () => ({
        connect: mockConnect,
        disconnect: mockDisconnect,
        connection: mockConnection,
      }));

      const { connectDB, disconnectDB } = require('../../src/config/db');

      await connectDB('mongodb+srv://test-uri');
      await connectDB('mongodb+srv://test-uri');

      expect(mockConnect).toHaveBeenCalledTimes(1);

      await disconnectDB();
      expect(mockDisconnect).toHaveBeenCalledTimes(1);
    });

    it('shares an in-flight connection promise for concurrent connectDB calls', async () => {
      let resolveConnect;
      const mockConnect = jest.fn(
        () =>
          new Promise((resolve) => {
            resolveConnect = resolve;
          })
      );
      const mockConnection = { readyState: 0 };

      jest.doMock('mongoose', () => ({
        connect: mockConnect,
        disconnect: jest.fn(),
        connection: mockConnection,
      }));

      const { connectDB } = require('../../src/config/db');

      const p1 = connectDB('mongodb+srv://test-uri');
      const p2 = connectDB('mongodb+srv://test-uri');

      expect(mockConnect).toHaveBeenCalledTimes(1);

      mockConnection.readyState = 1;
      resolveConnect({});
      await Promise.all([p1, p2]);
    });

    it('resets cached promise on connection failure so subsequent calls can retry', async () => {
      const mockConnect = jest
        .fn()
        .mockRejectedValueOnce(new Error('Atlas timeout'))
        .mockResolvedValueOnce({});
      const mockConnection = { readyState: 0 };

      jest.doMock('mongoose', () => ({
        connect: mockConnect,
        disconnect: jest.fn(),
        connection: mockConnection,
      }));

      const { connectDB } = require('../../src/config/db');

      await expect(connectDB('mongodb+srv://test-uri')).rejects.toThrow('Atlas timeout');

      mockConnection.readyState = 1;
      await connectDB('mongodb+srv://test-uri');

      expect(mockConnect).toHaveBeenCalledTimes(2);
    });
  });

  describe('Vercel serverless entry point (api/index.js)', () => {
    it('connects to MongoDB and delegates API requests to the Express app', async () => {
      const mockConnectDB = jest.fn().mockResolvedValue({});
      const mockApp = jest.fn((req, res) => res.status(200).json({ ok: true }));

      jest.doMock('../../src/config/db', () => ({ connectDB: mockConnectDB }));
      jest.doMock('../../src/config/env', () => ({
        mongoUri: 'mongodb+srv://mock-atlas-uri',
      }));
      jest.doMock('../../src/app', () => mockApp);

      const handler = require('../../api/index');
      const req = { url: '/api/events', method: 'GET' };
      const res = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn().mockReturnThis(),
      };

      await handler(req, res);

      expect(mockConnectDB).toHaveBeenCalledWith('mongodb+srv://mock-atlas-uri');
      expect(mockApp).toHaveBeenCalledWith(req, res);
    });

    it('returns HTTP 500 without exposing credentials when database connection fails', async () => {
      const mockConnectDB = jest
        .fn()
        .mockRejectedValue(new Error('Authentication failed for mongodb+srv://user:secret@host'));
      const mockApp = jest.fn();
      const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

      jest.doMock('../../src/config/db', () => ({ connectDB: mockConnectDB }));
      jest.doMock('../../src/config/env', () => ({
        mongoUri: 'mongodb+srv://mock-atlas-uri',
      }));
      jest.doMock('../../src/app', () => mockApp);

      const handler = require('../../api/index');
      const req = { url: '/api/events', method: 'GET' };
      const res = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn().mockReturnThis(),
      };

      await handler(req, res);

      expect(mockApp).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        message: 'Database connection error',
      });

      errorSpy.mockRestore();
    });
  });
});

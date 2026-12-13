jest.mock('../../../src/services/token.service', () => ({
  verifyToken: jest.fn(),
}));

const { verifyToken } = require('../../../src/services/token.service');
const {
  authenticateToken,
  authorizeRoles,
} = require('../../../src/middleware/auth.middleware');

function createMockResponse() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

describe('Auth Middleware', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('authenticateToken', () => {
    it('authenticates a valid Bearer token, attaches req.user, and calls next()', () => {
      verifyToken.mockReturnValue({ id: 'user-123', role: 'user', iat: 100, exp: 200 });
      const req = { headers: { authorization: 'Bearer valid.jwt.token' } };
      const res = createMockResponse();
      const next = jest.fn();

      authenticateToken(req, res, next);

      expect(verifyToken).toHaveBeenCalledWith('valid.jwt.token');
      expect(req.user).toEqual({ id: 'user-123', role: 'user', iat: 100, exp: 200 });
      expect(next).toHaveBeenCalledTimes(1);
      expect(next).toHaveBeenCalledWith();
      expect(res.status).not.toHaveBeenCalled();
    });

    it('rejects requests without an Authorization header with HTTP 401', () => {
      const req = { headers: {} };
      const res = createMockResponse();
      const next = jest.fn();

      authenticateToken(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({ message: expect.any(String) });
      expect(next).not.toHaveBeenCalled();
    });

    it('rejects Authorization header without Bearer scheme with HTTP 401', () => {
      const req = { headers: { authorization: 'Basic some-credentials' } };
      const res = createMockResponse();
      const next = jest.fn();

      authenticateToken(req, res, next);

      expect(verifyToken).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({ message: expect.any(String) });
      expect(next).not.toHaveBeenCalled();
    });

    it('rejects an empty Bearer token with HTTP 401', () => {
      const req = { headers: { authorization: 'Bearer   ' } };
      const res = createMockResponse();
      const next = jest.fn();

      authenticateToken(req, res, next);

      expect(verifyToken).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({ message: expect.any(String) });
      expect(next).not.toHaveBeenCalled();
    });

    it('rejects invalid or expired tokens with HTTP 401 and does not expose internal details', () => {
      verifyToken.mockImplementation(() => {
        throw new Error('jwt malformed: internal stack detail');
      });
      const req = { headers: { authorization: 'Bearer invalid.token' } };
      const res = createMockResponse();
      const next = jest.fn();

      authenticateToken(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({
        message: 'Invalid or expired authentication token',
      });
      expect(next).not.toHaveBeenCalled();
    });
  });

  describe('authorizeRoles', () => {
    it('allows an admin to access an admin-only route', () => {
      const middleware = authorizeRoles('admin');
      const req = { user: { id: 'admin-1', role: 'admin' } };
      const res = createMockResponse();
      const next = jest.fn();

      middleware(req, res, next);

      expect(next).toHaveBeenCalledTimes(1);
      expect(next).toHaveBeenCalledWith();
      expect(res.status).not.toHaveBeenCalled();
    });

    it('allows a user when the route permits the user role', () => {
      const middleware = authorizeRoles('user', 'admin');
      const req = { user: { id: 'user-1', role: 'user' } };
      const res = createMockResponse();
      const next = jest.fn();

      middleware(req, res, next);

      expect(next).toHaveBeenCalledTimes(1);
      expect(next).toHaveBeenCalledWith();
      expect(res.status).not.toHaveBeenCalled();
    });

    it('rejects a regular user accessing an admin-only route with HTTP 403', () => {
      const middleware = authorizeRoles('admin');
      const req = { user: { id: 'user-1', role: 'user' } };
      const res = createMockResponse();
      const next = jest.fn();

      middleware(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({ message: expect.any(String) });
      expect(next).not.toHaveBeenCalled();
    });

    it('rejects requests without an authenticated user with HTTP 401', () => {
      const middleware = authorizeRoles('admin');
      const req = {};
      const res = createMockResponse();
      const next = jest.fn();

      middleware(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({ message: expect.any(String) });
      expect(next).not.toHaveBeenCalled();
    });
  });
});

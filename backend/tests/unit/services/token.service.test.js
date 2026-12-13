const { generateToken, verifyToken } = require('../../../src/services/token.service');
const jwt = require('jsonwebtoken');

describe('Token Service', () => {
  const originalJwtSecret = process.env.JWT_SECRET;
  const originalJwtExpiresIn = process.env.JWT_EXPIRES_IN;
  const testSecret = 'test-jwt-secret-key-for-unit-tests';

  const sampleUser = {
    id: 'user-id-123',
    name: 'Alice Johnson',
    email: 'alice@example.com',
    role: 'user',
    password: 'PlainTextPassword123!',
    passwordHash: '$2b$10$hashedpasswordvalue',
  };

  beforeEach(() => {
    process.env.JWT_SECRET = testSecret;
    process.env.JWT_EXPIRES_IN = '1h';
  });

  afterAll(() => {
    if (originalJwtSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalJwtSecret;
    }

    if (originalJwtExpiresIn === undefined) {
      delete process.env.JWT_EXPIRES_IN;
    } else {
      process.env.JWT_EXPIRES_IN = originalJwtExpiresIn;
    }
  });

  it('generates a valid JWT containing user id and role with an expiration time', () => {
    const token = generateToken(sampleUser);

    expect(typeof token).toBe('string');

    const decoded = jwt.verify(token, testSecret);
    expect(decoded.id).toBe('user-id-123');
    expect(decoded.role).toBe('user');
    expect(typeof decoded.iat).toBe('number');
    expect(typeof decoded.exp).toBe('number');
    expect(decoded.exp).toBeGreaterThan(decoded.iat);
  });

  it('never includes password or passwordHash in the token payload', () => {
    const token = generateToken(sampleUser);
    const decoded = jwt.verify(token, testSecret);

    expect(decoded).not.toHaveProperty('password');
    expect(decoded).not.toHaveProperty('passwordHash');
  });

  it('verifies a valid token and returns the decoded payload', () => {
    const token = generateToken(sampleUser);
    const payload = verifyToken(token);

    expect(payload.id).toBe('user-id-123');
    expect(payload.role).toBe('user');
  });

  it('rejects a token signed with an invalid secret', () => {
    const invalidToken = jwt.sign(
      { id: sampleUser.id, role: sampleUser.role },
      'wrong-secret-key',
      { expiresIn: '1h' }
    );

    expect(() => verifyToken(invalidToken)).toThrow(
      expect.objectContaining({ statusCode: 401 })
    );
  });

  it('rejects an expired token', () => {
    const expiredToken = jwt.sign(
      { id: sampleUser.id, role: sampleUser.role },
      testSecret,
      { expiresIn: -10 }
    );

    expect(() => verifyToken(expiredToken)).toThrow(
      expect.objectContaining({ statusCode: 401 })
    );
  });

  it('rejects a malformed or missing token', () => {
    expect(() => verifyToken('not.a.valid.jwt')).toThrow(
      expect.objectContaining({ statusCode: 401 })
    );
    expect(() => verifyToken('')).toThrow(
      expect.objectContaining({ statusCode: 401 })
    );
    expect(() => verifyToken(null)).toThrow(
      expect.objectContaining({ statusCode: 401 })
    );
  });

  it('reads JWT_SECRET from environment configuration and throws if missing', () => {
    delete process.env.JWT_SECRET;

    expect(() => generateToken(sampleUser)).toThrow(/JWT_SECRET/i);
    expect(() => verifyToken('some.jwt.token')).toThrow(/JWT_SECRET/i);
  });
});

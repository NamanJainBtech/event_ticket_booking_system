jest.mock('../../src/models/User', () => ({
  findOne: jest.fn(),
}));

jest.mock('bcryptjs', () => ({
  compare: jest.fn(),
}));

const request = require('supertest');
const bcrypt = require('bcryptjs');
const app = require('../../src/app');
const User = require('../../src/models/User');

describe('POST /api/auth/login', () => {
  const originalJwtSecret = process.env.JWT_SECRET;

  const validCredentials = {
    email: 'alice@example.com',
    password: 'Password123!',
  };

  const mockUserRecord = {
    _id: 'user-id-123',
    name: 'Alice Johnson',
    email: 'alice@example.com',
    passwordHash: '$2b$10$hashedpasswordvalue',
    role: 'user',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  };

  let mockSelect;

  beforeAll(() => {
    process.env.JWT_SECRET = 'test-jwt-secret-for-integration';
  });

  afterAll(() => {
    if (originalJwtSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalJwtSecret;
    }
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockSelect = jest.fn();
    User.findOne.mockReturnValue({ select: mockSelect });
  });

  it('logs in a user with valid credentials and returns 200 with sanitized user data', async () => {
    mockSelect.mockResolvedValue(mockUserRecord);
    bcrypt.compare.mockResolvedValue(true);

    const response = await request(app)
      .post('/api/auth/login')
      .send(validCredentials);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      id: 'user-id-123',
      name: 'Alice Johnson',
      email: 'alice@example.com',
      role: 'user',
    });
    expect(typeof response.body.token).toBe('string');
    expect(response.body.token.length).toBeGreaterThan(0);
    expect(response.body).not.toHaveProperty('passwordHash');
    expect(response.body).not.toHaveProperty('password');
  });

  it('normalizes email with uppercase letters and surrounding whitespace', async () => {
    mockSelect.mockResolvedValue(mockUserRecord);
    bcrypt.compare.mockResolvedValue(true);

    const response = await request(app)
      .post('/api/auth/login')
      .send({
        email: '  ALICE@Example.COM  ',
        password: validCredentials.password,
      });

    expect(response.status).toBe(200);
    expect(User.findOne).toHaveBeenCalledWith({ email: 'alice@example.com' });
    expect(mockSelect).toHaveBeenCalledWith('+passwordHash');
  });

  it('returns 400 when email is missing', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .send({ password: validCredentials.password });

    expect(response.status).toBe(400);
    expect(response.body).toHaveProperty('message');
  });

  it('returns 400 when email format is invalid', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: 'not-an-email', password: validCredentials.password });

    expect(response.status).toBe(400);
    expect(response.body).toHaveProperty('message');
  });

  it('returns 400 when password is missing', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: validCredentials.email });

    expect(response.status).toBe(400);
    expect(response.body).toHaveProperty('message');
  });

  it('returns 401 when password is incorrect', async () => {
    mockSelect.mockResolvedValue(mockUserRecord);
    bcrypt.compare.mockResolvedValue(false);

    const response = await request(app)
      .post('/api/auth/login')
      .send({
        email: validCredentials.email,
        password: 'WrongPassword!',
      });

    expect(response.status).toBe(401);
    expect(response.body).toHaveProperty('message', 'Invalid email or password');
  });

  it('returns 401 with generic message when email does not exist', async () => {
    mockSelect.mockResolvedValue(null);

    const response = await request(app)
      .post('/api/auth/login')
      .send(validCredentials);

    expect(response.status).toBe(401);
    expect(response.body).toHaveProperty('message', 'Invalid email or password');
  });

  it('preserves existing user roles including admin', async () => {
    mockSelect.mockResolvedValue({ ...mockUserRecord, role: 'admin' });
    bcrypt.compare.mockResolvedValue(true);

    const response = await request(app)
      .post('/api/auth/login')
      .send(validCredentials);

    expect(response.status).toBe(200);
    expect(response.body.role).toBe('admin');
  });
});

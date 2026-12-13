jest.mock('../../src/models/User', () => ({
  findOne: jest.fn(),
  create: jest.fn(),
}));

jest.mock(
  'bcryptjs',
  () => ({
    hash: jest.fn(),
    compare: jest.fn(),
  }),
  { virtual: true }
);

const request = require('supertest');
const bcrypt = require('bcryptjs');
const app = require('../../src/app');
const User = require('../../src/models/User');

describe('POST /api/auth/register', () => {
  const originalJwtSecret = process.env.JWT_SECRET;

  const validPayload = {
    name: 'Alice Johnson',
    email: 'alice@example.com',
    password: 'Password123!',
  };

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
  });

  it('registers a new user and returns 201 with sanitized user data', async () => {
    User.findOne.mockResolvedValue(null);
    bcrypt.hash.mockResolvedValue('$2b$10$hashedpassword');
    User.create.mockResolvedValue({
      _id: 'user-id-123',
      name: 'Alice Johnson',
      email: 'alice@example.com',
      passwordHash: '$2b$10$hashedpassword',
      role: 'user',
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    });

    const response = await request(app)
      .post('/api/auth/register')
      .send(validPayload);

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      id: 'user-id-123',
      name: 'Alice Johnson',
      email: 'alice@example.com',
      role: 'user',
    });
    expect(typeof response.body.token).toBe('string');
    expect(response.body.token.length).toBeGreaterThan(0);
    expect(response.body).not.toHaveProperty('password');
    expect(response.body).not.toHaveProperty('passwordHash');
  });

  it('returns 400 when required fields are missing', async () => {
    const missingPayloads = [
      { email: validPayload.email, password: validPayload.password },
      { name: validPayload.name, password: validPayload.password },
      { name: validPayload.name, email: validPayload.email },
    ];

    for (const payload of missingPayloads) {
      const response = await request(app)
        .post('/api/auth/register')
        .send(payload);

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('message');
    }
  });

  it('returns 400 for an invalid email format', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ ...validPayload, email: 'invalid-email' });

    expect(response.status).toBe(400);
    expect(response.body).toHaveProperty('message');
  });

  it('returns 400 when password is shorter than 8 characters', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ ...validPayload, password: 'short12' });

    expect(response.status).toBe(400);
    expect(response.body).toHaveProperty('message');
  });

  it('returns 409 when email is already registered', async () => {
    User.findOne.mockResolvedValue({
      _id: 'existing-user-id',
      email: 'alice@example.com',
    });

    const response = await request(app)
      .post('/api/auth/register')
      .send(validPayload);

    expect(response.status).toBe(409);
    expect(response.body).toHaveProperty('message');
  });

  it('ignores client-supplied admin role and registers user with role "user"', async () => {
    User.findOne.mockResolvedValue(null);
    bcrypt.hash.mockResolvedValue('$2b$10$hashedpassword');
    User.create.mockResolvedValue({
      _id: 'user-id-123',
      name: 'Alice Johnson',
      email: 'alice@example.com',
      passwordHash: '$2b$10$hashedpassword',
      role: 'user',
    });

    const response = await request(app)
      .post('/api/auth/register')
      .send({ ...validPayload, role: 'admin' });

    expect(response.status).toBe(201);
    expect(response.body.role).toBe('user');
    expect(User.create).toHaveBeenCalledWith(
      expect.objectContaining({
        role: 'user',
      })
    );
  });
});

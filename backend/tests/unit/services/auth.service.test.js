jest.mock('../../../src/models/User', () => ({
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

const bcrypt = require('bcryptjs');
const User = require('../../../src/models/User');
const { registerUser } = require('../../../src/services/auth.service');

describe('Auth Service - registerUser', () => {
  const validInput = {
    name: 'Alice Johnson',
    email: 'alice@example.com',
    password: 'Password123!',
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('registers a new user with valid name, email, and password', async () => {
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

    const result = await registerUser(validInput);

    expect(User.findOne).toHaveBeenCalledWith({ email: 'alice@example.com' });
    expect(User.create).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      id: 'user-id-123',
      name: 'Alice Johnson',
      email: 'alice@example.com',
      role: 'user',
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    });
  });

  it('hashes the password before saving and never stores plain-text password', async () => {
    User.findOne.mockResolvedValue(null);
    bcrypt.hash.mockResolvedValue('$2b$10$securehashvalue');
    User.create.mockResolvedValue({
      _id: 'user-id-123',
      name: 'Alice Johnson',
      email: 'alice@example.com',
      passwordHash: '$2b$10$securehashvalue',
      role: 'user',
    });

    await registerUser(validInput);

    expect(bcrypt.hash).toHaveBeenCalledWith('Password123!', expect.any(Number));
    const createPayload = User.create.mock.calls[0][0];
    expect(createPayload.passwordHash).toBe('$2b$10$securehashvalue');
    expect(createPayload.password).toBeUndefined();
  });

  it('normalizes email to lowercase and trims whitespace', async () => {
    User.findOne.mockResolvedValue(null);
    bcrypt.hash.mockResolvedValue('$2b$10$securehashvalue');
    User.create.mockResolvedValue({
      _id: 'user-id-123',
      name: 'Alice Johnson',
      email: 'alice@example.com',
      passwordHash: '$2b$10$securehashvalue',
      role: 'user',
    });

    const result = await registerUser({
      ...validInput,
      email: '  ALICE@Example.COM  ',
    });

    expect(User.findOne).toHaveBeenCalledWith({ email: 'alice@example.com' });
    expect(User.create).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'alice@example.com',
      })
    );
    expect(result.email).toBe('alice@example.com');
  });

  it('assigns the default "user" role even if another role is provided', async () => {
    User.findOne.mockResolvedValue(null);
    bcrypt.hash.mockResolvedValue('$2b$10$securehashvalue');
    User.create.mockResolvedValue({
      _id: 'user-id-123',
      name: 'Alice Johnson',
      email: 'alice@example.com',
      passwordHash: '$2b$10$securehashvalue',
      role: 'user',
    });

    const result = await registerUser({ ...validInput, role: 'admin' });

    expect(User.create).toHaveBeenCalledWith(
      expect.objectContaining({
        role: 'user',
      })
    );
    expect(result.role).toBe('user');
  });

  it('rejects missing name', async () => {
    await expect(
      registerUser({ email: validInput.email, password: validInput.password })
    ).rejects.toMatchObject({ statusCode: 400 });

    expect(User.create).not.toHaveBeenCalled();
  });

  it('rejects missing email', async () => {
    await expect(
      registerUser({ name: validInput.name, password: validInput.password })
    ).rejects.toMatchObject({ statusCode: 400 });

    expect(User.create).not.toHaveBeenCalled();
  });

  it('rejects missing password', async () => {
    await expect(
      registerUser({ name: validInput.name, email: validInput.email })
    ).rejects.toMatchObject({ statusCode: 400 });

    expect(User.create).not.toHaveBeenCalled();
  });

  it('rejects invalid email format', async () => {
    await expect(
      registerUser({ ...validInput, email: 'not-an-email' })
    ).rejects.toMatchObject({ statusCode: 400 });

    expect(User.findOne).not.toHaveBeenCalled();
    expect(User.create).not.toHaveBeenCalled();
  });

  it('rejects password shorter than the minimum length (8 characters)', async () => {
    await expect(
      registerUser({ ...validInput, password: 'short12' })
    ).rejects.toMatchObject({ statusCode: 400 });

    expect(bcrypt.hash).not.toHaveBeenCalled();
    expect(User.create).not.toHaveBeenCalled();
  });

  it('rejects duplicate email registration with a 409 conflict error', async () => {
    User.findOne.mockResolvedValue({
      _id: 'existing-user-id',
      email: 'alice@example.com',
    });

    await expect(registerUser(validInput)).rejects.toMatchObject({
      statusCode: 409,
    });

    expect(bcrypt.hash).not.toHaveBeenCalled();
    expect(User.create).not.toHaveBeenCalled();
  });

  it('does not include passwordHash in the returned user data', async () => {
    User.findOne.mockResolvedValue(null);
    bcrypt.hash.mockResolvedValue('$2b$10$securehashvalue');
    User.create.mockResolvedValue({
      _id: 'user-id-123',
      name: 'Alice Johnson',
      email: 'alice@example.com',
      passwordHash: '$2b$10$securehashvalue',
      role: 'user',
    });

    const result = await registerUser(validInput);

    expect(result).not.toHaveProperty('passwordHash');
    expect(result).not.toHaveProperty('password');
  });
});

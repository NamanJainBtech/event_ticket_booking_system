jest.mock('../../../src/models/User', () => ({
  findOne: jest.fn(),
}));

jest.mock('bcryptjs', () => ({
  hash: jest.fn(),
  compare: jest.fn(),
}));

const bcrypt = require('bcryptjs');
const User = require('../../../src/models/User');
const { loginUser } = require('../../../src/services/auth.service');

describe('Auth Service - loginUser', () => {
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

  beforeEach(() => {
    jest.clearAllMocks();
    mockSelect = jest.fn();
    User.findOne.mockReturnValue({ select: mockSelect });
  });

  it('logs in a user with valid email and password', async () => {
    mockSelect.mockResolvedValue(mockUserRecord);
    bcrypt.compare.mockResolvedValue(true);

    const result = await loginUser(validCredentials);

    expect(User.findOne).toHaveBeenCalledWith({ email: 'alice@example.com' });
    expect(mockSelect).toHaveBeenCalledWith('+passwordHash');
    expect(result).toEqual({
      id: 'user-id-123',
      name: 'Alice Johnson',
      email: 'alice@example.com',
      role: 'user',
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    });
  });

  it('trims and lowercases email before lookup', async () => {
    mockSelect.mockResolvedValue(mockUserRecord);
    bcrypt.compare.mockResolvedValue(true);

    await loginUser({
      ...validCredentials,
      email: '  ALICE@Example.COM  ',
    });

    expect(User.findOne).toHaveBeenCalledWith({ email: 'alice@example.com' });
    expect(mockSelect).toHaveBeenCalledWith('+passwordHash');
  });

  it('verifies the submitted password using bcryptjs.compare()', async () => {
    mockSelect.mockResolvedValue(mockUserRecord);
    bcrypt.compare.mockResolvedValue(true);

    await loginUser(validCredentials);

    expect(bcrypt.compare).toHaveBeenCalledWith(
      'Password123!',
      '$2b$10$hashedpasswordvalue'
    );
  });

  it('rejects missing email with statusCode 400', async () => {
    await expect(
      loginUser({ password: validCredentials.password })
    ).rejects.toMatchObject({ statusCode: 400 });

    expect(User.findOne).not.toHaveBeenCalled();
  });

  it('rejects invalid email format with statusCode 400', async () => {
    await expect(
      loginUser({ email: 'not-an-email', password: validCredentials.password })
    ).rejects.toMatchObject({ statusCode: 400 });

    expect(User.findOne).not.toHaveBeenCalled();
  });

  it('rejects missing password with statusCode 400', async () => {
    await expect(
      loginUser({ email: validCredentials.email })
    ).rejects.toMatchObject({ statusCode: 400 });

    expect(User.findOne).not.toHaveBeenCalled();
  });

  it('rejects incorrect password with statusCode 401', async () => {
    mockSelect.mockResolvedValue(mockUserRecord);
    bcrypt.compare.mockResolvedValue(false);

    await expect(loginUser(validCredentials)).rejects.toMatchObject({
      statusCode: 401,
    });
  });

  it('rejects non-existent email with statusCode 401 and a generic invalid-credentials message', async () => {
    mockSelect.mockResolvedValue(null);

    await expect(loginUser(validCredentials)).rejects.toMatchObject({
      statusCode: 401,
      message: 'Invalid email or password',
    });

    expect(bcrypt.compare).not.toHaveBeenCalled();
  });

  it('never includes passwordHash or submitted password in the returned user data', async () => {
    mockSelect.mockResolvedValue(mockUserRecord);
    bcrypt.compare.mockResolvedValue(true);

    const result = await loginUser(validCredentials);

    expect(result).not.toHaveProperty('passwordHash');
    expect(result).not.toHaveProperty('password');
  });

  it('preserves the user role without modifying it', async () => {
    mockSelect.mockResolvedValue({ ...mockUserRecord, role: 'admin' });
    bcrypt.compare.mockResolvedValue(true);

    const result = await loginUser(validCredentials);

    expect(result.role).toBe('admin');
  });
});

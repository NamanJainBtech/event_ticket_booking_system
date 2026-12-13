const User = require('../../../src/models/User');

describe('User Model Schema Validation', () => {
  const validUserData = {
    name: 'Alice Johnson',
    email: 'alice@example.com',
    passwordHash: '$2b$10$hashedpasswordexamplevalue',
  };

  it('validates a valid user and defaults role to "user"', () => {
    const user = new User(validUserData);
    const error = user.validateSync();

    expect(error).toBeUndefined();
    expect(user.role).toBe('user');
  });

  it('allows "admin" as a valid role', () => {
    const user = new User({ ...validUserData, role: 'admin' });
    const error = user.validateSync();

    expect(error).toBeUndefined();
    expect(user.role).toBe('admin');
  });

  it('trims name and email, and lowercases email', () => {
    const user = new User({
      ...validUserData,
      name: '  Alice Johnson  ',
      email: '  ALICE@Example.COM  ',
    });
    const error = user.validateSync();

    expect(error).toBeUndefined();
    expect(user.name).toBe('Alice Johnson');
    expect(user.email).toBe('alice@example.com');
  });

  it('requires name', () => {
    const { name, ...withoutName } = validUserData;
    const user = new User(withoutName);
    const error = user.validateSync();

    expect(error).toBeDefined();
    expect(error.errors.name).toBeDefined();
  });

  it('requires email', () => {
    const { email, ...withoutEmail } = validUserData;
    const user = new User(withoutEmail);
    const error = user.validateSync();

    expect(error).toBeDefined();
    expect(error.errors.email).toBeDefined();
  });

  it('requires passwordHash', () => {
    const { passwordHash, ...withoutPassword } = validUserData;
    const user = new User(withoutPassword);
    const error = user.validateSync();

    expect(error).toBeDefined();
    expect(error.errors.passwordHash).toBeDefined();
  });

  it('rejects name shorter than 2 characters', () => {
    const user = new User({ ...validUserData, name: 'A' });
    const error = user.validateSync();

    expect(error).toBeDefined();
    expect(error.errors.name).toBeDefined();
  });

  it('rejects name longer than 100 characters', () => {
    const user = new User({ ...validUserData, name: 'A'.repeat(101) });
    const error = user.validateSync();

    expect(error).toBeDefined();
    expect(error.errors.name).toBeDefined();
  });

  it('rejects invalid email formats', () => {
    const invalidEmails = ['invalid-email', 'user@', '@example.com', 'user@domain'];

    invalidEmails.forEach((email) => {
      const user = new User({ ...validUserData, email });
      const error = user.validateSync();

      expect(error).toBeDefined();
      expect(error.errors.email).toBeDefined();
    });
  });

  it('rejects invalid role values', () => {
    const user = new User({ ...validUserData, role: 'superadmin' });
    const error = user.validateSync();

    expect(error).toBeDefined();
    expect(error.errors.role).toBeDefined();
  });

  it('configures passwordHash with select: false', () => {
    const passwordPath = User.schema.path('passwordHash');

    expect(passwordPath.options.select).toBe(false);
  });

  it('configures email with unique: true', () => {
    const emailPath = User.schema.path('email');

    expect(emailPath.options.unique).toBe(true);
  });

  it('enables Mongoose timestamps', () => {
    expect(User.schema.options.timestamps).toBe(true);
  });
});

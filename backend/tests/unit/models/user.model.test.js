const User = require('../../../src/models/User');

async function getValidationError(doc) {
  try {
    await doc.validate();
    return null;
  } catch (error) {
    return error;
  }
}

describe('User Model Schema Validation', () => {
  const validUserData = {
    name: 'Alice Johnson',
    email: 'alice@example.com',
    passwordHash: '$2b$10$hashedpasswordexamplevalue',
  };

  it('validates a valid user and defaults role to "user"', async () => {
    const user = new User(validUserData);
    const error = await getValidationError(user);

    expect(error).toBeNull();
    expect(user.role).toBe('user');
  });

  it('allows "admin" as a valid role', async () => {
    const user = new User({ ...validUserData, role: 'admin' });
    const error = await getValidationError(user);

    expect(error).toBeNull();
    expect(user.role).toBe('admin');
  });

  it('trims name and email, and lowercases email', async () => {
    const user = new User({
      ...validUserData,
      name: '  Alice Johnson  ',
      email: '  ALICE@Example.COM  ',
    });
    const error = await getValidationError(user);

    expect(error).toBeNull();
    expect(user.name).toBe('Alice Johnson');
    expect(user.email).toBe('alice@example.com');
  });

  it('requires name', async () => {
    const { name, ...withoutName } = validUserData;
    const user = new User(withoutName);
    const error = await getValidationError(user);

    expect(error).not.toBeNull();
    expect(error.errors.name).toBeDefined();
  });

  it('requires email', async () => {
    const { email, ...withoutEmail } = validUserData;
    const user = new User(withoutEmail);
    const error = await getValidationError(user);

    expect(error).not.toBeNull();
    expect(error.errors.email).toBeDefined();
  });

  it('requires passwordHash', async () => {
    const { passwordHash, ...withoutPassword } = validUserData;
    const user = new User(withoutPassword);
    const error = await getValidationError(user);

    expect(error).not.toBeNull();
    expect(error.errors.passwordHash).toBeDefined();
  });

  it('rejects name shorter than 2 characters', async () => {
    const user = new User({ ...validUserData, name: 'A' });
    const error = await getValidationError(user);

    expect(error).not.toBeNull();
    expect(error.errors.name).toBeDefined();
  });

  it('rejects name longer than 100 characters', async () => {
    const user = new User({ ...validUserData, name: 'A'.repeat(101) });
    const error = await getValidationError(user);

    expect(error).not.toBeNull();
    expect(error.errors.name).toBeDefined();
  });

  it('rejects invalid email formats', async () => {
    const invalidEmails = ['invalid-email', 'user@', '@example.com', 'user@domain'];

    for (const email of invalidEmails) {
      const user = new User({ ...validUserData, email });
      const error = await getValidationError(user);

      expect(error).not.toBeNull();
      expect(error.errors.email).toBeDefined();
    }
  });

  it('rejects invalid role values', async () => {
    const user = new User({ ...validUserData, role: 'superadmin' });
    const error = await getValidationError(user);

    expect(error).not.toBeNull();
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

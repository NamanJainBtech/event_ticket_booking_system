jest.mock('../../src/models/User', () => ({
  findOne: jest.fn(),
  create: jest.fn(),
}));

jest.mock('../../src/models/Event', () => ({
  findOne: jest.fn(),
  create: jest.fn(),
  findOneAndUpdate: jest.fn(),
  EVENT_CATEGORIES: ['concert', 'conference', 'sports', 'theatre', 'other'],
}));

jest.mock('../../src/models/Booking', () => ({
  findById: jest.fn(),
  create: jest.fn(),
}));

jest.mock('bcryptjs', () => ({
  hash: jest.fn(),
}));

jest.mock('../../src/config/db', () => ({
  connectDB: jest.fn(),
  disconnectDB: jest.fn(),
}));

jest.mock('../../src/config/env', () => ({
  mongoUri: 'mongodb+srv://mock-atlas-uri',
}));

const bcrypt = require('bcryptjs');
const User = require('../../src/models/User');
const Event = require('../../src/models/Event');
const Booking = require('../../src/models/Booking');
const { connectDB, disconnectDB } = require('../../src/config/db');
const { seedDatabase, runSeed } = require('../../src/seed/seed');

describe('Database Seeder', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'log').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('seeds 1 admin, 3 regular users, >= 8 upcoming events across all categories, and bookings', async () => {
    User.findOne.mockResolvedValue(null);
    bcrypt.hash.mockResolvedValue('$2b$10$hashedseedpassword');
    User.create.mockImplementation(async (doc) => ({
      _id: `user-${doc.email}`,
      ...doc,
    }));

    Event.findOne.mockResolvedValue(null);
    Event.create.mockImplementation(async (doc) => ({
      _id: `event-${doc.eventCode}`,
      ...doc,
    }));

    Booking.findById.mockResolvedValue(null);
    Event.findOneAndUpdate.mockImplementation(async ({ _id }, update) => ({
      _id,
      availableSeats: 100 + (update.$inc?.availableSeats || 0),
    }));
    Booking.create.mockImplementation(async (doc) => doc);

    const summary = await seedDatabase();

    // 1 admin + 3 regular users
    expect(User.create).toHaveBeenCalledTimes(4);
    const createdUsers = User.create.mock.calls.map(([u]) => u);
    expect(createdUsers.filter((u) => u.role === 'admin')).toHaveLength(1);
    expect(createdUsers.filter((u) => u.role === 'user')).toHaveLength(3);

    // Passwords hashed and never stored in plaintext
    expect(bcrypt.hash).toHaveBeenCalledTimes(4);
    createdUsers.forEach((u) => {
      expect(u.passwordHash).toBe('$2b$10$hashedseedpassword');
      expect(u.password).toBeUndefined();
    });

    // At least 8 upcoming events covering all 5 categories
    expect(Event.create.mock.calls.length).toBeGreaterThanOrEqual(8);
    const createdEvents = Event.create.mock.calls.map(([e]) => e);
    const categories = new Set(createdEvents.map((e) => e.category));
    ['concert', 'conference', 'sports', 'theatre', 'other'].forEach((cat) => {
      expect(categories.has(cat)).toBe(true);
    });
    createdEvents.forEach((e) => {
      expect(new Date(e.dateTime).getTime()).toBeGreaterThan(Date.now());
      expect(e.availableSeats).toBe(e.totalSeats);
    });

    // Confirmed and cancelled bookings with valid relationships and pricing
    expect(Booking.create.mock.calls.length).toBeGreaterThanOrEqual(4);
    const createdBookings = Booking.create.mock.calls.map(([b]) => b);
    const confirmedBookings = createdBookings.filter((b) => b.status === 'confirmed');
    const cancelledBookings = createdBookings.filter((b) => b.status === 'cancelled');
    expect(confirmedBookings.length).toBeGreaterThanOrEqual(2);
    expect(cancelledBookings.length).toBeGreaterThanOrEqual(1);

    createdBookings.forEach((b) => {
      expect(b.userId).toBeDefined();
      expect(b.eventId).toBeDefined();
      expect(b.totalPrice).toBe(Math.round(b.ticketPrice * b.tickets * 100) / 100);
    });

    // Only confirmed bookings decrement availableSeats
    expect(Event.findOneAndUpdate).toHaveBeenCalledTimes(confirmedBookings.length);

    expect(summary.users.inserted).toBe(4);
    expect(summary.events.inserted).toBeGreaterThanOrEqual(8);
    expect(summary.bookings.inserted).toBe(createdBookings.length);
  });

  it('is idempotent and skips already-seeded records without deleting unrelated data', async () => {
    User.findOne.mockImplementation(async ({ email }) => ({
      _id: `existing-${email}`,
      email,
    }));
    Event.findOne.mockImplementation(async ({ eventCode }) => ({
      _id: `existing-${eventCode}`,
      eventCode,
      ticketPrice: 50,
    }));
    Booking.findById.mockImplementation(async (id) => ({ _id: id }));

    const summary = await seedDatabase();

    expect(User.create).not.toHaveBeenCalled();
    expect(Event.create).not.toHaveBeenCalled();
    expect(Booking.create).not.toHaveBeenCalled();
    expect(Event.findOneAndUpdate).not.toHaveBeenCalled();
    expect(summary.users.inserted).toBe(0);
    expect(summary.users.skipped).toBe(4);
    expect(summary.events.inserted).toBe(0);
    expect(summary.bookings.inserted).toBe(0);
  });

  it('connects and disconnects cleanly in runSeed and exits 1 on error', async () => {
    const exitSpy = jest.spyOn(process, 'exit').mockImplementation(() => {});
    connectDB.mockResolvedValue({});
    disconnectDB.mockResolvedValue(undefined);
    User.findOne.mockResolvedValue({ _id: 'u1' });
    Event.findOne.mockResolvedValue({ _id: 'e1', ticketPrice: 50 });
    Booking.findById.mockResolvedValue({ _id: 'b1' });

    await runSeed();

    expect(connectDB).toHaveBeenCalledWith('mongodb+srv://mock-atlas-uri');
    expect(disconnectDB).toHaveBeenCalledTimes(1);
    expect(exitSpy).not.toHaveBeenCalledWith(1);

    jest.clearAllMocks();
    connectDB.mockRejectedValue(new Error('Connection failed'));
    disconnectDB.mockResolvedValue(undefined);

    await runSeed();

    expect(disconnectDB).toHaveBeenCalledTimes(1);
    expect(exitSpy).toHaveBeenCalledWith(1);

    exitSpy.mockRestore();
  });
});

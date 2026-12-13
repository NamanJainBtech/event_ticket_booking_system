const bcrypt = require('bcryptjs');
const env = require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User');
const Event = require('../models/Event');
const Booking = require('../models/Booking');

const SALT_ROUNDS = 10;

function daysFromNow(days) {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

function roundCurrency(amount) {
  return Math.round(amount * 100) / 100;
}

const SEED_USERS = [
  {
    name: 'Admin User',
    email: 'admin@eventhub.com',
    password: 'AdminPassword123!',
    role: 'admin',
  },
  {
    name: 'Alice Johnson',
    email: 'alice@eventhub.com',
    password: 'UserPassword123!',
    role: 'user',
  },
  {
    name: 'Bob Smith',
    email: 'bob@eventhub.com',
    password: 'UserPassword123!',
    role: 'user',
  },
  {
    name: 'Charlie Davis',
    email: 'charlie@eventhub.com',
    password: 'UserPassword123!',
    role: 'user',
  },
];

const SEED_EVENTS = [
  {
    eventCode: 'CONC-2026-01',
    name: 'Midnight Symphony Live',
    venue: 'Royal Concert Hall',
    category: 'concert',
    daysAhead: 10,
    ticketPrice: 85,
    totalSeats: 200,
  },
  {
    eventCode: 'CONC-2026-02',
    name: 'Indie Horizon Tour',
    venue: 'Skyline Amphitheatre',
    category: 'concert',
    daysAhead: 24,
    ticketPrice: 65,
    totalSeats: 350,
  },
  {
    eventCode: 'CONF-2026-01',
    name: 'Cloud Architecture Summit',
    venue: 'Metro Convention Center',
    category: 'conference',
    daysAhead: 14,
    ticketPrice: 199,
    totalSeats: 500,
  },
  {
    eventCode: 'CONF-2026-02',
    name: 'AI Engineering Forum',
    venue: 'Innovation Hub Auditorium',
    category: 'conference',
    daysAhead: 32,
    ticketPrice: 149,
    totalSeats: 300,
  },
  {
    eventCode: 'SPRT-2026-01',
    name: 'City Championship Finals',
    venue: 'National Stadium',
    category: 'sports',
    daysAhead: 18,
    ticketPrice: 120,
    totalSeats: 800,
  },
  {
    eventCode: 'SPRT-2026-02',
    name: 'Pro Tennis Open',
    venue: 'Grand Slam Arena',
    category: 'sports',
    daysAhead: 40,
    ticketPrice: 95,
    totalSeats: 400,
  },
  {
    eventCode: 'THTR-2026-01',
    name: 'The Glass Horizon',
    venue: 'Grand Lyric Theatre',
    category: 'theatre',
    daysAhead: 12,
    ticketPrice: 75,
    totalSeats: 180,
  },
  {
    eventCode: 'THTR-2026-02',
    name: 'Shakespeare Under the Stars',
    venue: 'Botanical Playhouse',
    category: 'theatre',
    daysAhead: 28,
    ticketPrice: 55,
    totalSeats: 150,
  },
  {
    eventCode: 'OTHR-2026-01',
    name: 'Culinary & Jazz Evening',
    venue: 'Harbor Pavilion',
    category: 'other',
    daysAhead: 20,
    ticketPrice: 110,
    totalSeats: 120,
  },
  {
    eventCode: 'OTHR-2026-02',
    name: 'Designers & Makers Expo',
    venue: 'Civic Exhibition Hall',
    category: 'other',
    daysAhead: 35,
    ticketPrice: 40,
    totalSeats: 250,
  },
];

const SEED_BOOKINGS = [
  {
    _id: '660000000000000000000101',
    userEmail: 'alice@eventhub.com',
    eventCode: 'CONC-2026-01',
    tickets: 2,
    status: 'confirmed',
  },
  {
    _id: '660000000000000000000102',
    userEmail: 'alice@eventhub.com',
    eventCode: 'CONF-2026-01',
    tickets: 1,
    status: 'confirmed',
  },
  {
    _id: '660000000000000000000103',
    userEmail: 'bob@eventhub.com',
    eventCode: 'SPRT-2026-01',
    tickets: 4,
    status: 'confirmed',
  },
  {
    _id: '660000000000000000000104',
    userEmail: 'charlie@eventhub.com',
    eventCode: 'THTR-2026-01',
    tickets: 2,
    status: 'confirmed',
  },
  {
    _id: '660000000000000000000105',
    userEmail: 'bob@eventhub.com',
    eventCode: 'OTHR-2026-01',
    tickets: 2,
    status: 'cancelled',
  },
];

async function seedUsers() {
  const stats = { inserted: 0, skipped: 0 };
  const userByEmail = new Map();

  for (const seedUser of SEED_USERS) {
    const email = seedUser.email.toLowerCase();
    let user = await User.findOne({ email });

    if (user) {
      stats.skipped += 1;
    } else {
      const passwordHash = await bcrypt.hash(seedUser.password, SALT_ROUNDS);
      user = await User.create({
        name: seedUser.name,
        email,
        passwordHash,
        role: seedUser.role,
      });
      stats.inserted += 1;
    }

    userByEmail.set(email, user);
  }

  return { userByEmail, stats };
}

async function seedEvents() {
  const stats = { inserted: 0, skipped: 0 };
  const eventByCode = new Map();

  for (const seedEvent of SEED_EVENTS) {
    const eventCode = seedEvent.eventCode.toUpperCase();
    let event = await Event.findOne({ eventCode });

    if (event) {
      stats.skipped += 1;
    } else {
      event = await Event.create({
        eventCode,
        name: seedEvent.name,
        venue: seedEvent.venue,
        category: seedEvent.category,
        dateTime: daysFromNow(seedEvent.daysAhead),
        ticketPrice: seedEvent.ticketPrice,
        totalSeats: seedEvent.totalSeats,
        availableSeats: seedEvent.totalSeats,
      });
      stats.inserted += 1;
    }

    eventByCode.set(eventCode, event);
  }

  return { eventByCode, stats };
}

async function seedBookings(userByEmail, eventByCode) {
  const stats = { inserted: 0, skipped: 0 };

  for (const seedBooking of SEED_BOOKINGS) {
    const existing = await Booking.findById(seedBooking._id);
    if (existing) {
      stats.skipped += 1;
      continue;
    }

    const user = userByEmail.get(seedBooking.userEmail);
    const event = eventByCode.get(seedBooking.eventCode);
    if (!user || !event) {
      stats.skipped += 1;
      continue;
    }

    if (seedBooking.status === 'confirmed') {
      const updatedEvent = await Event.findOneAndUpdate(
        { _id: event._id, availableSeats: { $gte: seedBooking.tickets } },
        { $inc: { availableSeats: -seedBooking.tickets } },
        { new: true }
      );
      if (!updatedEvent) {
        stats.skipped += 1;
        continue;
      }
    }

    await Booking.create({
      _id: seedBooking._id,
      userId: user._id,
      eventId: event._id,
      tickets: seedBooking.tickets,
      ticketPrice: event.ticketPrice,
      totalPrice: roundCurrency(event.ticketPrice * seedBooking.tickets),
      status: seedBooking.status,
      bookedAt: new Date(),
      cancelledAt: seedBooking.status === 'cancelled' ? new Date() : null,
    });
    stats.inserted += 1;
  }

  return stats;
}

async function seedDatabase() {
  const { userByEmail, stats: users } = await seedUsers();
  const { eventByCode, stats: events } = await seedEvents();
  const bookings = await seedBookings(userByEmail, eventByCode);

  console.log(
    `Seed summary — Users: +${users.inserted} (${users.skipped} skipped), ` +
      `Events: +${events.inserted} (${events.skipped} skipped), ` +
      `Bookings: +${bookings.inserted} (${bookings.skipped} skipped)`
  );

  return { users, events, bookings };
}

async function runSeed() {
  try {
    await connectDB(env.mongoUri);
    return await seedDatabase();
  } catch (error) {
    console.error('Database seeding failed:', error.message);
    process.exit(1);
    return null;
  } finally {
    await disconnectDB();
  }
}

if (require.main === module) {
  runSeed();
}

module.exports = {
  seedDatabase,
  runSeed,
};

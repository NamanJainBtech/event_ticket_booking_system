jest.mock('../../src/models/Event', () => ({
  findOneAndUpdate: jest.fn(),
  findById: jest.fn(),
}));

jest.mock('../../src/models/Booking', () => ({
  create: jest.fn(),
  find: jest.fn(),
  findById: jest.fn(),
  findOneAndUpdate: jest.fn(),
}));

const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../../src/app');
const Event = require('../../src/models/Event');
const Booking = require('../../src/models/Booking');
const { generateToken } = require('../../src/services/token.service');

describe('Booking & Cancellation API', () => {
  const originalJwtSecret = process.env.JWT_SECRET;
  const userId = new mongoose.Types.ObjectId().toString();
  const otherUserId = new mongoose.Types.ObjectId().toString();
  const eventId = new mongoose.Types.ObjectId().toString();
  const bookingId = new mongoose.Types.ObjectId().toString();
  const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000);

  let userToken;
  let mockSession;

  beforeAll(() => {
    process.env.JWT_SECRET = 'test-jwt-secret-for-bookings';
    userToken = generateToken({ id: userId, role: 'user' });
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
    mockSession = {
      withTransaction: jest.fn(async (fn) => fn()),
      endSession: jest.fn().mockResolvedValue(undefined),
    };
    jest.spyOn(mongoose, 'startSession').mockResolvedValue(mockSession);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('Authentication enforcement', () => {
    it('returns 401 when accessing booking endpoints without a token', async () => {
      const responses = await Promise.all([
        request(app).post(`/api/events/${eventId}/book`).send({ tickets: 2 }),
        request(app).get('/api/bookings/me'),
        request(app).post(`/api/bookings/${bookingId}/cancel`),
      ]);

      responses.forEach((res) => {
        expect(res.status).toBe(401);
      });
    });
  });

  describe('POST /api/events/:id/book', () => {
    it('books tickets, ignores client-supplied price/user/status, and returns 201', async () => {
      Event.findOneAndUpdate.mockResolvedValue({
        _id: eventId,
        ticketPrice: 60,
        availableSeats: 48,
        dateTime: futureDate,
      });
      Booking.create.mockResolvedValue({
        _id: bookingId,
        userId,
        eventId,
        tickets: 2,
        ticketPrice: 60,
        totalPrice: 120,
        status: 'confirmed',
        bookedAt: new Date(),
      });

      const response = await request(app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          tickets: 2,
          userId: otherUserId,
          ticketPrice: 1,
          totalPrice: 1,
          status: 'cancelled',
        });

      expect(response.status).toBe(201);
      expect(Booking.create).toHaveBeenCalledWith({
        userId,
        eventId,
        tickets: 2,
        ticketPrice: 60,
        totalPrice: 120,
        status: 'confirmed',
      });
      expect(response.body.totalPrice).toBe(120);
      expect(response.body.status).toBe('confirmed');
    });

    it('returns 400 for missing or invalid ticket counts', async () => {
      for (const payload of [{}, { tickets: 0 }, { tickets: -1 }, { tickets: 1.5 }]) {
        const response = await request(app)
          .post(`/api/events/${eventId}/book`)
          .set('Authorization', `Bearer ${userToken}`)
          .send(payload);

        expect(response.status).toBe(400);
      }
    });

    it('returns 404 when booking a nonexistent event', async () => {
      Event.findOneAndUpdate.mockResolvedValue(null);
      Event.findById.mockResolvedValue(null);

      const response = await request(app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });

      expect(response.status).toBe(404);
    });

    it('returns 400 when booking a past event', async () => {
      Event.findOneAndUpdate.mockResolvedValue(null);
      Event.findById.mockResolvedValue({
        _id: eventId,
        dateTime: pastDate,
        availableSeats: 20,
      });

      const response = await request(app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });

      expect(response.status).toBe(400);
    });

    it('returns 400 when requested tickets exceed availableSeats', async () => {
      Event.findOneAndUpdate.mockResolvedValue(null);
      Event.findById.mockResolvedValue({
        _id: eventId,
        dateTime: futureDate,
        availableSeats: 1,
      });

      const response = await request(app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });

      expect(response.status).toBe(400);
    });
  });

  describe('GET /api/bookings/me', () => {
    it('returns 200 with only the authenticated user bookings', async () => {
      const myBookings = [{ _id: bookingId, userId, tickets: 2, status: 'confirmed' }];
      const sortMock = jest.fn().mockResolvedValue(myBookings);
      const populateMock = jest.fn().mockReturnValue({ sort: sortMock });
      Booking.find.mockReturnValue({ populate: populateMock });

      const response = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(Booking.find).toHaveBeenCalledWith({ userId });
      expect(response.body).toEqual(myBookings);
    });
  });

  describe('POST /api/bookings/:id/cancel', () => {
    function buildChainableResult(value) {
      return {
        session: jest.fn().mockResolvedValue(value),
      };
    }

    it('cancels the booking and returns 200', async () => {
      Booking.findById.mockReturnValue(
        buildChainableResult({
          _id: bookingId,
          userId,
          eventId,
          tickets: 2,
          status: 'confirmed',
        })
      );
      Event.findById.mockReturnValue(
        buildChainableResult({
          _id: eventId,
          dateTime: futureDate,
        })
      );
      const cancelledDoc = {
        _id: bookingId,
        userId,
        eventId,
        tickets: 2,
        status: 'cancelled',
        cancelledAt: new Date().toISOString(),
      };
      Booking.findOneAndUpdate.mockResolvedValue(cancelledDoc);
      Event.findOneAndUpdate.mockResolvedValue({ _id: eventId, availableSeats: 100 });

      const response = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('cancelled');
    });

    it('returns 403 when cancelling another user booking', async () => {
      Booking.findById.mockReturnValue(
        buildChainableResult({
          _id: bookingId,
          userId: otherUserId,
          eventId,
          tickets: 2,
          status: 'confirmed',
        })
      );

      const response = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(403);
    });

    it('returns 404 when booking does not exist', async () => {
      Booking.findById.mockReturnValue(buildChainableResult(null));

      const response = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(404);
    });

    it('returns 400 when cancelling an already cancelled booking', async () => {
      Booking.findById.mockReturnValue(
        buildChainableResult({
          _id: bookingId,
          userId,
          eventId,
          tickets: 2,
          status: 'cancelled',
        })
      );

      const response = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(400);
    });

    it('returns 400 when cancelling after the event has started', async () => {
      Booking.findById.mockReturnValue(
        buildChainableResult({
          _id: bookingId,
          userId,
          eventId,
          tickets: 2,
          status: 'confirmed',
        })
      );
      Event.findById.mockReturnValue(
        buildChainableResult({
          _id: eventId,
          dateTime: pastDate,
        })
      );

      const response = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(400);
    });
  });
});

jest.mock('../../src/models/Event', () => ({
  findOne: jest.fn(),
  create: jest.fn(),
  find: jest.fn(),
  findById: jest.fn(),
  findOneAndUpdate: jest.fn(),
  findByIdAndDelete: jest.fn(),
}));

const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../../src/app');
const Event = require('../../src/models/Event');
const { generateToken } = require('../../src/services/token.service');

describe('Event Management API (/api/events)', () => {
  const originalJwtSecret = process.env.JWT_SECRET;
  const eventId = new mongoose.Types.ObjectId().toString();
  const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  let adminToken;
  let userToken;

  const validEventPayload = {
    eventCode: 'CONF-2026',
    name: 'Dev Summit 2026',
    venue: 'Tech Hall',
    category: 'conference',
    dateTime: futureDate,
    ticketPrice: 120,
    totalSeats: 100,
  };

  beforeAll(() => {
    process.env.JWT_SECRET = 'test-jwt-secret-for-events';
    adminToken = generateToken({ id: 'admin-1', role: 'admin' });
    userToken = generateToken({ id: 'user-1', role: 'user' });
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

  describe('Authentication enforcement', () => {
    it('returns 401 when accessing event endpoints without a token', async () => {
      const responses = await Promise.all([
        request(app).get('/api/events'),
        request(app).get('/api/events/search'),
        request(app).post('/api/events').send(validEventPayload),
        request(app).put(`/api/events/${eventId}`).send({ name: 'Updated' }),
        request(app).delete(`/api/events/${eventId}`),
        request(app).post(`/api/events/${eventId}/add-seats`).send({ seats: 10 }),
      ]);

      responses.forEach((res) => {
        expect(res.status).toBe(401);
      });
    });
  });

  describe('POST /api/events', () => {
    it('allows admin to create an event and returns 201', async () => {
      Event.findOne.mockResolvedValue(null);
      Event.create.mockResolvedValue({
        _id: eventId,
        ...validEventPayload,
        availableSeats: 100,
      });

      const response = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validEventPayload);

      expect(response.status).toBe(201);
      expect(response.body.eventCode).toBe('CONF-2026');
      expect(response.body.availableSeats).toBe(100);
    });

    it('forbids non-admin users with 403', async () => {
      const response = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send(validEventPayload);

      expect(response.status).toBe(403);
      expect(Event.create).not.toHaveBeenCalled();
    });

    it('returns 409 when eventCode already exists', async () => {
      Event.findOne.mockResolvedValue({ _id: eventId, eventCode: 'CONF-2026' });

      const response = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validEventPayload);

      expect(response.status).toBe(409);
    });

    it('returns 400 for invalid ticketPrice or totalSeats', async () => {
      const response = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...validEventPayload, ticketPrice: -5 });

      expect(response.status).toBe(400);
    });
  });

  describe('GET /api/events', () => {
    it('returns 200 with upcoming events for authenticated users', async () => {
      const upcoming = [{ _id: eventId, ...validEventPayload, availableSeats: 100 }];
      Event.find.mockReturnValue({ sort: jest.fn().mockResolvedValue(upcoming) });

      const response = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(response.body).toEqual(upcoming);
    });
  });

  describe('GET /api/events/search', () => {
    it('returns 200 with filtered events for combined query parameters', async () => {
      const matched = [{ _id: eventId, ...validEventPayload, availableSeats: 100 }];
      const sortMock = jest.fn().mockResolvedValue(matched);
      Event.find.mockReturnValue({ sort: sortMock });

      const response = await request(app)
        .get('/api/events/search')
        .query({
          name: 'Dev',
          venue: 'Tech',
          category: 'conference',
          minPrice: '50',
          maxPrice: '200',
        })
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(response.body).toEqual(matched);
      expect(Event.find).toHaveBeenCalledWith(
        expect.objectContaining({
          name: { $regex: 'Dev', $options: 'i' },
          venue: { $regex: 'Tech', $options: 'i' },
          category: 'conference',
          ticketPrice: { $gte: 50, $lte: 200 },
        })
      );
    });
  });

  describe('PUT /api/events/:id', () => {
    it('allows admin to update an event and returns 200', async () => {
      const existing = {
        _id: eventId,
        ...validEventPayload,
        availableSeats: 80,
        save: jest.fn().mockResolvedValue({
          _id: eventId,
          ...validEventPayload,
          name: 'Updated Summit',
          availableSeats: 80,
        }),
      };
      Event.findById.mockResolvedValue(existing);
      Event.findOne.mockResolvedValue(null);

      const response = await request(app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Updated Summit' });

      expect(response.status).toBe(200);
      expect(response.body.name).toBe('Updated Summit');
    });

    it('forbids non-admin users from updating events with 403', async () => {
      const response = await request(app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Updated Summit' });

      expect(response.status).toBe(403);
    });

    it('returns 400 when lowering totalSeats below booked seats', async () => {
      const existing = {
        _id: eventId,
        ...validEventPayload,
        totalSeats: 100,
        availableSeats: 30, // 70 booked
        save: jest.fn(),
      };
      Event.findById.mockResolvedValue(existing);

      const response = await request(app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ totalSeats: 60 });

      expect(response.status).toBe(400);
    });

    it('returns 409 when updating to an existing eventCode', async () => {
      const existing = {
        _id: eventId,
        ...validEventPayload,
        availableSeats: 100,
        save: jest.fn(),
      };
      Event.findById.mockResolvedValue(existing);
      Event.findOne.mockResolvedValue({
        _id: new mongoose.Types.ObjectId().toString(),
        eventCode: 'TAKEN-CODE',
      });

      const response = await request(app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: 'TAKEN-CODE' });

      expect(response.status).toBe(409);
    });
  });

  describe('DELETE /api/events/:id', () => {
    it('allows admin to delete an event and returns 200', async () => {
      Event.findByIdAndDelete.mockResolvedValue({ _id: eventId });

      const response = await request(app)
        .delete(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
    });

    it('forbids non-admin users from deleting events with 403', async () => {
      const response = await request(app)
        .delete(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(403);
    });

    it('returns 404 when deleting a nonexistent event', async () => {
      Event.findByIdAndDelete.mockResolvedValue(null);

      const response = await request(app)
        .delete(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(404);
    });
  });

  describe('POST /api/events/:id/add-seats', () => {
    it('allows admin to add seats and returns 200', async () => {
      Event.findOneAndUpdate.mockResolvedValue({
        _id: eventId,
        totalSeats: 150,
        availableSeats: 150,
      });

      const response = await request(app)
        .post(`/api/events/${eventId}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 50 });

      expect(response.status).toBe(200);
      expect(response.body.totalSeats).toBe(150);
      expect(response.body.availableSeats).toBe(150);
    });

    it('forbids non-admin users from adding seats with 403', async () => {
      const response = await request(app)
        .post(`/api/events/${eventId}/add-seats`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ seats: 50 });

      expect(response.status).toBe(403);
    });

    it('returns 400 for zero, negative, or fractional seat counts', async () => {
      for (const seats of [0, -5, 2.5]) {
        const response = await request(app)
          .post(`/api/events/${eventId}/add-seats`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ seats });

        expect(response.status).toBe(400);
      }
    });
  });
});

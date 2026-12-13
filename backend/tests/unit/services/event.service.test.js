jest.mock('../../../src/models/Event', () => ({
  findOne: jest.fn(),
  create: jest.fn(),
  find: jest.fn(),
  findById: jest.fn(),
  findOneAndUpdate: jest.fn(),
  findByIdAndDelete: jest.fn(),
}));

const mongoose = require('mongoose');
const Event = require('../../../src/models/Event');
const {
  createEvent,
  getUpcomingEvents,
  searchEvents,
  updateEvent,
  deleteEvent,
  addSeats,
} = require('../../../src/services/event.service');

describe('Event Service', () => {
  const validObjectId = new mongoose.Types.ObjectId().toString();
  const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  const validEventInput = {
    eventCode: '  rock-2026  ',
    name: 'Rock Night Live',
    venue: 'City Arena',
    category: 'concert',
    dateTime: futureDate.toISOString(),
    ticketPrice: 99.5,
    totalSeats: 200,
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('createEvent', () => {
    it('creates an event with uppercase eventCode and availableSeats equal to totalSeats', async () => {
      Event.findOne.mockResolvedValue(null);
      const createdDoc = {
        _id: validObjectId,
        eventCode: 'ROCK-2026',
        name: 'Rock Night Live',
        venue: 'City Arena',
        category: 'concert',
        dateTime: futureDate,
        ticketPrice: 99.5,
        totalSeats: 200,
        availableSeats: 200,
      };
      Event.create.mockResolvedValue(createdDoc);

      const result = await createEvent(validEventInput);

      expect(Event.findOne).toHaveBeenCalledWith({ eventCode: 'ROCK-2026' });
      expect(Event.create).toHaveBeenCalledWith(
        expect.objectContaining({
          eventCode: 'ROCK-2026',
          totalSeats: 200,
          availableSeats: 200,
        })
      );
      expect(result).toEqual(createdDoc);
    });

    it('rejects missing required fields with statusCode 400', async () => {
      const requiredFields = [
        'eventCode',
        'name',
        'venue',
        'category',
        'dateTime',
        'ticketPrice',
        'totalSeats',
      ];

      for (const field of requiredFields) {
        const payload = { ...validEventInput };
        delete payload[field];

        await expect(createEvent(payload)).rejects.toMatchObject({ statusCode: 400 });
      }

      expect(Event.create).not.toHaveBeenCalled();
    });

    it('rejects invalid ticketPrice values with statusCode 400', async () => {
      for (const ticketPrice of [0, -20, NaN, Infinity]) {
        await expect(
          createEvent({ ...validEventInput, ticketPrice })
        ).rejects.toMatchObject({ statusCode: 400 });
      }
    });

    it('rejects invalid totalSeats values with statusCode 400', async () => {
      for (const totalSeats of [0, -10, 12.5]) {
        await expect(
          createEvent({ ...validEventInput, totalSeats })
        ).rejects.toMatchObject({ statusCode: 400 });
      }
    });

    it('rejects duplicate eventCode with statusCode 409', async () => {
      Event.findOne.mockResolvedValue({ _id: 'existing-id', eventCode: 'ROCK-2026' });

      await expect(createEvent(validEventInput)).rejects.toMatchObject({
        statusCode: 409,
      });
      expect(Event.create).not.toHaveBeenCalled();
    });

    it('maps MongoDB E11000 duplicate-key error on create to statusCode 409', async () => {
      Event.findOne.mockResolvedValue(null);
      const dupError = new Error('Duplicate key');
      dupError.code = 11000;
      Event.create.mockRejectedValue(dupError);

      await expect(createEvent(validEventInput)).rejects.toMatchObject({
        statusCode: 409,
      });
    });
  });

  describe('getUpcomingEvents', () => {
    it('queries future events sorted by dateTime ascending', async () => {
      const upcoming = [
        { _id: '1', name: 'First Event', dateTime: new Date(Date.now() + 100000) },
        { _id: '2', name: 'Second Event', dateTime: new Date(Date.now() + 200000) },
      ];
      const sortMock = jest.fn().mockResolvedValue(upcoming);
      Event.find.mockReturnValue({ sort: sortMock });

      const result = await getUpcomingEvents();

      expect(Event.find).toHaveBeenCalledWith({
        dateTime: { $gt: expect.any(Date) },
      });
      expect(sortMock).toHaveBeenCalledWith({ dateTime: 1 });
      expect(result).toEqual(upcoming);
    });
  });

  describe('searchEvents', () => {
    it('builds combined MongoDB filters for name, venue, category, date range, and price range', async () => {
      const sortMock = jest.fn().mockResolvedValue([]);
      Event.find.mockReturnValue({ sort: sortMock });

      await searchEvents({
        name: 'Rock',
        venue: 'Arena',
        category: 'CONCERT',
        startDate: '2026-05-01T00:00:00.000Z',
        endDate: '2026-06-01T00:00:00.000Z',
        minPrice: '50',
        maxPrice: '150',
      });

      expect(Event.find).toHaveBeenCalledWith({
        name: { $regex: 'Rock', $options: 'i' },
        venue: { $regex: 'Arena', $options: 'i' },
        category: 'concert',
        dateTime: {
          $gte: new Date('2026-05-01T00:00:00.000Z'),
          $lte: new Date('2026-06-01T00:00:00.000Z'),
        },
        ticketPrice: {
          $gte: 50,
          $lte: 150,
        },
      });
      expect(sortMock).toHaveBeenCalledWith({ dateTime: 1 });
    });

    it('rejects invalid price range when minPrice exceeds maxPrice', async () => {
      await expect(
        searchEvents({ minPrice: '200', maxPrice: '50' })
      ).rejects.toMatchObject({ statusCode: 400 });
    });

    it('rejects invalid date range when startDate is after endDate', async () => {
      await expect(
        searchEvents({
          startDate: '2026-08-01T00:00:00.000Z',
          endDate: '2026-07-01T00:00:00.000Z',
        })
      ).rejects.toMatchObject({ statusCode: 400 });
    });
  });

  describe('updateEvent', () => {
    it('updates event details and returns the updated event', async () => {
      const existingEvent = {
        _id: validObjectId,
        eventCode: 'ROCK-2026',
        name: 'Rock Night Live',
        venue: 'City Arena',
        category: 'concert',
        dateTime: futureDate,
        ticketPrice: 100,
        totalSeats: 200,
        availableSeats: 150,
        save: jest.fn(),
      };
      existingEvent.save.mockResolvedValue({
        ...existingEvent,
        name: 'Rock Night Deluxe',
        totalSeats: 250,
        availableSeats: 200,
      });
      Event.findById.mockResolvedValue(existingEvent);
      Event.findOne.mockResolvedValue(null);

      const result = await updateEvent(validObjectId, {
        name: 'Rock Night Deluxe',
        totalSeats: 250,
      });

      expect(existingEvent.name).toBe('Rock Night Deluxe');
      expect(existingEvent.totalSeats).toBe(250);
      expect(existingEvent.availableSeats).toBe(200);
      expect(existingEvent.save).toHaveBeenCalledTimes(1);
      expect(result.name).toBe('Rock Night Deluxe');
    });

    it('rejects invalid eventId with statusCode 400', async () => {
      await expect(updateEvent('invalid-id', { name: 'New' })).rejects.toMatchObject({
        statusCode: 400,
      });
    });

    it('returns 404 when event does not exist', async () => {
      Event.findById.mockResolvedValue(null);

      await expect(updateEvent(validObjectId, { name: 'New' })).rejects.toMatchObject({
        statusCode: 404,
      });
    });

    it('rejects lowering totalSeats below already-booked seats with statusCode 400', async () => {
      const existingEvent = {
        _id: validObjectId,
        eventCode: 'ROCK-2026',
        totalSeats: 100,
        availableSeats: 40, // 60 seats already booked
        save: jest.fn(),
      };
      Event.findById.mockResolvedValue(existingEvent);

      await expect(
        updateEvent(validObjectId, { totalSeats: 59 })
      ).rejects.toMatchObject({ statusCode: 400 });

      expect(existingEvent.save).not.toHaveBeenCalled();
    });

    it('rejects updating to a duplicate eventCode with statusCode 409', async () => {
      const existingEvent = {
        _id: validObjectId,
        eventCode: 'ROCK-2026',
        totalSeats: 100,
        availableSeats: 100,
        save: jest.fn(),
      };
      Event.findById.mockResolvedValue(existingEvent);
      Event.findOne.mockResolvedValue({
        _id: new mongoose.Types.ObjectId().toString(),
        eventCode: 'OTHER-2026',
      });

      await expect(
        updateEvent(validObjectId, { eventCode: 'OTHER-2026' })
      ).rejects.toMatchObject({ statusCode: 409 });
    });
  });

  describe('deleteEvent', () => {
    it('deletes an existing event', async () => {
      const deletedDoc = { _id: validObjectId, eventCode: 'ROCK-2026' };
      Event.findByIdAndDelete.mockResolvedValue(deletedDoc);

      const result = await deleteEvent(validObjectId);

      expect(Event.findByIdAndDelete).toHaveBeenCalledWith(validObjectId);
      expect(result).toEqual(deletedDoc);
    });

    it('rejects invalid eventId with statusCode 400', async () => {
      await expect(deleteEvent('bad-id')).rejects.toMatchObject({ statusCode: 400 });
    });

    it('returns 404 when deleting a nonexistent event', async () => {
      Event.findByIdAndDelete.mockResolvedValue(null);

      await expect(deleteEvent(validObjectId)).rejects.toMatchObject({
        statusCode: 404,
      });
    });
  });

  describe('addSeats', () => {
    it('increases both totalSeats and availableSeats by a positive integer', async () => {
      const updatedEvent = {
        _id: validObjectId,
        totalSeats: 250,
        availableSeats: 150,
      };
      Event.findOneAndUpdate.mockResolvedValue(updatedEvent);

      const result = await addSeats(validObjectId, 50);

      expect(Event.findOneAndUpdate).toHaveBeenCalledWith(
        { _id: validObjectId },
        { $inc: { totalSeats: 50, availableSeats: 50 } },
        { new: true }
      );
      expect(result).toEqual(updatedEvent);
    });

    it('rejects zero, negative, or fractional seat additions with statusCode 400', async () => {
      for (const seats of [0, -10, 5.5, NaN]) {
        await expect(addSeats(validObjectId, seats)).rejects.toMatchObject({
          statusCode: 400,
        });
      }
      expect(Event.findOneAndUpdate).not.toHaveBeenCalled();
    });

    it('returns 404 when adding seats to a nonexistent event', async () => {
      Event.findOneAndUpdate.mockResolvedValue(null);

      await expect(addSeats(validObjectId, 20)).rejects.toMatchObject({
        statusCode: 404,
      });
    });
  });
});

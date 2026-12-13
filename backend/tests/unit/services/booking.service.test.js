jest.mock('../../../src/models/Event', () => ({
  findOneAndUpdate: jest.fn(),
  findById: jest.fn(),
}));

jest.mock('../../../src/models/Booking', () => ({
  create: jest.fn(),
  find: jest.fn(),
  findById: jest.fn(),
  findOneAndUpdate: jest.fn(),
}));

const mongoose = require('mongoose');
const Event = require('../../../src/models/Event');
const Booking = require('../../../src/models/Booking');
const {
  bookTickets,
  getMyBookings,
  cancelBooking,
} = require('../../../src/services/booking.service');

describe('Booking Service', () => {
  const userId = new mongoose.Types.ObjectId().toString();
  const otherUserId = new mongoose.Types.ObjectId().toString();
  const eventId = new mongoose.Types.ObjectId().toString();
  const bookingId = new mongoose.Types.ObjectId().toString();
  const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000);

  let mockSession;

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

  describe('bookTickets', () => {
    it('books tickets atomically, snapshots price, calculates totalPrice, and returns booking', async () => {
      const updatedEvent = {
        _id: eventId,
        ticketPrice: 75,
        totalSeats: 100,
        availableSeats: 97,
        dateTime: futureDate,
      };
      const createdBooking = {
        _id: bookingId,
        userId,
        eventId,
        tickets: 3,
        ticketPrice: 75,
        totalPrice: 225,
        status: 'confirmed',
        bookedAt: new Date(),
      };

      Event.findOneAndUpdate.mockResolvedValue(updatedEvent);
      Booking.create.mockResolvedValue(createdBooking);

      const result = await bookTickets(userId, eventId, 3);

      expect(Event.findOneAndUpdate).toHaveBeenCalledWith(
        {
          _id: eventId,
          availableSeats: { $gte: 3 },
          dateTime: { $gt: expect.any(Date) },
        },
        { $inc: { availableSeats: -3 } },
        { new: true }
      );
      expect(Booking.create).toHaveBeenCalledWith({
        userId,
        eventId,
        tickets: 3,
        ticketPrice: 75,
        totalPrice: 225,
        status: 'confirmed',
      });
      expect(result).toEqual(createdBooking);
    });

    it('rejects invalid userId or eventId with statusCode 400', async () => {
      await expect(bookTickets('bad-user-id', eventId, 2)).rejects.toMatchObject({
        statusCode: 400,
      });
      await expect(bookTickets(userId, 'bad-event-id', 2)).rejects.toMatchObject({
        statusCode: 400,
      });
      expect(Event.findOneAndUpdate).not.toHaveBeenCalled();
    });

    it('rejects zero, negative, or fractional ticket quantities with statusCode 400', async () => {
      for (const tickets of [0, -2, 1.5, NaN, undefined]) {
        await expect(bookTickets(userId, eventId, tickets)).rejects.toMatchObject({
          statusCode: 400,
        });
      }
      expect(Event.findOneAndUpdate).not.toHaveBeenCalled();
    });

    it('returns 404 when the event does not exist', async () => {
      Event.findOneAndUpdate.mockResolvedValue(null);
      Event.findById.mockResolvedValue(null);

      await expect(bookTickets(userId, eventId, 2)).rejects.toMatchObject({
        statusCode: 404,
      });
      expect(Booking.create).not.toHaveBeenCalled();
    });

    it('rejects booking a past event with statusCode 400', async () => {
      Event.findOneAndUpdate.mockResolvedValue(null);
      Event.findById.mockResolvedValue({
        _id: eventId,
        dateTime: pastDate,
        availableSeats: 50,
      });

      await expect(bookTickets(userId, eventId, 2)).rejects.toMatchObject({
        statusCode: 400,
      });
      expect(Booking.create).not.toHaveBeenCalled();
    });

    it('rejects booking when availableSeats are insufficient without creating a booking', async () => {
      Event.findOneAndUpdate.mockResolvedValue(null);
      Event.findById.mockResolvedValue({
        _id: eventId,
        dateTime: futureDate,
        availableSeats: 1,
      });

      await expect(bookTickets(userId, eventId, 2)).rejects.toMatchObject({
        statusCode: 400,
      });
      expect(Booking.create).not.toHaveBeenCalled();
    });

    it('restores seats if Booking.create fails after seat decrement', async () => {
      Event.findOneAndUpdate
        .mockResolvedValueOnce({
          _id: eventId,
          ticketPrice: 50,
          availableSeats: 8,
        })
        .mockResolvedValueOnce({
          _id: eventId,
          ticketPrice: 50,
          availableSeats: 10,
        });
      Booking.create.mockRejectedValue(new Error('Database write failed'));

      await expect(bookTickets(userId, eventId, 2)).rejects.toThrow(
        'Database write failed'
      );

      expect(Event.findOneAndUpdate).toHaveBeenNthCalledWith(
        2,
        { _id: eventId },
        { $inc: { availableSeats: 2 } }
      );
    });
  });

  describe('getMyBookings', () => {
    it('returns bookings belonging only to the authenticated user sorted by bookedAt desc', async () => {
      const bookings = [{ _id: bookingId, userId, tickets: 2, status: 'confirmed' }];
      const sortMock = jest.fn().mockResolvedValue(bookings);
      const populateMock = jest.fn().mockReturnValue({ sort: sortMock });
      Booking.find.mockReturnValue({ populate: populateMock });

      const result = await getMyBookings(userId);

      expect(Booking.find).toHaveBeenCalledWith({ userId });
      expect(populateMock).toHaveBeenCalledWith('eventId');
      expect(sortMock).toHaveBeenCalledWith({ bookedAt: -1 });
      expect(result).toEqual(bookings);
    });

    it('rejects invalid userId with statusCode 400', async () => {
      await expect(getMyBookings('invalid-id')).rejects.toMatchObject({
        statusCode: 400,
      });
    });
  });

  describe('cancelBooking', () => {
    function buildChainableResult(value) {
      return {
        session: jest.fn().mockResolvedValue(value),
      };
    }

    it('cancels a confirmed booking in a transaction and restores event seats', async () => {
      const bookingDoc = {
        _id: bookingId,
        userId,
        eventId,
        tickets: 3,
        status: 'confirmed',
      };
      const eventDoc = {
        _id: eventId,
        dateTime: futureDate,
        totalSeats: 100,
        availableSeats: 97,
      };
      const cancelledDoc = {
        ...bookingDoc,
        status: 'cancelled',
        cancelledAt: new Date(),
      };

      Booking.findById.mockReturnValue(buildChainableResult(bookingDoc));
      Event.findById.mockReturnValue(buildChainableResult(eventDoc));
      Booking.findOneAndUpdate.mockResolvedValue(cancelledDoc);
      Event.findOneAndUpdate.mockResolvedValue({
        ...eventDoc,
        availableSeats: 100,
      });

      const result = await cancelBooking(userId, bookingId);

      expect(mongoose.startSession).toHaveBeenCalledTimes(1);
      expect(mockSession.withTransaction).toHaveBeenCalledTimes(1);
      expect(Booking.findOneAndUpdate).toHaveBeenCalledWith(
        { _id: bookingId, userId, status: 'confirmed' },
        { $set: { status: 'cancelled', cancelledAt: expect.any(Date) } },
        { new: true, session: mockSession }
      );
      expect(Event.findOneAndUpdate).toHaveBeenCalledWith(
        {
          _id: eventId,
          $expr: {
            $lte: [{ $add: ['$availableSeats', 3] }, '$totalSeats'],
          },
        },
        { $inc: { availableSeats: 3 } },
        { new: true, session: mockSession }
      );
      expect(mockSession.endSession).toHaveBeenCalledTimes(1);
      expect(result).toEqual(cancelledDoc);
    });

    it('rejects invalid bookingId or userId with statusCode 400', async () => {
      await expect(cancelBooking(userId, 'bad-booking-id')).rejects.toMatchObject({
        statusCode: 400,
      });
      await expect(cancelBooking('bad-user-id', bookingId)).rejects.toMatchObject({
        statusCode: 400,
      });
    });

    it('returns 404 when booking does not exist', async () => {
      Booking.findById.mockReturnValue(buildChainableResult(null));

      await expect(cancelBooking(userId, bookingId)).rejects.toMatchObject({
        statusCode: 404,
      });
      expect(mockSession.endSession).toHaveBeenCalledTimes(1);
    });

    it('returns 403 when another user attempts to cancel the booking', async () => {
      Booking.findById.mockReturnValue(
        buildChainableResult({
          _id: bookingId,
          userId: otherUserId,
          eventId,
          tickets: 2,
          status: 'confirmed',
        })
      );

      await expect(cancelBooking(userId, bookingId)).rejects.toMatchObject({
        statusCode: 403,
      });
      expect(Event.findOneAndUpdate).not.toHaveBeenCalled();
    });

    it('rejects cancelling an already cancelled booking with statusCode 400', async () => {
      Booking.findById.mockReturnValue(
        buildChainableResult({
          _id: bookingId,
          userId,
          eventId,
          tickets: 2,
          status: 'cancelled',
        })
      );

      await expect(cancelBooking(userId, bookingId)).rejects.toMatchObject({
        statusCode: 400,
      });
      expect(Event.findOneAndUpdate).not.toHaveBeenCalled();
    });

    it('rejects cancelling after the event has already started', async () => {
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

      await expect(cancelBooking(userId, bookingId)).rejects.toMatchObject({
        statusCode: 400,
      });
      expect(Booking.findOneAndUpdate).not.toHaveBeenCalled();
      expect(Event.findOneAndUpdate).not.toHaveBeenCalled();
    });

    it('prevents duplicate seat restoration if concurrent conditional update fails', async () => {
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
      Booking.findOneAndUpdate.mockResolvedValue(null);

      await expect(cancelBooking(userId, bookingId)).rejects.toMatchObject({
        statusCode: 400,
      });
      expect(Event.findOneAndUpdate).not.toHaveBeenCalled();
    });
  });
});

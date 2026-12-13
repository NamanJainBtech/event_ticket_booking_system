const mongoose = require('mongoose');
const Booking = require('../../../src/models/Booking');

async function getValidationError(doc) {
  try {
    await doc.validate();
    return null;
  } catch (error) {
    return error;
  }
}

describe('Booking Model Schema Validation', () => {
  const validBookingData = {
    userId: new mongoose.Types.ObjectId(),
    eventId: new mongoose.Types.ObjectId(),
    tickets: 2,
    ticketPrice: 50,
    totalPrice: 100,
  };

  describe('Valid data and defaults', () => {
    it('validates a valid booking and applies default status, bookedAt, and cancelledAt', async () => {
      const booking = new Booking(validBookingData);
      const error = await getValidationError(booking);

      expect(error).toBeNull();
      expect(booking.status).toBe('confirmed');
      expect(booking.bookedAt).toBeInstanceOf(Date);
      expect(booking.cancelledAt).toBeNull();
    });

    it('accepts "confirmed" and "cancelled" as valid statuses', async () => {
      const confirmedBooking = new Booking({
        ...validBookingData,
        status: 'confirmed',
      });
      const cancelledBooking = new Booking({
        ...validBookingData,
        status: 'cancelled',
        cancelledAt: new Date(),
      });

      expect(await getValidationError(confirmedBooking)).toBeNull();
      expect(await getValidationError(cancelledBooking)).toBeNull();
    });
  });

  describe('Required fields', () => {
    const requiredFields = [
      'userId',
      'eventId',
      'tickets',
      'ticketPrice',
      'totalPrice',
    ];

    it.each(requiredFields)('requires %s', async (field) => {
      const data = { ...validBookingData };
      delete data[field];

      const booking = new Booking(data);
      const error = await getValidationError(booking);

      expect(error).not.toBeNull();
      expect(error.errors[field]).toBeDefined();
    });

    it('requires bookedAt when explicitly set to null', async () => {
      const booking = new Booking({ ...validBookingData, bookedAt: null });
      const error = await getValidationError(booking);

      expect(error).not.toBeNull();
      expect(error.errors.bookedAt).toBeDefined();
    });
  });

  describe('Invalid values and boundaries', () => {
    it('rejects invalid ObjectId values for userId and eventId', async () => {
      const badUserBooking = new Booking({
        ...validBookingData,
        userId: 'not-an-object-id',
      });
      const badEventBooking = new Booking({
        ...validBookingData,
        eventId: 'invalid-id',
      });

      const userError = await getValidationError(badUserBooking);
      const eventError = await getValidationError(badEventBooking);

      expect(userError).not.toBeNull();
      expect(userError.errors.userId).toBeDefined();
      expect(eventError).not.toBeNull();
      expect(eventError.errors.eventId).toBeDefined();
    });

    it('rejects ticket quantities that are zero, negative, fractional, or non-finite', async () => {
      const invalidTickets = [0, -1, 1.5, Infinity, -Infinity, NaN];

      for (const tickets of invalidTickets) {
        const booking = new Booking({ ...validBookingData, tickets });
        const error = await getValidationError(booking);

        expect(error).not.toBeNull();
        expect(error.errors.tickets).toBeDefined();
      }
    });

    it('rejects invalid ticketPrice values', async () => {
      const invalidPrices = [0, -25, Infinity, -Infinity, NaN];

      for (const ticketPrice of invalidPrices) {
        const booking = new Booking({ ...validBookingData, ticketPrice });
        const error = await getValidationError(booking);

        expect(error).not.toBeNull();
        expect(error.errors.ticketPrice).toBeDefined();
      }
    });

    it('rejects invalid totalPrice values', async () => {
      const invalidTotals = [0, -100, Infinity, -Infinity, NaN];

      for (const totalPrice of invalidTotals) {
        const booking = new Booking({ ...validBookingData, totalPrice });
        const error = await getValidationError(booking);

        expect(error).not.toBeNull();
        expect(error.errors.totalPrice).toBeDefined();
      }
    });

    it('rejects invalid status values', async () => {
      const booking = new Booking({ ...validBookingData, status: 'pending' });
      const error = await getValidationError(booking);

      expect(error).not.toBeNull();
      expect(error.errors.status).toBeDefined();
    });

    it('rejects invalid date values for bookedAt and cancelledAt', async () => {
      const badBookedAt = new Booking({
        ...validBookingData,
        bookedAt: 'invalid-date',
      });
      const badCancelledAt = new Booking({
        ...validBookingData,
        cancelledAt: 'invalid-date',
      });

      const bookedAtError = await getValidationError(badBookedAt);
      const cancelledAtError = await getValidationError(badCancelledAt);

      expect(bookedAtError).not.toBeNull();
      expect(bookedAtError.errors.bookedAt).toBeDefined();
      expect(cancelledAtError).not.toBeNull();
      expect(cancelledAtError.errors.cancelledAt).toBeDefined();
    });
  });

  describe('Schema options and references', () => {
    it('configures userId as an ObjectId reference to User', () => {
      const userIdPath = Booking.schema.path('userId');

      expect(userIdPath.instance).toBe('ObjectId');
      expect(userIdPath.options.ref).toBe('User');
    });

    it('configures eventId as an ObjectId reference to Event', () => {
      const eventIdPath = Booking.schema.path('eventId');

      expect(eventIdPath.instance).toBe('ObjectId');
      expect(eventIdPath.options.ref).toBe('Event');
    });

    it('enables Mongoose timestamps', () => {
      expect(Booking.schema.options.timestamps).toBe(true);
    });
  });
});

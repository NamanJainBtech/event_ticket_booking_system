const mongoose = require('mongoose');
const Event = require('../models/Event');
const Booking = require('../models/Booking');

function createHttpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function validateObjectId(id, label) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw createHttpError(400, `Invalid ${label}`);
  }
}

function roundCurrency(amount) {
  return Math.round(amount * 100) / 100;
}

async function resolveBookingFailureReason(eventId, now) {
  const event = await Event.findById(eventId);
  if (!event) {
    return createHttpError(404, 'Event not found');
  }
  if (event.dateTime <= now) {
    return createHttpError(400, 'Cannot book tickets for a past event');
  }
  return createHttpError(400, 'Insufficient available seats');
}

function validateCancelEligibility(booking, userId) {
  if (!booking) {
    throw createHttpError(404, 'Booking not found');
  }
  if (String(booking.userId) !== String(userId)) {
    throw createHttpError(403, 'You are not authorized to cancel this booking');
  }
  if (booking.status === 'cancelled') {
    throw createHttpError(400, 'Booking is already cancelled');
  }
}

async function bookTickets(userId, eventId, tickets) {
  validateObjectId(userId, 'user ID');
  validateObjectId(eventId, 'event ID');

  if (!Number.isInteger(tickets) || tickets < 1) {
    throw createHttpError(400, 'Ticket quantity must be a positive integer');
  }

  const now = new Date();
  const updatedEvent = await Event.findOneAndUpdate(
    {
      _id: eventId,
      availableSeats: { $gte: tickets },
      dateTime: { $gt: now },
    },
    { $inc: { availableSeats: -tickets } },
    { new: true }
  );

  if (!updatedEvent) {
    throw await resolveBookingFailureReason(eventId, now);
  }

  const ticketPrice = updatedEvent.ticketPrice;
  const totalPrice = roundCurrency(ticketPrice * tickets);

  try {
    return await Booking.create({
      userId,
      eventId,
      tickets,
      ticketPrice,
      totalPrice,
      status: 'confirmed',
    });
  } catch (error) {
    await Event.findOneAndUpdate(
      { _id: eventId },
      { $inc: { availableSeats: tickets } }
    );
    throw error;
  }
}

async function getMyBookings(userId) {
  validateObjectId(userId, 'user ID');

  return Booking.find({ userId })
    .populate('eventId')
    .sort({ bookedAt: -1 });
}

async function cancelBooking(userId, bookingId) {
  validateObjectId(userId, 'user ID');
  validateObjectId(bookingId, 'booking ID');

  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      const booking = await Booking.findById(bookingId).session(session);
      validateCancelEligibility(booking, userId);

      const event = await Event.findById(booking.eventId).session(session);
      if (!event) {
        throw createHttpError(404, 'Associated event not found');
      }
      if (event.dateTime <= new Date()) {
        throw createHttpError(400, 'Cannot cancel booking after the event has started');
      }

      const cancelledBooking = await Booking.findOneAndUpdate(
        { _id: bookingId, userId, status: 'confirmed' },
        { $set: { status: 'cancelled', cancelledAt: new Date() } },
        { new: true, session }
      );

      if (!cancelledBooking) {
        throw createHttpError(400, 'Booking is already cancelled');
      }

      await Event.findOneAndUpdate(
        {
          _id: booking.eventId,
          $expr: {
            $lte: [{ $add: ['$availableSeats', booking.tickets] }, '$totalSeats'],
          },
        },
        { $inc: { availableSeats: booking.tickets } },
        { new: true, session }
      );

      result = cancelledBooking;
    });

    return result;
  } finally {
    await session.endSession();
  }
}

module.exports = {
  bookTickets,
  getMyBookings,
  cancelBooking,
};

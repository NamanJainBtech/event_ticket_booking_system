const mongoose = require('mongoose');

const BOOKING_STATUSES = Object.freeze(['confirmed', 'cancelled']);

function isPositiveFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function createPositivePriceField(label) {
  return {
    type: Number,
    required: [true, `${label} is required`],
    validate: {
      validator: isPositiveFiniteNumber,
      message: `${label} must be a finite number greater than 0`,
    },
  };
}

const bookingSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
    },
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: [true, 'Event ID is required'],
    },
    tickets: {
      type: Number,
      required: [true, 'Ticket count is required'],
      min: [1, 'Ticket count must be at least 1'],
      validate: {
        validator: Number.isInteger,
        message: 'Ticket count must be a whole number',
      },
    },
    ticketPrice: createPositivePriceField('Ticket price'),
    totalPrice: createPositivePriceField('Total price'),
    status: {
      type: String,
      trim: true,
      lowercase: true,
      enum: {
        values: BOOKING_STATUSES,
        message: 'Status must be either confirmed or cancelled',
      },
      default: 'confirmed',
      required: true,
    },
    bookedAt: {
      type: Date,
      default: Date.now,
      required: [true, 'Booked at date is required'],
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

bookingSchema.index({ userId: 1, bookedAt: -1 });
bookingSchema.index({ eventId: 1, status: 1 });

const Booking = mongoose.models.Booking || mongoose.model('Booking', bookingSchema);

module.exports = Booking;
module.exports.BOOKING_STATUSES = BOOKING_STATUSES;

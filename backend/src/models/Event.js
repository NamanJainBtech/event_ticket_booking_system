const mongoose = require('mongoose');

const EVENT_CATEGORIES = Object.freeze([
  'concert',
  'conference',
  'sports',
  'theatre',
  'other',
]);

function isPositiveFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function isWithinTotalSeats(value) {
  // Skip cross-field comparison when totalSeats itself is missing or invalid.
  if (!Number.isInteger(this.totalSeats) || this.totalSeats < 1) {
    return true;
  }
  return value <= this.totalSeats;
}

const eventSchema = new mongoose.Schema(
  {
    eventCode: {
      type: String,
      required: [true, 'Event code is required'],
      unique: true,
      uppercase: true,
      trim: true,
      minlength: [3, 'Event code must be at least 3 characters'],
      maxlength: [30, 'Event code must not exceed 30 characters'],
    },
    name: {
      type: String,
      required: [true, 'Event name is required'],
      trim: true,
      minlength: [2, 'Event name must be at least 2 characters'],
      maxlength: [150, 'Event name must not exceed 150 characters'],
    },
    venue: {
      type: String,
      required: [true, 'Venue is required'],
      trim: true,
      maxlength: [150, 'Venue must not exceed 150 characters'],
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
      lowercase: true,
      enum: {
        values: EVENT_CATEGORIES,
        message: 'Category must be one of concert, conference, sports, theatre, or other',
      },
    },
    dateTime: {
      type: Date,
      required: [true, 'Event date and time are required'],
    },
    ticketPrice: {
      type: Number,
      required: [true, 'Ticket price is required'],
      validate: {
        validator: isPositiveFiniteNumber,
        message: 'Ticket price must be a finite number greater than 0',
      },
    },
    totalSeats: {
      type: Number,
      required: [true, 'Total seats is required'],
      min: [1, 'Total seats must be at least 1'],
      validate: {
        validator: Number.isInteger,
        message: 'Total seats must be a whole number',
      },
    },
    availableSeats: {
      type: Number,
      required: [true, 'Available seats is required'],
      min: [0, 'Available seats cannot be negative'],
      validate: [
        {
          validator: Number.isInteger,
          message: 'Available seats must be a whole number',
        },
        {
          validator: isWithinTotalSeats,
          message: 'Available seats cannot exceed total seats',
        },
      ],
    },
  },
  {
    timestamps: true,
  }
);

eventSchema.index({ dateTime: 1 });
eventSchema.index({ category: 1, dateTime: 1, ticketPrice: 1 });

const Event = mongoose.models.Event || mongoose.model('Event', eventSchema);

module.exports = Event;
module.exports.EVENT_CATEGORIES = EVENT_CATEGORIES;

const mongoose = require('mongoose');
const Event = require('../models/Event');

const EVENT_CATEGORIES = Event.EVENT_CATEGORIES || [
  'concert',
  'conference',
  'sports',
  'theatre',
  'other',
];
const DUPLICATE_EVENT_CODE_MESSAGE = 'Event code already exists';

function createHttpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function validateObjectId(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw createHttpError(400, 'Invalid event ID');
  }
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parseEventCode(value) {
  if (typeof value !== 'string') {
    throw createHttpError(400, 'Event code is required');
  }
  const normalized = value.trim().toUpperCase();
  if (normalized.length < 3 || normalized.length > 30) {
    throw createHttpError(400, 'Event code must be between 3 and 30 characters');
  }
  return normalized;
}

function parseStringField(value, fieldName, minLen, maxLen) {
  if (typeof value !== 'string') {
    throw createHttpError(400, `${fieldName} is required`);
  }
  const trimmed = value.trim();
  if (trimmed.length < minLen || trimmed.length > maxLen) {
    throw createHttpError(
      400,
      `${fieldName} must be between ${minLen} and ${maxLen} characters`
    );
  }
  return trimmed;
}

function parseCategory(value) {
  if (typeof value !== 'string') {
    throw createHttpError(400, 'Category is required');
  }
  const normalized = value.trim().toLowerCase();
  if (!EVENT_CATEGORIES.includes(normalized)) {
    throw createHttpError(
      400,
      `Category must be one of: ${EVENT_CATEGORIES.join(', ')}`
    );
  }
  return normalized;
}

function parseDateTime(value, fieldName = 'dateTime') {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw createHttpError(400, `Invalid ${fieldName}`);
  }
  return date;
}

function parseTicketPrice(value) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw createHttpError(400, 'Ticket price must be a finite number greater than 0');
  }
  return value;
}

function parsePositiveInteger(value, fieldName) {
  if (!Number.isInteger(value) || value < 1) {
    throw createHttpError(400, `${fieldName} must be a positive integer`);
  }
  return value;
}

async function saveWithDuplicateCheck(operation) {
  try {
    return await operation();
  } catch (error) {
    if (error && error.code === 11000) {
      throw createHttpError(409, DUPLICATE_EVENT_CODE_MESSAGE);
    }
    throw error;
  }
}

function buildDateRangeFilter(startDate, endDate) {
  if (!startDate && !endDate) {
    return null;
  }
  const range = {};
  if (startDate) {
    range.$gte = parseDateTime(startDate, 'startDate');
  }
  if (endDate) {
    range.$lte = parseDateTime(endDate, 'endDate');
  }
  if (range.$gte && range.$lte && range.$gte > range.$lte) {
    throw createHttpError(400, 'startDate cannot be after endDate');
  }
  return range;
}

function buildPriceRangeFilter(minPriceRaw, maxPriceRaw) {
  const hasMin = minPriceRaw !== undefined && minPriceRaw !== '';
  const hasMax = maxPriceRaw !== undefined && maxPriceRaw !== '';
  if (!hasMin && !hasMax) {
    return null;
  }

  const range = {};
  if (hasMin) {
    const minPrice = Number(minPriceRaw);
    if (!Number.isFinite(minPrice) || minPrice < 0) {
      throw createHttpError(400, 'minPrice must be a valid non-negative number');
    }
    range.$gte = minPrice;
  }
  if (hasMax) {
    const maxPrice = Number(maxPriceRaw);
    if (!Number.isFinite(maxPrice) || maxPrice < 0) {
      throw createHttpError(400, 'maxPrice must be a valid non-negative number');
    }
    range.$lte = maxPrice;
  }
  if (range.$gte !== undefined && range.$lte !== undefined && range.$gte > range.$lte) {
    throw createHttpError(400, 'minPrice cannot exceed maxPrice');
  }
  return range;
}

async function createEvent(data = {}) {
  const eventCode = parseEventCode(data.eventCode);
  const name = parseStringField(data.name, 'Event name', 2, 150);
  const venue = parseStringField(data.venue, 'Venue', 1, 150);
  const category = parseCategory(data.category);
  if (data.dateTime === undefined || data.dateTime === null || data.dateTime === '') {
    throw createHttpError(400, 'Event date and time are required');
  }
  const dateTime = parseDateTime(data.dateTime);
  const ticketPrice = parseTicketPrice(data.ticketPrice);
  const totalSeats = parsePositiveInteger(data.totalSeats, 'totalSeats');

  const existing = await Event.findOne({ eventCode });
  if (existing) {
    throw createHttpError(409, DUPLICATE_EVENT_CODE_MESSAGE);
  }

  return saveWithDuplicateCheck(() =>
    Event.create({
      eventCode,
      name,
      venue,
      category,
      dateTime,
      ticketPrice,
      totalSeats,
      availableSeats: totalSeats,
    })
  );
}

async function getUpcomingEvents() {
  return Event.find({ dateTime: { $gt: new Date() } }).sort({ dateTime: 1 });
}

async function searchEvents(filters = {}) {
  const query = {};

  if (typeof filters.name === 'string' && filters.name.trim()) {
    query.name = { $regex: escapeRegex(filters.name.trim()), $options: 'i' };
  }

  if (typeof filters.venue === 'string' && filters.venue.trim()) {
    query.venue = { $regex: escapeRegex(filters.venue.trim()), $options: 'i' };
  }

  if (typeof filters.category === 'string' && filters.category.trim()) {
    query.category = parseCategory(filters.category);
  }

  const dateRange = buildDateRangeFilter(filters.startDate, filters.endDate);
  if (dateRange) {
    query.dateTime = dateRange;
  }

  const priceRange = buildPriceRangeFilter(filters.minPrice, filters.maxPrice);
  if (priceRange) {
    query.ticketPrice = priceRange;
  }

  return Event.find(query).sort({ dateTime: 1 });
}

async function updateEvent(eventId, data = {}) {
  validateObjectId(eventId);

  const event = await Event.findById(eventId);
  if (!event) {
    throw createHttpError(404, 'Event not found');
  }

  if (data.eventCode !== undefined) {
    const normalizedCode = parseEventCode(data.eventCode);
    if (normalizedCode !== event.eventCode) {
      const duplicate = await Event.findOne({
        eventCode: normalizedCode,
        _id: { $ne: eventId },
      });
      if (duplicate) {
        throw createHttpError(409, DUPLICATE_EVENT_CODE_MESSAGE);
      }
    }
    event.eventCode = normalizedCode;
  }

  if (data.name !== undefined) {
    event.name = parseStringField(data.name, 'Event name', 2, 150);
  }

  if (data.venue !== undefined) {
    event.venue = parseStringField(data.venue, 'Venue', 1, 150);
  }

  if (data.category !== undefined) {
    event.category = parseCategory(data.category);
  }

  if (data.dateTime !== undefined) {
    event.dateTime = parseDateTime(data.dateTime);
  }

  if (data.ticketPrice !== undefined) {
    event.ticketPrice = parseTicketPrice(data.ticketPrice);
  }

  if (data.totalSeats !== undefined) {
    const newTotalSeats = parsePositiveInteger(data.totalSeats, 'totalSeats');
    const bookedSeats = event.totalSeats - event.availableSeats;
    if (newTotalSeats < bookedSeats) {
      throw createHttpError(
        400,
        'totalSeats cannot be lower than the number of already-booked seats'
      );
    }
    event.totalSeats = newTotalSeats;
    event.availableSeats = newTotalSeats - bookedSeats;
  }

  return saveWithDuplicateCheck(() => event.save());
}

async function deleteEvent(eventId) {
  validateObjectId(eventId);

  const deleted = await Event.findByIdAndDelete(eventId);
  if (!deleted) {
    throw createHttpError(404, 'Event not found');
  }

  return deleted;
}

async function addSeats(eventId, seats) {
  validateObjectId(eventId);
  const validSeats = parsePositiveInteger(seats, 'seats');

  const updated = await Event.findOneAndUpdate(
    { _id: eventId },
    { $inc: { totalSeats: validSeats, availableSeats: validSeats } },
    { new: true }
  );

  if (!updated) {
    throw createHttpError(404, 'Event not found');
  }

  return updated;
}

module.exports = {
  createEvent,
  getUpcomingEvents,
  searchEvents,
  updateEvent,
  deleteEvent,
  addSeats,
};

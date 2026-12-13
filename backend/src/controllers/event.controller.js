const eventService = require('../services/event.service');

async function create(req, res, next) {
  try {
    const event = await eventService.createEvent(req.body);
    res.status(201).json(event);
  } catch (error) {
    next(error);
  }
}

async function listUpcoming(req, res, next) {
  try {
    const events = await eventService.getUpcomingEvents();
    res.status(200).json(events);
  } catch (error) {
    next(error);
  }
}

async function search(req, res, next) {
  try {
    const events = await eventService.searchEvents(req.query);
    res.status(200).json(events);
  } catch (error) {
    next(error);
  }
}

async function update(req, res, next) {
  try {
    const event = await eventService.updateEvent(req.params.id, req.body);
    res.status(200).json(event);
  } catch (error) {
    next(error);
  }
}

async function remove(req, res, next) {
  try {
    const deleted = await eventService.deleteEvent(req.params.id);
    res.status(200).json({ message: 'Event deleted successfully', event: deleted });
  } catch (error) {
    next(error);
  }
}

async function addSeats(req, res, next) {
  try {
    const { seats } = req.body || {};
    const event = await eventService.addSeats(req.params.id, seats);
    res.status(200).json(event);
  } catch (error) {
    next(error);
  }
}

module.exports = {
  create,
  listUpcoming,
  search,
  update,
  remove,
  addSeats,
};

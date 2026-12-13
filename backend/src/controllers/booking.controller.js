const bookingService = require('../services/booking.service');

async function book(req, res, next) {
  try {
    const { tickets } = req.body || {};
    const booking = await bookingService.bookTickets(
      req.user.id,
      req.params.id,
      tickets
    );
    res.status(201).json(booking);
  } catch (error) {
    next(error);
  }
}

async function getMyBookings(req, res, next) {
  try {
    const bookings = await bookingService.getMyBookings(req.user.id);
    res.status(200).json(bookings);
  } catch (error) {
    next(error);
  }
}

async function cancel(req, res, next) {
  try {
    const booking = await bookingService.cancelBooking(
      req.user.id,
      req.params.id
    );
    res.status(200).json(booking);
  } catch (error) {
    next(error);
  }
}

module.exports = {
  book,
  getMyBookings,
  cancel,
};

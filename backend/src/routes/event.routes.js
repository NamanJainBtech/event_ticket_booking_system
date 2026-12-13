const express = require('express');
const {
  authenticateToken,
  authorizeRoles,
} = require('../middleware/auth.middleware');
const eventController = require('../controllers/event.controller');
const bookingController = require('../controllers/booking.controller');

const router = express.Router();

router.use(authenticateToken);

router.get('/', eventController.listUpcoming);
router.get('/search', eventController.search);
router.post('/:id/book', bookingController.book);

router.post('/', authorizeRoles('admin'), eventController.create);
router.put('/:id', authorizeRoles('admin'), eventController.update);
router.delete('/:id', authorizeRoles('admin'), eventController.remove);
router.post('/:id/add-seats', authorizeRoles('admin'), eventController.addSeats);

module.exports = router;

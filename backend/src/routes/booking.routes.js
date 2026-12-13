const express = require('express');
const { authenticateToken } = require('../middleware/auth.middleware');
const bookingController = require('../controllers/booking.controller');

const router = express.Router();

router.use(authenticateToken);

router.get('/me', bookingController.getMyBookings);
router.post('/:id/cancel', bookingController.cancel);

module.exports = router;

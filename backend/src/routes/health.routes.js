const express = require('express');

const router = express.Router();

router.get('/', (req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'event-ticket-booking-api',
  });
});

module.exports = router;

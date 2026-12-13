const express = require('express');
const bookingController = require('../controllers/bookingController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

// Budget estimation / itemized bill preview (FR7)
router.post('/estimate', bookingController.estimateBill);

// Authenticated customer & admin booking routes
router.get('/my', protect, bookingController.getMyBookings);
router.post('/', protect, bookingController.createBooking);

router.get('/', protect, authorize('admin'), bookingController.getAllBookings);
router.get('/:id', protect, bookingController.getBookingById);
router.patch('/:id/confirm', protect, authorize('admin'), bookingController.confirmBooking);
router.patch('/:id/complete', protect, authorize('admin'), bookingController.completeBooking);
router.patch('/:id/cancel', protect, bookingController.cancelBooking);

module.exports = router;

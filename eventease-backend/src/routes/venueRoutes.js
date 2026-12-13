const express = require('express');
const venueController = require('../controllers/venueController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

// Smart recommendation endpoints must precede /:id
router.get('/recommend', venueController.recommendVenues);
router.post('/recommend', venueController.recommendVenues);

router.get('/', venueController.getVenues);
router.get('/:id/availability', venueController.checkAvailability);
router.get('/:id', venueController.getVenueById);

router.post('/', protect, authorize('admin'), venueController.createVenue);
router.put('/:id', protect, authorize('admin'), venueController.updateVenue);
router.delete('/:id', protect, authorize('admin'), venueController.deleteVenue);

module.exports = router;

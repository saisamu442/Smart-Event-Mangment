const express = require('express');
const analyticsController = require('../controllers/analyticsController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(protect, authorize('admin'));

router.get('/overview', analyticsController.getOverviewAnalytics);
router.get('/monthly', analyticsController.getMonthlyAnalytics);
router.get('/venues', analyticsController.getVenueRevenueAnalytics);
router.get('/events', analyticsController.getEventCategoryAnalytics);
router.get('/db-info', analyticsController.getDatabaseDiagnostics);

module.exports = router;

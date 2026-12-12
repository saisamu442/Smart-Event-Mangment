const express = require('express');
const paymentController = require('../controllers/paymentController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.get('/my', paymentController.getMyPayments);
router.post('/', paymentController.createPayment);

router.get('/', authorize('admin'), paymentController.getAllPayments);
router.get('/:id', paymentController.getPaymentById);
router.patch('/:id/refund', authorize('admin'), paymentController.refundPayment);

module.exports = router;

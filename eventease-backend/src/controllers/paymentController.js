const mongoose = require('mongoose');
const Payment = require('../models/Payment');
const Booking = require('../models/Booking');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { runInTransaction } = require('../utils/transaction');
const { roundMoney } = require('../utils/billing');

exports.createPayment = asyncHandler(async (req, res) => {
  const { bookingId, booking: bookingAlt, amount, paymentMethod, notes = '' } = req.body;
  const targetBookingId = bookingId || bookingAlt;

  if (!targetBookingId || !mongoose.Types.ObjectId.isValid(targetBookingId)) {
    throw new ApiError(400, 'A valid bookingId is required.');
  }
  if (!paymentMethod) {
    throw new ApiError(400, 'paymentMethod is required.');
  }

  const { result, usedTransaction } = await runInTransaction(async (session) => {
    const bookingQuery = Booking.findById(targetBookingId);
    if (session) bookingQuery.session(session);
    const booking = await bookingQuery;

    if (!booking) {
      throw new ApiError(404, 'Booking not found.');
    }

    const isOwner = String(booking.customer) === String(req.user._id);
    if (!isOwner && req.user.role !== 'admin') {
      throw new ApiError(403, 'You do not have permission to pay for this booking.');
    }

    if (booking.bookingStatus === 'cancelled') {
      throw new ApiError(400, 'Cannot process payment for a cancelled booking.');
    }
    if (booking.paymentStatus === 'paid') {
      throw new ApiError(400, 'This booking is already fully paid.');
    }

    const existingPaymentsQuery = Payment.find({
      booking: booking._id,
      paymentStatus: 'completed',
    });
    if (session) existingPaymentsQuery.session(session);
    const existingPayments = await existingPaymentsQuery;

    const alreadyPaid = roundMoney(
      existingPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0)
    );
    const remainingBalance = roundMoney(booking.billing.totalAmount - alreadyPaid);

    if (remainingBalance <= 0) {
      throw new ApiError(400, 'No remaining balance left on this booking.');
    }

    const payAmount = amount !== undefined ? roundMoney(Number(amount)) : remainingBalance;
    if (Number.isNaN(payAmount) || payAmount <= 0) {
      throw new ApiError(400, 'Payment amount must be greater than 0.');
    }
    if (payAmount > remainingBalance + 0.01) {
      throw new ApiError(
        400,
        `Payment amount (${payAmount}) exceeds remaining booking balance (${remainingBalance}).`
      );
    }

    const [payment] = await Payment.create(
      [
        {
          booking: booking._id,
          customer: booking.customer,
          amount: payAmount,
          currency: booking.billing.currency || 'INR',
          paymentMethod,
          paymentStatus: 'completed',
          paidAt: new Date(),
          notes,
          metadata: {
            bookingReference: booking.bookingReference,
            processedByRole: req.user.role,
          },
        },
      ],
      session ? { session } : {}
    );

    const newTotalPaid = roundMoney(alreadyPaid + payAmount);
    if (newTotalPaid >= booking.billing.totalAmount - 0.01) {
      booking.paymentStatus = 'paid';
      if (booking.bookingStatus === 'pending') {
        booking.bookingStatus = 'confirmed';
        booking.confirmedAt = new Date();
      }
    } else {
      booking.paymentStatus = 'partial';
    }

    await booking.save(session ? { session } : {});

    return { payment, booking, remainingBalance: roundMoney(booking.billing.totalAmount - newTotalPaid) };
  });

  res.status(201).json(
    new ApiResponse(201, 'Payment processed successfully.', result, { usedTransaction })
  );
});

exports.getMyPayments = asyncHandler(async (req, res) => {
  const payments = await Payment.find({ customer: req.user._id })
    .populate('booking', 'bookingReference eventDate timeSlot bookingStatus billing.totalAmount')
    .sort({ createdAt: -1 })
    .lean();

  res.status(200).json(new ApiResponse(200, 'Payment history retrieved successfully.', payments));
});

exports.getAllPayments = asyncHandler(async (req, res) => {
  const { paymentStatus, paymentMethod, bookingId, page = 1, limit = 20 } = req.query;

  const filter = {};
  if (paymentStatus) filter.paymentStatus = paymentStatus;
  if (paymentMethod) filter.paymentMethod = paymentMethod;
  if (bookingId && mongoose.Types.ObjectId.isValid(bookingId)) filter.booking = bookingId;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  const [payments, total] = await Promise.all([
    Payment.find(filter)
      .populate('customer', 'name email')
      .populate('booking', 'bookingReference eventDate timeSlot bookingStatus')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Payment.countDocuments(filter),
  ]);

  res.status(200).json(
    new ApiResponse(200, 'Payments retrieved successfully.', payments, {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    })
  );
});

exports.getPaymentById = asyncHandler(async (req, res) => {
  const payment = await Payment.findById(req.params.id)
    .populate('customer', 'name email phone')
    .populate('booking', 'bookingReference eventDate timeSlot venueSnapshot billing bookingStatus')
    .lean();

  if (!payment) {
    throw new ApiError(404, 'Payment not found.');
  }

  const isOwner = payment.customer && String(payment.customer._id) === String(req.user._id);
  if (!isOwner && req.user.role !== 'admin') {
    throw new ApiError(403, 'You do not have permission to view this payment.');
  }

  res.status(200).json(new ApiResponse(200, 'Payment retrieved successfully.', payment));
});

exports.refundPayment = asyncHandler(async (req, res) => {
  const { reason = 'Admin initiated refund' } = req.body || {};

  const { result, usedTransaction } = await runInTransaction(async (session) => {
    const payQuery = Payment.findById(req.params.id);
    if (session) payQuery.session(session);
    const payment = await payQuery;

    if (!payment) {
      throw new ApiError(404, 'Payment not found.');
    }
    if (payment.paymentStatus !== 'completed') {
      throw new ApiError(400, 'Only completed payments can be refunded.');
    }

    payment.paymentStatus = 'refunded';
    payment.refundedAt = new Date();
    payment.refundReason = reason;
    await payment.save(session ? { session } : {});

    const bookingQuery = Booking.findById(payment.booking);
    if (session) bookingQuery.session(session);
    const booking = await bookingQuery;

    if (booking) {
      const otherCompletedQuery = Payment.find({
        booking: booking._id,
        _id: { $ne: payment._id },
        paymentStatus: 'completed',
      });
      if (session) otherCompletedQuery.session(session);
      const otherCompleted = await otherCompletedQuery;

      const remainingPaid = otherCompleted.reduce((sum, p) => sum + p.amount, 0);
      booking.paymentStatus = remainingPaid > 0 ? 'partial' : 'refunded';
      await booking.save(session ? { session } : {});
    }

    return { payment, booking };
  });

  res.status(200).json(
    new ApiResponse(200, 'Payment refunded successfully.', result, { usedTransaction })
  );
});

const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const Venue = require('../models/Venue');
const Event = require('../models/Event');
const Service = require('../models/Service');
const Payment = require('../models/Payment');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { computeBookingBill } = require('../utils/billing');
const { checkVenueAvailability } = require('../utils/availability');
const { runInTransaction } = require('../utils/transaction');

function extractServiceIds(servicesInput = []) {
  if (!Array.isArray(servicesInput)) return [];
  return servicesInput
    .map((item) => (typeof item === 'string' ? item : item?.serviceId || item?.service))
    .filter((id) => mongoose.Types.ObjectId.isValid(id));
}

function validateEventDateNotPast(dateInput) {
  const normalized = Booking.normalizeUtcDate(dateInput);
  if (!normalized) {
    throw new ApiError(400, 'Invalid eventDate provided.');
  }
  const now = new Date();
  const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  if (normalized < todayUtc) {
    throw new ApiError(400, 'Event date cannot be in the past.');
  }
  return normalized;
}

/**
 * FR7 & Section 7: Budget Estimation & Itemized Bill Preview before confirmation
 */
exports.estimateBill = asyncHandler(async (req, res) => {
  const {
    venueId,
    venue: venueAlt,
    eventDate,
    timeSlot = 'evening',
    durationHours,
    guestCount,
    services: serviceInputs = [],
    discountAmount = 0,
  } = req.body;

  const targetVenueId = venueId || venueAlt;
  if (!targetVenueId || !mongoose.Types.ObjectId.isValid(targetVenueId)) {
    throw new ApiError(400, 'A valid venueId is required for bill estimation.');
  }
  if (!guestCount || Number(guestCount) < 1) {
    throw new ApiError(400, 'A valid guestCount (>= 1) is required.');
  }

  const venue = await Venue.findById(targetVenueId).lean();
  if (!venue || !venue.isActive) {
    throw new ApiError(404, 'Active venue not found.');
  }

  const serviceIds = extractServiceIds(serviceInputs);
  const selectedServices =
    serviceIds.length > 0
      ? await Service.find({ _id: { $in: serviceIds }, isAvailable: true }).lean()
      : [];

  if (selectedServices.length !== new Set(serviceIds.map(String)).size) {
    throw new ApiError(400, 'One or more selected services are unavailable or invalid.');
  }

  const calculation = computeBookingBill({
    venue,
    selectedServices,
    requestedServiceInputs: serviceInputs,
    timeSlot,
    durationHours,
    guestCount: Number(guestCount),
    discountAmount,
  });

  let availability = null;
  if (eventDate) {
    availability = await checkVenueAvailability(venue._id, eventDate, timeSlot);
  }

  const capacityWarning =
    Number(guestCount) < venue.capacity.minGuests ||
    Number(guestCount) > venue.capacity.maxGuests
      ? `Guest count (${guestCount}) is outside venue's recommended capacity (${venue.capacity.minGuests}-${venue.capacity.maxGuests}).`
      : null;

  res.status(200).json(
    new ApiResponse(200, 'Estimated bill generated successfully.', {
      venue: {
        _id: venue._id,
        name: venue.name,
        category: venue.category,
        capacity: venue.capacity,
      },
      timeSlot,
      guestCount: Number(guestCount),
      ...calculation,
      capacityWarning,
      availability: availability
        ? { available: availability.available, conflicts: availability.conflicts }
        : null,
    })
  );
});

/**
 * FR5: Create Booking with overlap detection, embedded snapshots & transaction
 */
exports.createBooking = asyncHandler(async (req, res) => {
  const {
    venueId,
    venue: venueAlt,
    eventTypeId,
    eventType: eventTypeAlt,
    customEventName = '',
    eventDate,
    timeSlot,
    durationHours,
    guestCount,
    specialRequests = '',
    services: serviceInputs = [],
    payNow = false,
    paymentMethod = 'upi',
  } = req.body;

  const targetVenueId = venueId || venueAlt;
  const targetEventId = eventTypeId || eventTypeAlt;

  if (!targetVenueId || !targetEventId || !eventDate || !timeSlot || !guestCount) {
    throw new ApiError(
      400,
      'venueId, eventTypeId, eventDate, timeSlot, and guestCount are required.'
    );
  }

  const normalizedDate = validateEventDateNotPast(eventDate);

  const { result, usedTransaction } = await runInTransaction(async (session) => {
    const venueQuery = Venue.findById(targetVenueId);
    const eventQuery = Event.findById(targetEventId);
    if (session) {
      venueQuery.session(session);
      eventQuery.session(session);
    }

    const [venue, eventDoc] = await Promise.all([venueQuery, eventQuery]);

    if (!venue || !venue.isActive) {
      throw new ApiError(404, 'Selected venue was not found or is inactive.');
    }
    if (!eventDoc || !eventDoc.isActive) {
      throw new ApiError(404, 'Selected event category was not found or is inactive.');
    }

    if (
      !eventDoc.isCustom &&
      Array.isArray(venue.supportedEventTypes) &&
      venue.supportedEventTypes.length > 0 &&
      !venue.supportedEventTypes.some((id) => String(id) === String(eventDoc._id))
    ) {
      throw new ApiError(
        400,
        `Venue "${venue.name}" does not support event type "${eventDoc.name}".`
      );
    }

    if (!venue.availableTimeSlots.includes(timeSlot)) {
      throw new ApiError(400, `Venue does not support the "${timeSlot}" time slot.`);
    }

    const guests = Number(guestCount);
    if (guests < venue.capacity.minGuests || guests > venue.capacity.maxGuests) {
      throw new ApiError(
        400,
        `Guest count must be between ${venue.capacity.minGuests} and ${venue.capacity.maxGuests} for "${venue.name}".`
      );
    }

    // Overlap check (handles full_day vs morning/afternoon/evening)
    const availability = await checkVenueAvailability(
      venue._id,
      normalizedDate,
      timeSlot,
      session
    );
    if (!availability.available) {
      throw new ApiError(
        409,
        `Venue "${venue.name}" is already booked for a conflicting slot on ${normalizedDate.toISOString().split('T')[0]}.`,
        availability.conflicts
      );
    }

    const serviceIds = extractServiceIds(serviceInputs);
    let selectedServices = [];
    if (serviceIds.length > 0) {
      const svcQuery = Service.find({ _id: { $in: serviceIds }, isAvailable: true });
      if (session) svcQuery.session(session);
      selectedServices = await svcQuery;

      if (selectedServices.length !== new Set(serviceIds.map(String)).size) {
        throw new ApiError(400, 'One or more selected services are unavailable or invalid.');
      }
    }

    const billResult = computeBookingBill({
      venue,
      selectedServices,
      requestedServiceInputs: serviceInputs,
      timeSlot,
      durationHours,
      guestCount: guests,
    });

    const bookingPayload = {
      customer: req.user._id,
      venue: venue._id,
      eventType: eventDoc._id,
      customEventName: eventDoc.isCustom ? customEventName : '',
      eventDate: normalizedDate,
      timeSlot,
      durationHours: billResult.durationHours,
      guestCount: guests,
      specialRequests,
      venueSnapshot: billResult.venueSnapshot,
      services: billResult.services,
      billing: billResult.billing,
      bookingStatus: payNow ? 'confirmed' : 'pending',
      paymentStatus: payNow ? 'paid' : 'unpaid',
      confirmedAt: payNow ? new Date() : null,
    };

    const [createdBooking] = await Booking.create([bookingPayload], session ? { session } : {});

    let createdPayment = null;
    if (payNow) {
      const [paymentDoc] = await Payment.create(
        [
          {
            booking: createdBooking._id,
            customer: req.user._id,
            amount: createdBooking.billing.totalAmount,
            currency: createdBooking.billing.currency,
            paymentMethod,
            paymentStatus: 'completed',
            paidAt: new Date(),
            notes: `Initial payment at booking creation (${createdBooking.bookingReference})`,
          },
        ],
        session ? { session } : {}
      );
      createdPayment = paymentDoc;
    }

    return { booking: createdBooking, payment: createdPayment };
  });

  const populatedBooking = await Booking.findById(result.booking._id)
    .populate('customer', 'name email phone')
    .populate('venue', 'name category location')
    .populate('eventType', 'name slug');

  res.status(201).json(
    new ApiResponse(
      201,
      'Booking created successfully.',
      {
        booking: populatedBooking,
        payment: result.payment,
      },
      { usedTransaction }
    )
  );
});

/**
 * FR8: Customer Booking History
 */
exports.getMyBookings = asyncHandler(async (req, res) => {
  const { bookingStatus, paymentStatus, upcoming, page = 1, limit = 20 } = req.query;

  const filter = { customer: req.user._id };
  if (bookingStatus) filter.bookingStatus = bookingStatus;
  if (paymentStatus) filter.paymentStatus = paymentStatus;

  if (upcoming !== undefined) {
    const now = new Date();
    const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    filter.eventDate = upcoming === 'true' ? { $gte: todayUtc } : { $lt: todayUtc };
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  const [bookings, total] = await Promise.all([
    Booking.find(filter)
      .populate('venue', 'name category location images')
      .populate('eventType', 'name slug icon')
      .sort({ eventDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Booking.countDocuments(filter),
  ]);

  res.status(200).json(
    new ApiResponse(200, 'Booking history retrieved successfully.', bookings, {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    })
  );
});

/**
 * Admin: List all bookings
 */
exports.getAllBookings = asyncHandler(async (req, res) => {
  const {
    bookingStatus,
    paymentStatus,
    venueId,
    customerId,
    eventTypeId,
    fromDate,
    toDate,
    search,
    page = 1,
    limit = 20,
  } = req.query;

  const filter = {};
  if (bookingStatus) filter.bookingStatus = bookingStatus;
  if (paymentStatus) filter.paymentStatus = paymentStatus;
  if (venueId && mongoose.Types.ObjectId.isValid(venueId)) filter.venue = venueId;
  if (customerId && mongoose.Types.ObjectId.isValid(customerId)) filter.customer = customerId;
  if (eventTypeId && mongoose.Types.ObjectId.isValid(eventTypeId)) filter.eventType = eventTypeId;

  if (fromDate || toDate) {
    filter.eventDate = {};
    if (fromDate) filter.eventDate.$gte = Booking.normalizeUtcDate(fromDate);
    if (toDate) filter.eventDate.$lte = Booking.normalizeUtcDate(toDate);
  }

  if (search) {
    const regex = new RegExp(search.trim(), 'i');
    filter.$or = [
      { bookingReference: regex },
      { 'venueSnapshot.name': regex },
      { customEventName: regex },
    ];
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  const [bookings, total] = await Promise.all([
    Booking.find(filter)
      .populate('customer', 'name email phone')
      .populate('venue', 'name category location.city')
      .populate('eventType', 'name slug')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Booking.countDocuments(filter),
  ]);

  res.status(200).json(
    new ApiResponse(200, 'Bookings retrieved successfully.', bookings, {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    })
  );
});

exports.getBookingById = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id)
    .populate('customer', 'name email phone')
    .populate('venue', 'name category location images contactInfo')
    .populate('eventType', 'name slug description')
    .lean();

  if (!booking) {
    throw new ApiError(404, 'Booking not found.');
  }

  const isOwner = booking.customer && String(booking.customer._id) === String(req.user._id);
  if (!isOwner && req.user.role !== 'admin') {
    throw new ApiError(403, 'You do not have permission to view this booking.');
  }

  const payments = await Payment.find({ booking: booking._id }).sort({ createdAt: -1 }).lean();

  res.status(200).json(
    new ApiResponse(200, 'Booking retrieved successfully.', {
      booking,
      payments,
    })
  );
});

exports.confirmBooking = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id);
  if (!booking) {
    throw new ApiError(404, 'Booking not found.');
  }
  if (booking.bookingStatus === 'cancelled') {
    throw new ApiError(400, 'Cannot confirm a cancelled booking.');
  }
  if (booking.bookingStatus === 'confirmed') {
    return res.status(200).json(new ApiResponse(200, 'Booking is already confirmed.', { booking }));
  }

  booking.bookingStatus = 'confirmed';
  booking.confirmedAt = new Date();
  await booking.save();

  res.status(200).json(new ApiResponse(200, 'Booking confirmed successfully.', { booking }));
});

exports.completeBooking = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id);
  if (!booking) {
    throw new ApiError(404, 'Booking not found.');
  }
  if (booking.bookingStatus !== 'confirmed') {
    throw new ApiError(400, 'Only confirmed bookings can be marked as completed.');
  }

  booking.bookingStatus = 'completed';
  await booking.save();

  res.status(200).json(new ApiResponse(200, 'Booking marked as completed.', { booking }));
});

exports.cancelBooking = asyncHandler(async (req, res) => {
  const { reason = '' } = req.body || {};

  const { result, usedTransaction } = await runInTransaction(async (session) => {
    const query = Booking.findById(req.params.id);
    if (session) query.session(session);
    const booking = await query;

    if (!booking) {
      throw new ApiError(404, 'Booking not found.');
    }

    const isOwner = String(booking.customer) === String(req.user._id);
    if (!isOwner && req.user.role !== 'admin') {
      throw new ApiError(403, 'You do not have permission to cancel this booking.');
    }

    if (booking.bookingStatus === 'cancelled') {
      throw new ApiError(400, 'Booking is already cancelled.');
    }
    if (booking.bookingStatus === 'completed') {
      throw new ApiError(400, 'Completed bookings cannot be cancelled.');
    }

    booking.bookingStatus = 'cancelled';
    booking.cancelledAt = new Date();
    booking.cancellationReason = reason;

    // Refund any completed payments atomically
    const paymentsQuery = Payment.find({
      booking: booking._id,
      paymentStatus: 'completed',
    });
    if (session) paymentsQuery.session(session);
    const completedPayments = await paymentsQuery;

    if (completedPayments.length > 0) {
      for (const payment of completedPayments) {
        payment.paymentStatus = 'refunded';
        payment.refundedAt = new Date();
        payment.refundReason = reason || 'Booking cancelled';
        await payment.save(session ? { session } : {});
      }
      booking.paymentStatus = 'refunded';
    }

    await booking.save(session ? { session } : {});
    return { booking, refundedPaymentsCount: completedPayments.length };
  });

  res.status(200).json(
    new ApiResponse(
      200,
      'Booking cancelled successfully.',
      result,
      { usedTransaction }
    )
  );
});

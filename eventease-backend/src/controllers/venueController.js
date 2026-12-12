const mongoose = require('mongoose');
const Venue = require('../models/Venue');
const Event = require('../models/Event');
const Booking = require('../models/Booking');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { calculateVenueCharge } = require('../utils/billing');
const {
  checkVenueAvailability,
  getVenueDateAvailability,
  getUnavailableVenueIds,
} = require('../utils/availability');

async function resolveEventId(eventTypeParam) {
  if (!eventTypeParam) return null;
  if (mongoose.Types.ObjectId.isValid(eventTypeParam)) {
    return new mongoose.Types.ObjectId(eventTypeParam);
  }
  const ev = await Event.findOne({
    $or: [
      { slug: String(eventTypeParam).toLowerCase().trim() },
      { name: new RegExp(`^${String(eventTypeParam).trim()}$`, 'i') },
    ],
  }).select('_id');
  return ev ? ev._id : null;
}

exports.getVenues = asyncHandler(async (req, res) => {
  const {
    search,
    location,
    city,
    category,
    guestCount,
    minCapacity,
    maxCapacity,
    minBudget,
    maxBudget,
    eventType,
    facilities,
    date,
    timeSlot,
    isActive,
    sortBy = 'newest',
    page = 1,
    limit = 12,
  } = req.query;

  const filter = {};
  filter.isActive = isActive !== undefined ? isActive === 'true' : true;

  if (search) {
    const regex = new RegExp(search.trim(), 'i');
    filter.$or = [
      { name: regex },
      { description: regex },
      { 'location.city': regex },
      { 'location.address': regex },
      { facilities: regex },
    ];
  }

  const locationQuery = location || city;
  if (locationQuery) {
    const locRegex = new RegExp(locationQuery.trim(), 'i');
    filter.$and = filter.$and || [];
    filter.$and.push({
      $or: [
        { 'location.city': locRegex },
        { 'location.state': locRegex },
        { 'location.address': locRegex },
        { 'location.landmark': locRegex },
      ],
    });
  }

  if (category) {
    const categories = String(category).split(',').map((c) => c.trim()).filter(Boolean);
    filter.category = categories.length > 1 ? { $in: categories } : categories[0];
  }

  if (guestCount !== undefined && !Number.isNaN(Number(guestCount))) {
    const guests = Number(guestCount);
    filter['capacity.minGuests'] = { $lte: guests };
    filter['capacity.maxGuests'] = { $gte: guests };
  } else {
    if (minCapacity !== undefined && !Number.isNaN(Number(minCapacity))) {
      filter['capacity.maxGuests'] = { $gte: Number(minCapacity) };
    }
    if (maxCapacity !== undefined && !Number.isNaN(Number(maxCapacity))) {
      filter['capacity.minGuests'] = { $lte: Number(maxCapacity) };
    }
  }

  if (minBudget !== undefined || maxBudget !== undefined) {
    filter['pricing.basePrice'] = {};
    if (minBudget !== undefined && !Number.isNaN(Number(minBudget))) {
      filter['pricing.basePrice'].$gte = Number(minBudget);
    }
    if (maxBudget !== undefined && !Number.isNaN(Number(maxBudget))) {
      filter['pricing.basePrice'].$lte = Number(maxBudget);
    }
  }

  if (eventType) {
    const eventId = await resolveEventId(eventType);
    if (!eventId) {
      return res.status(200).json(
        new ApiResponse(200, 'No venues found for the requested event type.', [], {
          total: 0,
          page: 1,
          limit: Number(limit) || 12,
          totalPages: 0,
        })
      );
    }
    filter.supportedEventTypes = eventId;
  }

  if (facilities) {
    const facilityList = String(facilities)
      .split(',')
      .map((f) => f.trim())
      .filter(Boolean)
      .map((f) => new RegExp(`^${f}$`, 'i'));
    if (facilityList.length > 0) {
      filter.facilities = { $all: facilityList };
    }
  }

  if (date) {
    const unavailableIds = await getUnavailableVenueIds(date, timeSlot || null);
    if (unavailableIds.size > 0) {
      filter._id = {
        $nin: Array.from(unavailableIds).map((id) => new mongoose.Types.ObjectId(id)),
      };
    }
  }

  const sortMap = {
    price_asc: { 'pricing.basePrice': 1 },
    price_desc: { 'pricing.basePrice': -1 },
    capacity_desc: { 'capacity.maxGuests': -1 },
    rating_desc: { 'rating.average': -1 },
    newest: { createdAt: -1 },
  };
  const sort = sortMap[sortBy] || sortMap.newest;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 12));
  const skip = (pageNum - 1) * limitNum;

  const [venues, total] = await Promise.all([
    Venue.find(filter)
      .populate('supportedEventTypes', 'name slug icon')
      .sort(sort)
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Venue.countDocuments(filter),
  ]);

  res.status(200).json(
    new ApiResponse(200, 'Venues retrieved successfully.', venues, {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    })
  );
});

/**
 * Smart Feature: Venue Recommendation & Suitability Ranking (Section 7)
 * Scores active venues (0-100) based on event category, guest count, budget, location,
 * availability, and preferred facilities.
 */
exports.recommendVenues = asyncHandler(async (req, res) => {
  const params = req.method === 'POST' ? req.body : req.query;
  const {
    eventType,
    guestCount,
    budget,
    location,
    date,
    eventDate,
    timeSlot = 'evening',
    preferredFacilities,
    includeUnavailable = false,
    limit = 10,
  } = params;

  const targetDate = eventDate || date;
  const guests = guestCount ? Number(guestCount) : null;
  const maxBudget = budget ? Number(budget) : null;
  const resolvedEventId = await resolveEventId(eventType);

  const facilityPrefs = Array.isArray(preferredFacilities)
    ? preferredFacilities.map((f) => String(f).trim().toLowerCase()).filter(Boolean)
    : typeof preferredFacilities === 'string'
      ? preferredFacilities.split(',').map((f) => f.trim().toLowerCase()).filter(Boolean)
      : [];

  const [venues, unavailableIds] = await Promise.all([
    Venue.find({ isActive: true })
      .populate('supportedEventTypes', 'name slug icon')
      .lean(),
    targetDate ? getUnavailableVenueIds(targetDate, timeSlot) : Promise.resolve(new Set()),
  ]);

  const scored = venues
    .map((venue) => {
      const isAvailable = targetDate ? !unavailableIds.has(String(venue._id)) : true;
      if (targetDate && !isAvailable && includeUnavailable !== true && includeUnavailable !== 'true') {
        return null;
      }

      const estimatedVenueCost = calculateVenueCharge(venue, {
        timeSlot,
        guestCount: guests || venue.capacity.minGuests,
      });

      // 1. Capacity suitability (up to 25 pts)
      let capacityScore = 25;
      if (guests !== null && !Number.isNaN(guests)) {
        if (guests < venue.capacity.minGuests || guests > venue.capacity.maxGuests) {
          const distance =
            guests < venue.capacity.minGuests
              ? venue.capacity.minGuests - guests
              : guests - venue.capacity.maxGuests;
          const penaltyRatio = Math.min(1, distance / Math.max(guests, 1));
          capacityScore = Math.max(0, Math.round(10 * (1 - penaltyRatio)));
        } else {
          // Sweet spot: utilization between 50% and 90% of maxGuests
          const utilization = guests / venue.capacity.maxGuests;
          capacityScore = utilization >= 0.45 && utilization <= 0.95 ? 25 : 20;
        }
      }

      // 2. Budget suitability (up to 25 pts)
      let budgetScore = 25;
      if (maxBudget !== null && !Number.isNaN(maxBudget) && maxBudget > 0) {
        if (estimatedVenueCost <= maxBudget) {
          budgetScore = 25;
        } else {
          const overRatio = (estimatedVenueCost - maxBudget) / maxBudget;
          budgetScore = overRatio <= 0.2 ? 15 : overRatio <= 0.4 ? 7 : 0;
        }
      }

      // 3. Event type support (up to 20 pts)
      let eventTypeScore = 20;
      if (resolvedEventId) {
        const supportsEvent = (venue.supportedEventTypes || []).some(
          (ev) => String(ev._id) === String(resolvedEventId)
        );
        eventTypeScore = supportsEvent ? 20 : 0;
      }

      // 4. Location match (up to 15 pts)
      let locationScore = 15;
      if (location) {
        const needle = String(location).trim().toLowerCase();
        const cityMatch = (venue.location?.city || '').toLowerCase().includes(needle);
        const areaMatch =
          (venue.location?.address || '').toLowerCase().includes(needle) ||
          (venue.location?.state || '').toLowerCase().includes(needle);
        locationScore = cityMatch ? 15 : areaMatch ? 12 : 0;
      }

      // 5. Facilities & Rating (up to 15 pts)
      let facilitiesScore = 10;
      if (facilityPrefs.length > 0) {
        const venueFacs = (venue.facilities || []).map((f) => f.toLowerCase());
        const matchedCount = facilityPrefs.filter((pf) =>
          venueFacs.some((vf) => vf.includes(pf))
        ).length;
        facilitiesScore = Math.round((matchedCount / facilityPrefs.length) * 10);
      }
      const ratingScore = Math.round(((venue.rating?.average || 4.0) / 5) * 5);

      const suitabilityScore =
        capacityScore +
        budgetScore +
        eventTypeScore +
        locationScore +
        facilitiesScore +
        ratingScore;

      const reasons = [];
      if (guests && capacityScore >= 20) {
        reasons.push(`Fits ${guests} guests comfortably (${venue.capacity.minGuests}-${venue.capacity.maxGuests})`);
      }
      if (maxBudget && budgetScore === 25) {
        reasons.push(`Within budget (est. INR ${estimatedVenueCost.toLocaleString('en-IN')})`);
      }
      if (resolvedEventId && eventTypeScore === 20) {
        reasons.push('Supports selected event category');
      }
      if (location && locationScore > 0) {
        reasons.push(`Located in ${venue.location.city}`);
      }
      if (targetDate && isAvailable) {
        reasons.push(`Available for ${timeSlot} slot`);
      }

      return {
        venue,
        suitabilityScore,
        isAvailable,
        estimatedVenueCost,
        scoreBreakdown: {
          capacityScore,
          budgetScore,
          eventTypeScore,
          locationScore,
          facilitiesScore,
          ratingScore,
        },
        matchReasons: reasons,
      };
    })
    .filter(Boolean)
    .sort((a, b) => b.suitabilityScore - a.suitabilityScore)
    .slice(0, Math.min(25, Math.max(1, Number(limit) || 10)));

  res.status(200).json(
    new ApiResponse(200, 'Recommended venues ranked by suitability.', scored, {
      totalMatched: scored.length,
      criteria: {
        eventType: eventType || null,
        guestCount: guests,
        budget: maxBudget,
        location: location || null,
        date: targetDate || null,
        timeSlot,
      },
    })
  );
});

/**
 * Smart Feature: Venue Availability Detection (Section 7)
 */
exports.checkAvailability = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { date, timeSlot } = req.query;

  if (!date) {
    throw new ApiError(400, 'Query parameter "date" (YYYY-MM-DD) is required.');
  }

  const venue = await Venue.findById(id).select('name isActive availableTimeSlots').lean();
  if (!venue) {
    throw new ApiError(404, 'Venue not found.');
  }

  const dateReport = await getVenueDateAvailability(id, date);
  if (!dateReport) {
    throw new ApiError(400, 'Invalid date format provided.');
  }

  let requestedSlotCheck = null;
  if (timeSlot) {
    if (!venue.availableTimeSlots.includes(timeSlot)) {
      requestedSlotCheck = {
        timeSlot,
        available: false,
        reason: `Venue does not offer the '${timeSlot}' time slot.`,
      };
    } else {
      const check = await checkVenueAvailability(id, date, timeSlot);
      requestedSlotCheck = {
        timeSlot,
        available: check.available,
        conflicts: check.conflicts,
      };
    }
  }

  res.status(200).json(
    new ApiResponse(200, 'Venue availability checked successfully.', {
      venueId: venue._id,
      venueName: venue.name,
      isVenueActive: venue.isActive,
      offeredTimeSlots: venue.availableTimeSlots,
      ...dateReport,
      requestedSlotCheck,
    })
  );
});

exports.getVenueById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const query = mongoose.Types.ObjectId.isValid(id) ? { _id: id } : { slug: id.toLowerCase() };

  const venue = await Venue.findOne(query)
    .populate('supportedEventTypes', 'name slug description icon')
    .lean();

  if (!venue) {
    throw new ApiError(404, 'Venue not found.');
  }

  res.status(200).json(new ApiResponse(200, 'Venue retrieved successfully.', venue));
});

exports.createVenue = asyncHandler(async (req, res) => {
  const venue = await Venue.create({
    ...req.body,
    createdBy: req.user._id,
  });

  const populated = await Venue.findById(venue._id).populate(
    'supportedEventTypes',
    'name slug icon'
  );

  res.status(201).json(new ApiResponse(201, 'Venue created successfully.', populated));
});

exports.updateVenue = asyncHandler(async (req, res) => {
  const venue = await Venue.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  }).populate('supportedEventTypes', 'name slug icon');

  if (!venue) {
    throw new ApiError(404, 'Venue not found.');
  }

  res.status(200).json(new ApiResponse(200, 'Venue updated successfully.', venue));
});

exports.deleteVenue = asyncHandler(async (req, res) => {
  const venue = await Venue.findById(req.params.id);
  if (!venue) {
    throw new ApiError(404, 'Venue not found.');
  }

  const activeBookings = await Booking.countDocuments({
    venue: venue._id,
    bookingStatus: { $in: ['pending', 'confirmed'] },
  });

  if (activeBookings > 0) {
    venue.isActive = false;
    await venue.save();
    return res.status(200).json(
      new ApiResponse(
        200,
        'Venue has active bookings and was deactivated instead of permanently deleted.',
        venue
      )
    );
  }

  await venue.deleteOne();
  return res.status(200).json(new ApiResponse(200, 'Venue deleted successfully.'));
});

const Booking = require('../models/Booking');
const { normalizeUtcDate, TIME_SLOTS } = Booking;

const ACTIVE_BOOKING_STATUSES = ['pending', 'confirmed'];

/**
 * Conflict matrix for time slots on the same date:
 * - full_day conflicts with morning, afternoon, evening, and full_day
 * - morning/afternoon/evening conflict with themselves and full_day
 */
function getConflictingSlots(requestedSlot) {
  if (requestedSlot === 'full_day') {
    return [...TIME_SLOTS];
  }
  return [requestedSlot, 'full_day'];
}

/**
 * Check whether a venue is available for a given date and timeSlot.
 */
async function checkVenueAvailability(venueId, dateInput, timeSlot, session = null) {
  const normalizedDate = normalizeUtcDate(dateInput);
  if (!normalizedDate) {
    return { validDate: false, available: false, conflicts: [] };
  }

  const conflictingSlots = getConflictingSlots(timeSlot);
  const query = Booking.find({
    venue: venueId,
    eventDate: normalizedDate,
    bookingStatus: { $in: ACTIVE_BOOKING_STATUSES },
    timeSlot: { $in: conflictingSlots },
  }).select('bookingReference timeSlot bookingStatus eventDate');

  if (session) {
    query.session(session);
  }

  const conflicts = await query.lean();

  return {
    validDate: true,
    normalizedDate,
    available: conflicts.length === 0,
    conflicts,
  };
}

/**
 * Return slot-by-slot availability for a specific venue on a given date.
 */
async function getVenueDateAvailability(venueId, dateInput) {
  const normalizedDate = normalizeUtcDate(dateInput);
  if (!normalizedDate) {
    return null;
  }

  const activeBookings = await Booking.find({
    venue: venueId,
    eventDate: normalizedDate,
    bookingStatus: { $in: ACTIVE_BOOKING_STATUSES },
  })
    .select('timeSlot bookingStatus bookingReference')
    .lean();

  const bookedSlots = new Set(activeBookings.map((b) => b.timeSlot));

  const slotStatus = {};
  for (const slot of TIME_SLOTS) {
    const conflictsWithSlot = getConflictingSlots(slot);
    const isBlocked = conflictsWithSlot.some((s) => bookedSlots.has(s));
    slotStatus[slot] = {
      available: !isBlocked,
      blockedBy: activeBookings
        .filter((b) => conflictsWithSlot.includes(b.timeSlot))
        .map((b) => ({
          timeSlot: b.timeSlot,
          bookingStatus: b.bookingStatus,
          bookingReference: b.bookingReference,
        })),
    };
  }

  return {
    date: normalizedDate.toISOString().split('T')[0],
    slots: slotStatus,
  };
}

/**
 * Return Set of venue IDs (as strings) that are unavailable on a given date & slot.
 */
async function getUnavailableVenueIds(dateInput, timeSlot = null) {
  const normalizedDate = normalizeUtcDate(dateInput);
  if (!normalizedDate) return new Set();

  const filter = {
    eventDate: normalizedDate,
    bookingStatus: { $in: ACTIVE_BOOKING_STATUSES },
  };

  if (timeSlot && TIME_SLOTS.includes(timeSlot)) {
    filter.timeSlot = { $in: getConflictingSlots(timeSlot) };
  }

  const bookings = await Booking.find(filter).select('venue timeSlot').lean();

  if (!timeSlot) {
    // Only mark unavailable if full_day is booked OR all three partial slots are booked
    const slotsByVenue = new Map();
    for (const b of bookings) {
      const vid = String(b.venue);
      if (!slotsByVenue.has(vid)) slotsByVenue.set(vid, new Set());
      slotsByVenue.get(vid).add(b.timeSlot);
    }
    const unavailable = new Set();
    for (const [vid, slots] of slotsByVenue.entries()) {
      const allPartialBooked = ['morning', 'afternoon', 'evening'].every((s) => slots.has(s));
      if (slots.has('full_day') || allPartialBooked) {
        unavailable.add(vid);
      }
    }
    return unavailable;
  }

  return new Set(bookings.map((b) => String(b.venue)));
}

module.exports = {
  ACTIVE_BOOKING_STATUSES,
  getConflictingSlots,
  checkVenueAvailability,
  getVenueDateAvailability,
  getUnavailableVenueIds,
};

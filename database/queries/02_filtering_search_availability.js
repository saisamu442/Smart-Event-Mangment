/**
 * EventEase — 02: Complex Venue Filtering, Search & Double-Booking Prevention
 * Run with: mongosh mongodb://127.0.0.1:27017/eventease_db database/queries/02_filtering_search_availability.js
 */

const database = db.getSiblingDB('eventease_db');

print('\n--- 1. Complex Venue Search: City=Bengaluru, Capacity>=200, Budget<=250000 ---');
const matchingVenues = database.venues
  .find(
    {
      isActive: true,
      'location.city': { $regex: /^Bengaluru$/i },
      'capacity.minGuests': { $lte: 200 },
      'capacity.maxGuests': { $gte: 200 },
      'pricing.basePrice': { $lte: 250000 },
    },
    {
      name: 1,
      category: 1,
      'location.city': 1,
      'capacity.minGuests': 1,
      'capacity.maxGuests': 1,
      'pricing.basePrice': 1,
      rating: 1,
    }
  )
  .sort({ rating: -1, 'pricing.basePrice': 1 })
  .toArray();
printjson(matchingVenues);

print('\n--- 2. Double-Booking / Overlap Detection Query ---');
const sampleBooking = database.bookings.findOne({ bookingStatus: { $ne: 'cancelled' } });

if (sampleBooking) {
  const requestedVenue = sampleBooking.venue;
  const requestedDate = sampleBooking.eventDate;
  const requestedSlot = 'full_day'; // full_day conflicts with any existing morning/afternoon/evening booking

  const conflictingSlots =
    requestedSlot === 'full_day'
      ? ['morning', 'afternoon', 'evening', 'full_day']
      : [requestedSlot, 'full_day'];

  const conflict = database.bookings.findOne(
    {
      venue: requestedVenue,
      eventDate: requestedDate,
      bookingStatus: { $ne: 'cancelled' },
      timeSlot: { $in: conflictingSlots },
    },
    { bookingReference: 1, timeSlot: 1, bookingStatus: 1, eventDate: 1 }
  );

  print(`Checking venue ${requestedVenue} on ${requestedDate.toISOString().slice(0, 10)} for slot "${requestedSlot}":`);
  print(conflict ? 'CONFLICT DETECTED -> Slot unavailable:' : 'AVAILABLE -> No conflict found');
  if (conflict) printjson(conflict);
}

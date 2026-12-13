/**
 * EventEase — 05: Index Inspection & Query Execution Stats (explain)
 * Run with: mongosh mongodb://127.0.0.1:27017/eventease_db database/queries/05_indexes_and_explain.js
 */

const database = db.getSiblingDB('eventease_db');

print('\n--- 1. Indexes on Venues Collection ---');
printjson(database.venues.getIndexes());

print('\n--- 2. Indexes on Bookings Collection ---');
printjson(database.bookings.getIndexes());

print('\n--- 3. Explain Plan: Indexed Venue Search (city + category + capacity) ---');
const venueExplain = database.venues
  .find({
    'location.city': 'Bengaluru',
    category: 'hotel',
    isActive: true,
  })
  .explain('executionStats');

printjson({
  winningPlanStage: venueExplain.queryPlanner.winningPlan.stage,
  executionTimeMillis: venueExplain.executionStats.executionTimeMillis,
  totalKeysExamined: venueExplain.executionStats.totalKeysExamined,
  totalDocsExamined: venueExplain.executionStats.totalDocsExamined,
  nReturned: venueExplain.executionStats.nReturned,
});

print('\n--- 4. Explain Plan: Indexed Double-Booking Availability Check ---');
const bookingExplain = database.bookings
  .find({
    venue: database.venues.findOne()._id,
    eventDate: new Date('2026-12-28T00:00:00.000Z'),
    bookingStatus: { $ne: 'cancelled' },
  })
  .explain('executionStats');

printjson({
  winningPlanStage: bookingExplain.queryPlanner.winningPlan.stage,
  executionTimeMillis: bookingExplain.executionStats.executionTimeMillis,
  totalKeysExamined: bookingExplain.executionStats.totalKeysExamined,
  totalDocsExamined: bookingExplain.executionStats.totalDocsExamined,
  nReturned: bookingExplain.executionStats.nReturned,
});

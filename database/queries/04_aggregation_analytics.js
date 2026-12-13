/**
 * EventEase — 04: Admin Analytics Aggregation Pipelines (FR9)
 * Demonstrates $facet, $group, $match, $year/$month, $unwind, $lookup, $sort.
 * Run with: mongosh mongodb://127.0.0.1:27017/eventease_db database/queries/04_aggregation_analytics.js
 */

const database = db.getSiblingDB('eventease_db');

print('\n--- 1. Overall KPIs & Status Breakdown ($facet) ---');
printjson(
  database.bookings
    .aggregate([
      {
        $facet: {
          overall: [
            {
              $group: {
                _id: null,
                totalBookings: { $sum: 1 },
                activeBookings: {
                  $sum: { $cond: [{ $ne: ['$bookingStatus', 'cancelled'] }, 1, 0] },
                },
                totalRevenue: {
                  $sum: {
                    $cond: [{ $ne: ['$bookingStatus', 'cancelled'] }, '$billing.totalAmount', 0],
                  },
                },
                avgBookingValue: {
                  $avg: {
                    $cond: [{ $ne: ['$bookingStatus', 'cancelled'] }, '$billing.totalAmount', null],
                  },
                },
              },
            },
          ],
          byStatus: [
            {
              $group: {
                _id: '$bookingStatus',
                count: { $sum: 1 },
                revenue: { $sum: '$billing.totalAmount' },
              },
            },
            { $sort: { count: -1 } },
          ],
        },
      },
    ])
    .toArray()
);

print('\n--- 2. Monthly Bookings & Revenue Trend ---');
printjson(
  database.bookings
    .aggregate([
      { $match: { bookingStatus: { $ne: 'cancelled' } } },
      {
        $group: {
          _id: {
            year: { $year: '$eventDate' },
            month: { $month: '$eventDate' },
          },
          bookingsCount: { $sum: 1 },
          revenue: { $sum: '$billing.totalAmount' },
          totalGuests: { $sum: '$guestCount' },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ])
    .toArray()
);

print('\n--- 3. Popular Venues & Venue-Wise Revenue ---');
printjson(
  database.bookings
    .aggregate([
      { $match: { bookingStatus: { $ne: 'cancelled' } } },
      {
        $group: {
          _id: '$venue',
          venueName: { $first: '$venueSnapshot.name' },
          city: { $first: '$venueSnapshot.city' },
          bookingsCount: { $sum: 1 },
          totalRevenue: { $sum: '$billing.totalAmount' },
        },
      },
      { $sort: { totalRevenue: -1 } },
    ])
    .toArray()
);

print('\n--- 4. Popular Event Categories ---');
printjson(
  database.bookings
    .aggregate([
      { $match: { bookingStatus: { $ne: 'cancelled' } } },
      {
        $group: {
          _id: '$eventType',
          bookingsCount: { $sum: 1 },
          totalRevenue: { $sum: '$billing.totalAmount' },
        },
      },
      {
        $lookup: {
          from: 'events',
          localField: '_id',
          foreignField: '_id',
          as: 'eventDoc',
        },
      },
      { $unwind: { path: '$eventDoc', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 0,
          eventCategory: '$eventDoc.name',
          bookingsCount: 1,
          totalRevenue: 1,
        },
      },
      { $sort: { bookingsCount: -1 } },
    ])
    .toArray()
);

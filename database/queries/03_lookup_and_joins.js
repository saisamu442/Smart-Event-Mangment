/**
 * EventEase — 03: $lookup Joins & Customer Booking History
 * Demonstrates joining Bookings -> Users, Venues, Events, and Payments.
 * Run with: mongosh mongodb://127.0.0.1:27017/eventease_db database/queries/03_lookup_and_joins.js
 */

const database = db.getSiblingDB('eventease_db');

print('\n--- 1. Full Booking Details via Multi-Collection $lookup ---');
const enrichedBookings = database.bookings
  .aggregate([
    { $sort: { createdAt: -1 } },
    {
      $lookup: {
        from: 'users',
        localField: 'customer',
        foreignField: '_id',
        as: 'customerDoc',
      },
    },
    { $unwind: { path: '$customerDoc', preserveNullAndEmptyArrays: true } },
    {
      $lookup: {
        from: 'venues',
        localField: 'venue',
        foreignField: '_id',
        as: 'venueDoc',
      },
    },
    { $unwind: { path: '$venueDoc', preserveNullAndEmptyArrays: true } },
    {
      $lookup: {
        from: 'events',
        localField: 'eventType',
        foreignField: '_id',
        as: 'eventDoc',
      },
    },
    { $unwind: { path: '$eventDoc', preserveNullAndEmptyArrays: true } },
    {
      $lookup: {
        from: 'payments',
        localField: '_id',
        foreignField: 'booking',
        as: 'payments',
      },
    },
    {
      $project: {
        bookingReference: 1,
        eventDate: 1,
        timeSlot: 1,
        guestCount: 1,
        bookingStatus: 1,
        paymentStatus: 1,
        customerName: '$customerDoc.name',
        customerEmail: '$customerDoc.email',
        venueName: '$venueDoc.name',
        venueCity: '$venueDoc.location.city',
        eventCategory: '$eventDoc.name',
        totalAmount: '$billing.totalAmount',
        servicesCount: { $size: { $ifNull: ['$services', []] } },
        paymentTransactions: '$payments.transactionId',
      },
    },
  ])
  .toArray();

printjson(enrichedBookings);

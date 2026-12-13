const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const Payment = require('../models/Payment');
const User = require('../models/User');
const Venue = require('../models/Venue');
const Event = require('../models/Event');
const Service = require('../models/Service');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { isTransactionSupported } = require('../config/db');

/**
 * FR9: Comprehensive Admin Analytics Dashboard using MongoDB Aggregation Pipelines
 */
exports.getOverviewAnalytics = asyncHandler(async (_req, res) => {
  const [
    bookingFacetResult,
    paymentSummary,
    monthlyBookings,
    popularVenues,
    popularEvents,
    popularServices,
    entityCounts,
  ] = await Promise.all([
    // 1. Booking totals and status breakdown via $facet
    Booking.aggregate([
      {
        $facet: {
          overall: [
            {
              $group: {
                _id: null,
                totalBookings: { $sum: 1 },
                activeBookings: {
                  $sum: {
                    $cond: [{ $ne: ['$bookingStatus', 'cancelled'] }, 1, 0],
                  },
                },
                totalRevenue: {
                  $sum: {
                    $cond: [
                      { $ne: ['$bookingStatus', 'cancelled'] },
                      '$billing.totalAmount',
                      0,
                    ],
                  },
                },
                averageBookingValue: {
                  $avg: {
                    $cond: [
                      { $ne: ['$bookingStatus', 'cancelled'] },
                      '$billing.totalAmount',
                      null,
                    ],
                  },
                },
                totalGuestsServed: {
                  $sum: {
                    $cond: [{ $ne: ['$bookingStatus', 'cancelled'] }, '$guestCount', 0],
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
    ]),

    // 2. Payment collection summary
    Payment.aggregate([
      {
        $group: {
          _id: '$paymentStatus',
          count: { $sum: 1 },
          totalAmount: { $sum: '$amount' },
        },
      },
    ]),

    // 3. Monthly bookings & revenue trend (by eventDate)
    Booking.aggregate([
      { $match: { bookingStatus: { $ne: 'cancelled' } } },
      {
        $group: {
          _id: {
            year: { $year: '$eventDate' },
            month: { $month: '$eventDate' },
          },
          bookingsCount: { $sum: 1 },
          revenue: { $sum: '$billing.totalAmount' },
          averageGuests: { $avg: '$guestCount' },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
      {
        $project: {
          _id: 0,
          year: '$_id.year',
          month: '$_id.month',
          period: {
            $concat: [
              { $toString: '$_id.year' },
              '-',
              {
                $cond: [
                  { $lt: ['$_id.month', 10] },
                  { $concat: ['0', { $toString: '$_id.month' }] },
                  { $toString: '$_id.month' },
                ],
              },
            ],
          },
          bookingsCount: 1,
          revenue: { $round: ['$revenue', 2] },
          averageGuests: { $round: ['$averageGuests', 1] },
        },
      },
    ]),

    // 4. Popular venues & venue-wise revenue via $lookup
    Booking.aggregate([
      { $match: { bookingStatus: { $ne: 'cancelled' } } },
      {
        $group: {
          _id: '$venue',
          bookingsCount: { $sum: 1 },
          totalRevenue: { $sum: '$billing.totalAmount' },
          venueChargeRevenue: { $sum: '$billing.venueCharge' },
          averageGuests: { $avg: '$guestCount' },
        },
      },
      {
        $lookup: {
          from: 'venues',
          localField: '_id',
          foreignField: '_id',
          as: 'venueDetails',
        },
      },
      { $unwind: { path: '$venueDetails', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 0,
          venueId: '$_id',
          name: '$venueDetails.name',
          category: '$venueDetails.category',
          city: '$venueDetails.location.city',
          bookingsCount: 1,
          totalRevenue: { $round: ['$totalRevenue', 2] },
          venueChargeRevenue: { $round: ['$venueChargeRevenue', 2] },
          averageGuests: { $round: ['$averageGuests', 1] },
        },
      },
      { $sort: { bookingsCount: -1, totalRevenue: -1 } },
    ]),

    // 5. Popular event categories via $lookup
    Booking.aggregate([
      { $match: { bookingStatus: { $ne: 'cancelled' } } },
      {
        $group: {
          _id: '$eventType',
          bookingsCount: { $sum: 1 },
          totalRevenue: { $sum: '$billing.totalAmount' },
          averageGuests: { $avg: '$guestCount' },
        },
      },
      {
        $lookup: {
          from: 'events',
          localField: '_id',
          foreignField: '_id',
          as: 'eventDetails',
        },
      },
      { $unwind: { path: '$eventDetails', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 0,
          eventId: '$_id',
          name: '$eventDetails.name',
          slug: '$eventDetails.slug',
          bookingsCount: 1,
          totalRevenue: { $round: ['$totalRevenue', 2] },
          averageGuests: { $round: ['$averageGuests', 1] },
        },
      },
      { $sort: { bookingsCount: -1, totalRevenue: -1 } },
    ]),

    // 6. Popular additional services via $unwind on embedded snapshot array
    Booking.aggregate([
      { $match: { bookingStatus: { $ne: 'cancelled' } } },
      { $unwind: '$services' },
      {
        $group: {
          _id: '$services.service',
          name: { $first: '$services.name' },
          category: { $first: '$services.category' },
          timesBooked: { $sum: 1 },
          totalServiceRevenue: { $sum: '$services.calculatedCost' },
        },
      },
      { $sort: { timesBooked: -1, totalServiceRevenue: -1 } },
      { $limit: 10 },
      {
        $project: {
          _id: 0,
          serviceId: '$_id',
          name: 1,
          category: 1,
          timesBooked: 1,
          totalServiceRevenue: { $round: ['$totalServiceRevenue', 2] },
        },
      },
    ]),

    // 7. Entity counts
    Promise.all([
      User.countDocuments({ role: 'customer', isActive: true }),
      Venue.countDocuments({ isActive: true }),
      Event.countDocuments({ isActive: true }),
      Service.countDocuments({ isAvailable: true }),
    ]),
  ]);

  const overall = bookingFacetResult[0]?.overall[0] || {
    totalBookings: 0,
    activeBookings: 0,
    totalRevenue: 0,
    averageBookingValue: 0,
    totalGuestsServed: 0,
  };

  const statusBreakdown = {};
  for (const s of bookingFacetResult[0]?.byStatus || []) {
    statusBreakdown[s._id] = { count: s.count, revenue: Math.round(s.revenue * 100) / 100 };
  }

  const paymentBreakdown = {};
  let collectedRevenue = 0;
  for (const p of paymentSummary) {
    paymentBreakdown[p._id] = {
      count: p.count,
      totalAmount: Math.round(p.totalAmount * 100) / 100,
    };
    if (p._id === 'completed') {
      collectedRevenue = Math.round(p.totalAmount * 100) / 100;
    }
  }

  const [totalCustomers, totalVenues, totalEvents, totalServices] = entityCounts;

  res.status(200).json(
    new ApiResponse(200, 'Admin analytics overview retrieved successfully.', {
      summary: {
        totalBookings: overall.totalBookings,
        activeBookings: overall.activeBookings,
        totalRevenue: Math.round((overall.totalRevenue || 0) * 100) / 100,
        collectedRevenue,
        averageBookingValue: Math.round((overall.averageBookingValue || 0) * 100) / 100,
        totalGuestsServed: overall.totalGuestsServed || 0,
        totalCustomers,
        totalVenues,
        totalEvents,
        totalServices,
      },
      statusBreakdown,
      paymentBreakdown,
      monthlyBookings,
      popularVenues: popularVenues.slice(0, 5),
      venueWiseRevenue: popularVenues,
      popularEventCategories: popularEvents,
      popularServices,
    })
  );
});

exports.getMonthlyAnalytics = asyncHandler(async (req, res) => {
  const { year } = req.query;
  const match = { bookingStatus: { $ne: 'cancelled' } };
  if (year && !Number.isNaN(Number(year))) {
    const y = Number(year);
    match.eventDate = {
      $gte: new Date(Date.UTC(y, 0, 1)),
      $lt: new Date(Date.UTC(y + 1, 0, 1)),
    };
  }

  const monthly = await Booking.aggregate([
    { $match: match },
    {
      $group: {
        _id: { year: { $year: '$eventDate' }, month: { $month: '$eventDate' } },
        totalBookings: { $sum: 1 },
        confirmedBookings: {
          $sum: { $cond: [{ $eq: ['$bookingStatus', 'confirmed'] }, 1, 0] },
        },
        completedBookings: {
          $sum: { $cond: [{ $eq: ['$bookingStatus', 'completed'] }, 1, 0] },
        },
        totalRevenue: { $sum: '$billing.totalAmount' },
        venueRevenue: { $sum: '$billing.venueCharge' },
        servicesRevenue: { $sum: '$billing.servicesTotal' },
        taxCollected: { $sum: '$billing.taxAmount' },
      },
    },
    { $sort: { '_id.year': 1, '_id.month': 1 } },
    {
      $project: {
        _id: 0,
        year: '$_id.year',
        month: '$_id.month',
        totalBookings: 1,
        confirmedBookings: 1,
        completedBookings: 1,
        totalRevenue: { $round: ['$totalRevenue', 2] },
        venueRevenue: { $round: ['$venueRevenue', 2] },
        servicesRevenue: { $round: ['$servicesRevenue', 2] },
        taxCollected: { $round: ['$taxCollected', 2] },
      },
    },
  ]);

  res.status(200).json(new ApiResponse(200, 'Monthly analytics retrieved successfully.', monthly));
});

exports.getVenueRevenueAnalytics = asyncHandler(async (_req, res) => {
  const venueStats = await Venue.aggregate([
    {
      $lookup: {
        from: 'bookings',
        let: { venueId: '$_id' },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ['$venue', '$$venueId'] },
                  { $ne: ['$bookingStatus', 'cancelled'] },
                ],
              },
            },
          },
        ],
        as: 'activeBookings',
      },
    },
    {
      $project: {
        venueId: '$_id',
        _id: 0,
        name: 1,
        category: 1,
        city: '$location.city',
        isActive: 1,
        bookingsCount: { $size: '$activeBookings' },
        totalRevenue: { $round: [{ $sum: '$activeBookings.billing.totalAmount' }, 2] },
        venueRevenue: { $round: [{ $sum: '$activeBookings.billing.venueCharge' }, 2] },
        averageGuests: {
          $round: [{ $ifNull: [{ $avg: '$activeBookings.guestCount' }, 0] }, 1],
        },
      },
    },
    { $sort: { totalRevenue: -1, bookingsCount: -1 } },
  ]);

  res
    .status(200)
    .json(new ApiResponse(200, 'Venue-wise revenue analytics retrieved successfully.', venueStats));
});

exports.getEventCategoryAnalytics = asyncHandler(async (_req, res) => {
  const eventStats = await Event.aggregate([
    {
      $lookup: {
        from: 'bookings',
        let: { eventId: '$_id' },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ['$eventType', '$$eventId'] },
                  { $ne: ['$bookingStatus', 'cancelled'] },
                ],
              },
            },
          },
        ],
        as: 'bookings',
      },
    },
    {
      $project: {
        _id: 0,
        eventId: '$_id',
        name: 1,
        slug: 1,
        categoryType: 1,
        bookingsCount: { $size: '$bookings' },
        totalRevenue: { $round: [{ $sum: '$bookings.billing.totalAmount' }, 2] },
        averageBookingValue: {
          $round: [{ $ifNull: [{ $avg: '$bookings.billing.totalAmount' }, 0] }, 2],
        },
      },
    },
    { $sort: { bookingsCount: -1, totalRevenue: -1 } },
  ]);

  res
    .status(200)
    .json(new ApiResponse(200, 'Event category analytics retrieved successfully.', eventStats));
});

/**
 * Section 10 DBMS Demonstration Endpoint: Introspects collections, indexes, and validators
 */
exports.getDatabaseDiagnostics = asyncHandler(async (_req, res) => {
  const db = mongoose.connection.db;
  const collectionsInfo = await db.listCollections().toArray();
  const buildInfo = await db.admin().command({ buildInfo: 1 });

  const collections = await Promise.all(
    collectionsInfo.map(async (col) => {
      const collection = db.collection(col.name);
      const [count, indexes] = await Promise.all([
        collection.countDocuments(),
        collection.indexes(),
      ]);
      return {
        name: col.name,
        documentCount: count,
        indexes: indexes.map((idx) => ({
          name: idx.name,
          key: idx.key,
          unique: Boolean(idx.unique),
          partialFilterExpression: idx.partialFilterExpression || null,
        })),
        hasNativeJsonSchemaValidator: Boolean(col.options?.validator?.$jsonSchema),
        validationLevel: col.options?.validationLevel || 'none',
      };
    })
  );

  res.status(200).json(
    new ApiResponse(200, 'Database schema, indexes, and collection diagnostics retrieved.', {
      databaseName: db.databaseName,
      mongoVersion: buildInfo.version,
      transactionsSupported: isTransactionSupported(),
      collections,
    })
  );
});

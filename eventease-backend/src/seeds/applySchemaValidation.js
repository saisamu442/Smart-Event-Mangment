const mongoose = require('mongoose');
const { connectDB, disconnectDB } = require('../config/db');

const SCHEMAS = {
  users: {
    bsonType: 'object',
    required: ['name', 'email', 'password', 'role'],
    properties: {
      name: { bsonType: 'string', minLength: 2, maxLength: 100 },
      email: { bsonType: 'string' },
      role: { enum: ['customer', 'admin'] },
      isActive: { bsonType: 'bool' },
    },
  },
  events: {
    bsonType: 'object',
    required: ['name', 'slug', 'categoryType'],
    properties: {
      name: { bsonType: 'string', minLength: 2 },
      slug: { bsonType: 'string' },
      categoryType: { enum: ['social', 'corporate', 'milestone', 'custom'] },
      isActive: { bsonType: 'bool' },
    },
  },
  venues: {
    bsonType: 'object',
    required: ['name', 'category', 'location', 'capacity', 'pricing'],
    properties: {
      name: { bsonType: 'string', minLength: 2 },
      category: {
        enum: [
          'hotel',
          'resort',
          'choultry',
          'marriage_hall',
          'convention_centre',
          'banquet_hall',
          'outdoor_space',
        ],
      },
      capacity: {
        bsonType: 'object',
        required: ['minGuests', 'maxGuests'],
        properties: {
          minGuests: { bsonType: ['int', 'double', 'long'], minimum: 1 },
          maxGuests: { bsonType: ['int', 'double', 'long'], minimum: 1 },
        },
      },
      pricing: {
        bsonType: 'object',
        required: ['basePrice', 'pricingModel'],
        properties: {
          basePrice: { bsonType: ['int', 'double', 'long'], minimum: 0 },
          pricingModel: { enum: ['fixed', 'per_hour', 'per_person', 'hybrid'] },
        },
      },
    },
  },
  services: {
    bsonType: 'object',
    required: ['name', 'category', 'pricingType', 'price'],
    properties: {
      name: { bsonType: 'string', minLength: 2 },
      category: {
        enum: [
          'catering',
          'decoration',
          'photography',
          'videography',
          'entertainment',
          'lighting',
          'event_planning',
          'other',
        ],
      },
      pricingType: { enum: ['fixed', 'per_person', 'hourly'] },
      price: { bsonType: ['int', 'double', 'long'], minimum: 0 },
    },
  },
  bookings: {
    bsonType: 'object',
    required: [
      'bookingReference',
      'customer',
      'venue',
      'eventType',
      'eventDate',
      'timeSlot',
      'guestCount',
      'venueSnapshot',
      'billing',
    ],
    properties: {
      customer: { bsonType: 'objectId' },
      venue: { bsonType: 'objectId' },
      eventType: { bsonType: 'objectId' },
      timeSlot: { enum: ['morning', 'afternoon', 'evening', 'full_day'] },
      guestCount: { bsonType: ['int', 'double', 'long'], minimum: 1 },
      bookingStatus: { enum: ['pending', 'confirmed', 'cancelled', 'completed'] },
      paymentStatus: { enum: ['unpaid', 'pending', 'paid', 'partial', 'refunded', 'failed'] },
    },
  },
  payments: {
    bsonType: 'object',
    required: ['booking', 'customer', 'amount', 'paymentMethod', 'paymentStatus'],
    properties: {
      booking: { bsonType: 'objectId' },
      customer: { bsonType: 'objectId' },
      amount: { bsonType: ['int', 'double', 'long'], minimum: 0 },
      paymentMethod: { enum: ['card', 'upi', 'netbanking', 'cash', 'bank_transfer'] },
      paymentStatus: { enum: ['pending', 'completed', 'failed', 'refunded'] },
    },
  },
};

async function applySchemaValidators() {
  await connectDB();
  const db = mongoose.connection.db;
  const existingCollections = new Set(
    (await db.listCollections().toArray()).map((c) => c.name)
  );

  for (const [colName, jsonSchema] of Object.entries(SCHEMAS)) {
    if (!existingCollections.has(colName)) {
      await db.createCollection(colName, {
        validator: { $jsonSchema: jsonSchema },
        validationLevel: 'moderate',
        validationAction: 'error',
      });
      console.log(`[Validator] Created collection "${colName}" with $jsonSchema validator.`);
    } else {
      await db.command({
        collMod: colName,
        validator: { $jsonSchema: jsonSchema },
        validationLevel: 'moderate',
        validationAction: 'error',
      });
      console.log(`[Validator] Updated $jsonSchema validator on "${colName}".`);
    }
  }

  await disconnectDB();
  console.log('[Validator] All MongoDB native $jsonSchema validators applied successfully.');
}

if (require.main === module) {
  applySchemaValidators().catch((err) => {
    console.error('[Validator] Failed:', err);
    process.exit(1);
  });
}

module.exports = { SCHEMAS, applySchemaValidators };

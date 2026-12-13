/**
 * EventEase — MongoDB Native $jsonSchema Validation & Index Setup
 * Run with: mongosh mongodb://127.0.0.1:27017/eventease_db database/schemas/collections_validation.js
 */

const database = db.getSiblingDB('eventease_db');

print('=== Applying MongoDB $jsonSchema Validators & Indexes ===');

const validators = {
  users: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['name', 'email', 'password', 'role'],
      properties: {
        name: { bsonType: 'string', minLength: 2, maxLength: 100 },
        email: { bsonType: 'string', pattern: '^\\S+@\\S+\\.\\S+$' },
        password: { bsonType: 'string', minLength: 6 },
        role: { enum: ['customer', 'admin'] },
        isActive: { bsonType: 'bool' },
      },
    },
  },
  events: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['name', 'slug', 'categoryType'],
      properties: {
        name: { bsonType: 'string', minLength: 2, maxLength: 80 },
        slug: { bsonType: 'string' },
        categoryType: { enum: ['social', 'corporate', 'milestone', 'custom'] },
        isActive: { bsonType: 'bool' },
      },
    },
  },
  venues: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['name', 'category', 'location', 'capacity', 'pricing'],
      properties: {
        name: { bsonType: 'string', minLength: 2, maxLength: 150 },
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
  },
  services: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['name', 'category', 'pricingType', 'price'],
      properties: {
        name: { bsonType: 'string', minLength: 2, maxLength: 120 },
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
  },
  bookings: {
    $jsonSchema: {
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
        bookingReference: { bsonType: 'string' },
        customer: { bsonType: 'objectId' },
        venue: { bsonType: 'objectId' },
        eventType: { bsonType: 'objectId' },
        eventDate: { bsonType: 'date' },
        timeSlot: { enum: ['morning', 'afternoon', 'evening', 'full_day'] },
        guestCount: { bsonType: ['int', 'double', 'long'], minimum: 1 },
        bookingStatus: { enum: ['pending', 'confirmed', 'cancelled', 'completed'] },
        paymentStatus: { enum: ['unpaid', 'pending', 'paid', 'partial', 'refunded', 'failed'] },
      },
    },
  },
  payments: {
    $jsonSchema: {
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
  },
};

const existing = database.getCollectionNames();

Object.entries(validators).forEach(([name, validator]) => {
  if (!existing.includes(name)) {
    database.createCollection(name, {
      validator,
      validationLevel: 'moderate',
      validationAction: 'error',
    });
    print(`[Created] Collection "${name}" with $jsonSchema validator`);
  } else {
    database.runCommand({
      collMod: name,
      validator,
      validationLevel: 'moderate',
      validationAction: 'error',
    });
    print(`[Updated] $jsonSchema validator on "${name}"`);
  }
});

// Ensure key indexes exist
database.users.createIndex({ email: 1 }, { unique: true });
database.users.createIndex({ role: 1, isActive: 1 });

database.events.createIndex({ name: 1 }, { unique: true });
database.events.createIndex({ slug: 1 }, { unique: true });

database.venues.createIndex({ slug: 1 }, { unique: true });
database.venues.createIndex({ 'location.city': 1, category: 1, isAvailable: 1 });
database.venues.createIndex({ 'capacity.maxGuests': 1, 'pricing.basePrice': 1 });
database.venues.createIndex({ 'location.coordinates': '2dsphere' });

database.services.createIndex({ category: 1, isAvailable: 1 });

database.bookings.createIndex({ bookingReference: 1 }, { unique: true });
database.bookings.createIndex({ venue: 1, eventDate: 1, timeSlot: 1, bookingStatus: 1 });
database.bookings.createIndex({ customer: 1, createdAt: -1 });

database.payments.createIndex({ transactionId: 1 }, { unique: true });
database.payments.createIndex({ booking: 1, createdAt: -1 });

print('=== All Validators & Indexes Applied ===');

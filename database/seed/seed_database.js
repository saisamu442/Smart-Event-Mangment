/**
 * EventEase — Idempotent MongoDB Database Seed Script (mongosh)
 *
 * Recreates all 6 collections (users, events, venues, services, bookings, payments)
 * from database/seed/sample_data.json while preserving all ObjectId references,
 * embedded snapshots, and timestamps.
 *
 * Safe to run multiple times: uses $setOnInsert + upsert on _id so existing
 * records are never duplicated, modified, or deleted.
 *
 * Usage (from project root):
 *   mongosh mongodb://127.0.0.1:27017/eventease_db database/seed/seed_database.js
 */

const fs = require('fs');
const path = require('path');

const targetDbName = process.env.SEED_DB_NAME || db.getName() || 'eventease_db';
const targetDb = db.getSiblingDB(targetDbName);

const dataPath = path.resolve(process.cwd(), 'database/seed/sample_data.json');
if (!fs.existsSync(dataPath)) {
  throw new Error(
    `Cannot find ${dataPath}. Please run this script from the project root directory.`
  );
}

print(`\n=== EventEase Database Seeder (Target DB: "${targetDbName}") ===`);

const rawJson = fs.readFileSync(dataPath, 'utf8');
const seedData = EJSON.parse(rawJson, { relaxed: false });

const collectionsInOrder = ['users', 'events', 'venues', 'services', 'bookings', 'payments'];

collectionsInOrder.forEach((colName) => {
  const docs = seedData[colName] || [];
  if (docs.length === 0) {
    print(`[${colName}] 0 documents in sample_data.json — skipped.`);
    return;
  }

  const ops = docs.map((doc) => ({
    updateOne: {
      filter: { _id: doc._id },
      update: { $setOnInsert: doc },
      upsert: true,
    },
  }));

  const res = targetDb.getCollection(colName).bulkWrite(ops, { ordered: false });
  const inserted = res.upsertedCount || 0;
  const skipped = docs.length - inserted;
  const totalNow = targetDb.getCollection(colName).countDocuments();

  print(
    `[${colName}] Inserted: ${inserted}, Already existed (skipped): ${skipped}, Total in DB: ${totalNow}`
  );
});

// Ensure essential unique & query indexes are present on the seeded database
targetDb.users.createIndex({ email: 1 }, { unique: true });
targetDb.users.createIndex({ role: 1, isActive: 1 });

targetDb.events.createIndex({ name: 1 }, { unique: true });
targetDb.events.createIndex({ slug: 1 }, { unique: true });

targetDb.venues.createIndex({ slug: 1 }, { unique: true });
targetDb.venues.createIndex({ 'location.city': 1, category: 1, isActive: 1 });
targetDb.venues.createIndex({ 'capacity.minGuests': 1, 'capacity.maxGuests': 1 });
targetDb.venues.createIndex({ 'pricing.basePrice': 1 });

targetDb.services.createIndex({ category: 1, isAvailable: 1 });

targetDb.bookings.createIndex({ bookingReference: 1 }, { unique: true });
targetDb.bookings.createIndex({ customer: 1, createdAt: -1 });
targetDb.bookings.createIndex({ venue: 1, eventDate: 1, bookingStatus: 1 });

targetDb.payments.createIndex({ transactionId: 1 }, { unique: true });
targetDb.payments.createIndex({ booking: 1, createdAt: -1 });

print('=== Seeding & Index Verification Complete ===\n');

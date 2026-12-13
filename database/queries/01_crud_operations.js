/**
 * EventEase — 01: CRUD Operations Demonstration
 * Run with: mongosh mongodb://127.0.0.1:27017/eventease_db database/queries/01_crud_operations.js
 */

const database = db.getSiblingDB('eventease_db');

print('\n--- 1. READ: List active event categories ---');
printjson(
  database.events
    .find({ isActive: true }, { name: 1, categoryType: 1, typicalDurationHours: 1 })
    .sort({ name: 1 })
    .toArray()
);

print('\n--- 2. READ: Top 5 venues by rating ---');
printjson(
  database.venues
    .find(
      { isActive: true },
      { name: 1, category: 1, 'location.city': 1, 'pricing.basePrice': 1, rating: 1 }
    )
    .sort({ rating: -1 })
    .limit(5)
    .toArray()
);

print('\n--- 3. CREATE: Insert a temporary demo service ---');
const insertRes = database.services.insertOne({
  name: 'Drone Aerial Highlight Package (Demo)',
  category: 'videography',
  description: '4K aerial drone coverage for outdoor venues.',
  pricingType: 'fixed',
  price: 18000,
  unitLabel: 'per event',
  vendorName: 'SkyLens Media',
  isAvailable: true,
  createdAt: new Date(),
  updatedAt: new Date(),
});
print('Inserted Service ID: ' + insertRes.insertedId);

print('\n--- 4. UPDATE: Increase demo service price & update description ---');
const updateRes = database.services.updateOne(
  { _id: insertRes.insertedId },
  {
    $set: {
      price: 20000,
      description: '4K aerial drone + sunset reel edit.',
      updatedAt: new Date(),
    },
  }
);
printjson(updateRes);

print('\n--- 5. READ AFTER UPDATE: Verify updated document ---');
printjson(database.services.findOne({ _id: insertRes.insertedId }));

print('\n--- 6. DELETE: Clean up demo service ---');
const deleteRes = database.services.deleteOne({ _id: insertRes.insertedId });
printjson(deleteRes);

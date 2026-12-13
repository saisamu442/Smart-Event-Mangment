const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

/**
 * Automatically populates an empty MongoDB database from database/seed/sample_data.json
 * on server startup so teammates get all 6 collections immediately after cloning.
 * Never modifies or overwrites existing records.
 */
async function autoSeedIfEmpty() {
  const db = mongoose.connection.db;
  if (!db) return;

  const [userCount, venueCount] = await Promise.all([
    db.collection('users').countDocuments(),
    db.collection('venues').countDocuments(),
  ]);

  if (userCount > 0 || venueCount > 0) {
    return;
  }

  const dataPath = path.resolve(__dirname, '../../../database/seed/sample_data.json');
  if (!fs.existsSync(dataPath)) {
    console.warn('[AutoSeed] sample_data.json not found, skipping auto-seed.');
    return;
  }

  const { EJSON } = mongoose.mongo.BSON;
  const seedData = EJSON.parse(fs.readFileSync(dataPath, 'utf8'), { relaxed: false });
  const collections = ['users', 'events', 'venues', 'services', 'bookings', 'payments'];

  console.log('[AutoSeed] Empty database detected. Populating from database/seed/sample_data.json...');

  for (const colName of collections) {
    const docs = seedData[colName] || [];
    if (docs.length === 0) continue;

    const ops = docs.map((doc) => ({
      updateOne: {
        filter: { _id: doc._id },
        update: { $setOnInsert: doc },
        upsert: true,
      },
    }));

    const res = await db.collection(colName).bulkWrite(ops, { ordered: false });
    console.log(`[AutoSeed] ${colName}: inserted ${res.upsertedCount || 0} documents.`);
  }
}

module.exports = { autoSeedIfEmpty };

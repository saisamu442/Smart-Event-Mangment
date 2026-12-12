const mongoose = require('mongoose');
const { isTransactionSupported } = require('../config/db');

/**
 * Execute an async operation inside a MongoDB multi-document ACID transaction
 * when running on a replica set / mongos, or fall back cleanly on standalone mongod.
 */
async function runInTransaction(workFn) {
  if (!isTransactionSupported()) {
    const result = await workFn(null);
    return { result, usedTransaction: false };
  }

  const session = await mongoose.startSession();
  let result;
  try {
    await session.withTransaction(async () => {
      result = await workFn(session);
    });
    return { result, usedTransaction: true };
  } catch (err) {
    // Defensive fallback if server topology changes or standalone reports code 20
    if (err && (err.code === 20 || /replica set/i.test(err.message))) {
      const fallbackResult = await workFn(null);
      return { result: fallbackResult, usedTransaction: false };
    }
    throw err;
  } finally {
    await session.endSession();
  }
}

module.exports = { runInTransaction };

const mongoose = require('mongoose');
const config = require('./env');

let supportsTransactions = false;

/**
 * Connect to MongoDB using Mongoose and detect replica set support for transactions.
 */
async function connectDB() {
  mongoose.set('strictQuery', true);

  const conn = await mongoose.connect(config.mongodbUri, {
    autoIndex: true,
    serverSelectionTimeoutMS: 5000,
  });

  try {
    const adminDb = conn.connection.db.admin();
    const hello = await adminDb.command({ hello: 1 });
    // Transactions require a replica set member (setName present) or mongos (msg === 'isdbgrid')
    supportsTransactions = Boolean(hello.setName || hello.msg === 'isdbgrid');
  } catch (err) {
    supportsTransactions = false;
  }

  console.log(
    `[MongoDB] Connected: ${conn.connection.host}:${conn.connection.port}/${conn.connection.name} ` +
      `(Transactions: ${supportsTransactions ? 'ReplicaSet/Enabled' : 'Standalone Fallback'})`
  );

  return conn;
}

function isTransactionSupported() {
  return supportsTransactions;
}

async function disconnectDB() {
  await mongoose.disconnect();
}

module.exports = {
  connectDB,
  disconnectDB,
  isTransactionSupported,
};

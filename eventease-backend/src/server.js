const app = require('./app');
const config = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const { autoSeedIfEmpty } = require('./seeds/autoSeed');

let server;

async function startServer() {
  try {
    await connectDB();
    await autoSeedIfEmpty();
    server = app.listen(config.port, () => {
      console.log(
        `[EventEase] Server running in ${config.nodeEnv} mode on http://localhost:${config.port}`
      );
    });
  } catch (err) {
    console.error('[EventEase] Failed to start server:', err.message);
    process.exit(1);
  }
}

async function gracefulShutdown(signal) {
  console.log(`\n[EventEase] Received ${signal}. Shutting down gracefully...`);
  if (server) {
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  } else {
    await disconnectDB();
    process.exit(0);
  }
}

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

startServer();

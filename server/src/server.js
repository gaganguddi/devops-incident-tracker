// Load variables from .env into process.env - must run before anything reads them.
require('dotenv').config({ quiet: true });

const mongoose = require('mongoose');
const app = require('./app');
const connectDB = require('./config/db');
const { getSecret } = require('./utils/token');

const PORT = process.env.PORT || 5000;

async function start() {
  try {
    getSecret(); // fail fast if JWT_SECRET is missing, instead of on the first login
    await connectDB(process.env.MONGODB_URI);
    const server = app.listen(PORT, () => {
      console.log(`API running at http://localhost:${PORT}`);
    });

    // Graceful shutdown (Ctrl+C, Docker stop, Render deploy): finish open
    // requests and close the database connection before exiting.
    const shutdown = (signal) => {
      console.log(`${signal} received, shutting down...`);
      server.close(async () => {
        await mongoose.disconnect();
        process.exit(0);
      });
    };
    process.on('SIGTERM', shutdown);
    process.on('SIGINT', shutdown);
  } catch (error) {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  }
}

start();

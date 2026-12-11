const mongoose = require('mongoose');

/**
 * Connects to MongoDB using the connection string from .env.
 * Throws if the string is missing or the connection fails,
 * so the server never starts without a database.
 */
async function connectDB(uri) {
  if (!uri) {
    throw new Error('MONGODB_URI is not set. Copy .env.example to .env and fill it in.');
  }

  await mongoose.connect(uri);
  console.log(`MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`);
}

module.exports = connectDB;

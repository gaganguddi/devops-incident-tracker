const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const mongoose = require('mongoose');
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const incidentRoutes = require('./routes/incidentRoutes');
const requireAuth = require('./middleware/requireAuth');
const { apiLimiter } = require('./middleware/rateLimiters');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

// Behind Render's proxy, trust the first proxy so rate limiting sees the real client IP.
app.set('trust proxy', 1);

// Security headers (e.g. X-Content-Type-Options, Strict-Transport-Security).
app.use(helmet());

// CORS: which websites may call this API.
// CLIENT_ORIGIN is a comma-separated list (e.g. the Vercel URL).
// If it is empty (local development), every origin is allowed.
const allowedOrigins = process.env.CLIENT_ORIGIN
  ? process.env.CLIENT_ORIGIN.split(',').map((origin) => origin.trim())
  : true;
app.use(cors({ origin: allowedOrigins }));

// Read JSON request bodies into req.body (max 10 KB, enough for an incident).
app.use(express.json({ limit: '10kb' }));

// Log each request (method, URL, status, time) - but not while tests run.
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

app.use('/api', apiLimiter);

// Health check: lets us (and Render / Docker) see that the API and database are up. Public.
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/users', requireAuth, userRoutes);
app.use('/api/incidents', requireAuth, incidentRoutes);

// These two must come last: unknown routes -> 404, then all errors -> JSON.
app.use(notFound);
app.use(errorHandler);

module.exports = app;

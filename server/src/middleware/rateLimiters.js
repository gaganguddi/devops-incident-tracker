const rateLimit = require('express-rate-limit');

const FIFTEEN_MINUTES = 15 * 60 * 1000;
const isTest = process.env.NODE_ENV === 'test';

// Answer in the same JSON error format as the rest of the API.
const jsonHandler = (message) => (req, res, next, options) => {
  res.status(options.statusCode).json({ error: { message } });
};

// General limit for the whole API: stops one client from flooding the server.
const apiLimiter = rateLimit({
  windowMs: FIFTEEN_MINUTES,
  limit: 600,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: () => isTest,
  handler: jsonHandler('Too many requests. Please slow down and try again in a few minutes.'),
});

// Strict limit for login/register: slows down password guessing.
// Successful logins do not count, so real users are not locked out.
const authLimiter = rateLimit({
  windowMs: FIFTEEN_MINUTES,
  limit: 20,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: () => isTest,
  handler: jsonHandler('Too many login attempts. Please try again in 15 minutes.'),
});

module.exports = { apiLimiter, authLimiter };

const jwt = require('jsonwebtoken');

function getSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET is not set. Add it to server/.env.');
  return secret;
}

// The token says who the user is (sub = user id). It is signed, so it cannot be
// changed by the client, and it expires (default 7 days).
function signToken(user) {
  return jwt.sign({ sub: user._id.toString() }, getSecret(), {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

// Throws if the token was tampered with or has expired.
function verifyToken(token) {
  return jwt.verify(token, getSecret());
}

module.exports = { signToken, verifyToken, getSecret };

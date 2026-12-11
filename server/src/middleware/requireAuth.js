const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { verifyToken } = require('../utils/token');

/**
 * Lets the request through only with a valid "Authorization: Bearer <token>" header.
 * On success, req.user is the logged-in user (loaded fresh, so a deleted user is rejected).
 */
async function requireAuth(req, res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) {
    throw new ApiError(401, 'Please log in to continue');
  }

  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    throw new ApiError(401, 'Your session has expired. Please log in again');
  }

  const user = await User.findById(payload.sub);
  if (!user) throw new ApiError(401, 'Your account no longer exists');

  req.user = user;
  next();
}

module.exports = requireAuth;

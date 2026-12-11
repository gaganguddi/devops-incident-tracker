const mongoose = require('mongoose');
const ApiError = require('../utils/ApiError');

// Used with router.param('id', ...): a malformed id gets a 400
// before any database query runs.
function validateObjectId(req, res, next, id) {
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, `Invalid incident id: ${id}`);
  }
  next();
}

module.exports = validateObjectId;

// An error that carries an HTTP status code.
// Throw it anywhere in a request; the error handler turns it into a JSON response.
class ApiError extends Error {
  constructor(statusCode, message, details) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.details = details;
  }
}

module.exports = ApiError;

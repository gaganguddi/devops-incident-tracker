const mongoose = require('mongoose');
const ApiError = require('../utils/ApiError');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Checks one value against its rule.
 * Returns { value } with the cleaned value, or { error } with a message.
 *
 * Rule options: label, required, min, max, oneOf, email, lowercase,
 * trim (default true), objectId (an id or null/"" for "none").
 */
function checkField(raw, rule) {
  if (rule.objectId) {
    if (raw === null || raw === '') return { value: null };
    if (typeof raw !== 'string' || !mongoose.isValidObjectId(raw)) {
      return { error: `${rule.label} is not valid` };
    }
    return { value: raw };
  }

  if (typeof raw !== 'string') return { error: `${rule.label} must be text` };

  const value = rule.trim === false ? raw : raw.trim();
  if (rule.required && value === '') return { error: `${rule.label} cannot be empty` };
  if (rule.min && value.length < rule.min) return { error: `${rule.label} must be at least ${rule.min} characters` };
  if (rule.max && value.length > rule.max) return { error: `${rule.label} must be at most ${rule.max} characters` };
  if (rule.oneOf && !rule.oneOf.includes(value)) return { error: `${rule.label} must be one of: ${rule.oneOf.join(', ')}` };
  if (rule.email && !EMAIL_PATTERN.test(value)) return { error: `${rule.label} must be a valid email address` };

  return { value: rule.lowercase ? value.toLowerCase() : value };
}

/**
 * Builds a middleware that validates req.body against `rules`.
 *  - partial: false -> required fields must be present (create)
 *  - partial: true  -> only the fields sent are checked (update)
 * Unknown fields are rejected. On success req.body holds only the cleaned, known fields.
 */
function validateBody(rules, { partial = false } = {}) {
  return (req, res, next) => {
    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new ApiError(400, 'Request body must be a JSON object');
    }
    if (partial && Object.keys(body).length === 0) {
      throw new ApiError(400, 'Send at least one field to update');
    }

    const errors = {};
    const clean = {};

    for (const key of Object.keys(body)) {
      if (!rules[key]) errors[key] = `Unknown field "${key}"`;
    }

    for (const [field, rule] of Object.entries(rules)) {
      if (body[field] === undefined) {
        if (!partial && rule.required) errors[field] = `${rule.label} is required`;
        continue;
      }
      const { value, error } = checkField(body[field], rule);
      if (error) errors[field] = error;
      else clean[field] = value;
    }

    if (Object.keys(errors).length > 0) {
      throw new ApiError(400, 'Validation failed', errors);
    }

    req.body = clean;
    next();
  };
}

module.exports = validateBody;

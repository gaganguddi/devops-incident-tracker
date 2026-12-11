// The validation rules for every request body the API accepts, in one place.
const validateBody = require('./validateBody');
const { SEVERITIES, STATUSES } = require('../constants/incident');

const incidentRules = {
  title: { label: 'Title', required: true, min: 3, max: 120 },
  description: { label: 'Description', max: 2000 },
  service: { label: 'Service', required: true, min: 2, max: 60 },
  severity: { label: 'Severity', required: true, oneOf: SEVERITIES },
  status: { label: 'Status', oneOf: STATUSES },
  assignee: { label: 'Assignee', objectId: true },
};

const registerRules = {
  name: { label: 'Name', required: true, min: 2, max: 60 },
  email: { label: 'Email', required: true, email: true, lowercase: true, max: 254 },
  // bcrypt only uses the first 72 bytes, so longer passwords are refused.
  password: { label: 'Password', required: true, min: 8, max: 72, trim: false },
};

const loginRules = {
  email: { label: 'Email', required: true, email: true, lowercase: true, max: 254 },
  password: { label: 'Password', required: true, max: 72, trim: false },
};

const commentRules = {
  message: { label: 'Comment', required: true, max: 1000 },
};

module.exports = {
  validateIncidentCreate: validateBody(incidentRules),
  validateIncidentUpdate: validateBody(incidentRules, { partial: true }),
  validateRegister: validateBody(registerRules),
  validateLogin: validateBody(loginRules),
  validateComment: validateBody(commentRules),
};

import { SEVERITIES } from '../constants';

// Same rules as the backend (server/src/middleware/validators.js),
// so the user sees mistakes before the form is sent.
// The server still checks everything: this is only for a faster, friendlier form.
export function validateIncident(values) {
  const errors = {};
  const title = values.title.trim();
  const service = values.service.trim();

  if (!title) errors.title = 'Title is required';
  else if (title.length < 3) errors.title = 'Title must be at least 3 characters';
  else if (title.length > 120) errors.title = 'Title must be at most 120 characters';

  if (!service) errors.service = 'Service is required';
  else if (service.length < 2) errors.service = 'Service must be at least 2 characters';
  else if (service.length > 60) errors.service = 'Service must be at most 60 characters';

  if (!SEVERITIES.includes(values.severity)) errors.severity = 'Choose a severity';

  if (values.description.trim().length > 2000) errors.description = 'Description must be at most 2000 characters';

  return errors;
}

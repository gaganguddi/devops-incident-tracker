// Single source of truth for incident values and workflow rules.
const SEVERITIES = ['Low', 'Medium', 'High', 'Critical'];
const STATUSES = ['Open', 'In Progress', 'Resolved'];

// Which status changes are allowed from each status.
// Open -> Resolved covers false alarms; Resolved -> Open reopens an incident.
const STATUS_TRANSITIONS = {
  Open: ['In Progress', 'Resolved'],
  'In Progress': ['Open', 'Resolved'],
  Resolved: ['Open'],
};

// Kinds of entries in an incident's timeline.
const ACTIVITY_TYPES = ['created', 'status_changed', 'severity_changed', 'assigned', 'edited', 'comment'];

// admin: can delete any incident. member: can delete only incidents they reported.
const ROLES = ['admin', 'member'];

module.exports = { SEVERITIES, STATUSES, STATUS_TRANSITIONS, ACTIVITY_TYPES, ROLES };

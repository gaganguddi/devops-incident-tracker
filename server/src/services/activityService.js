const Activity = require('../models/Activity');
const User = require('../models/User');

// Text fields that are summarised as one "edited" entry when they change.
const EDITABLE_TEXT_FIELDS = ['title', 'service', 'description'];

// A plain snapshot of the fields we track, taken before an update.
function snapshot(incident) {
  return {
    status: incident.status,
    severity: incident.severity,
    assignee: incident.assignee ? incident.assignee.toString() : null,
    title: incident.title,
    service: incident.service,
    description: incident.description,
  };
}

async function namesById(ids) {
  const users = await User.find({ _id: { $in: ids.filter(Boolean) } }).select('name');
  return new Map(users.map((user) => [user._id.toString(), user.name]));
}

function recordCreated(incident, actor) {
  return Activity.create({ incident: incident._id, actor: actor._id, type: 'created', to: incident.status });
}

/**
 * Compares the incident before and after an update and writes one timeline
 * entry per kind of change (status, severity, assignee, text edits).
 */
async function recordChanges(before, incident, actor) {
  const after = snapshot(incident);
  const entries = [];

  if (before.status !== after.status) {
    entries.push({ type: 'status_changed', from: before.status, to: after.status });
  }
  if (before.severity !== after.severity) {
    entries.push({ type: 'severity_changed', from: before.severity, to: after.severity });
  }
  if (before.assignee !== after.assignee) {
    const names = await namesById([before.assignee, after.assignee]);
    entries.push({
      type: 'assigned',
      from: names.get(before.assignee) ?? 'Unassigned',
      to: names.get(after.assignee) ?? 'Unassigned',
    });
  }

  const editedFields = EDITABLE_TEXT_FIELDS.filter((field) => before[field] !== after[field]);
  if (editedFields.length > 0) {
    entries.push({ type: 'edited', message: `Updated ${editedFields.join(', ')}` });
  }

  if (entries.length === 0) return;
  await Activity.insertMany(
    entries.map((entry) => ({ ...entry, incident: incident._id, actor: actor._id }))
  );
}

module.exports = { snapshot, recordCreated, recordChanges };

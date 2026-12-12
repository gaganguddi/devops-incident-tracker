const mongoose = require('mongoose');
const Incident = require('../models/Incident');
const Activity = require('../models/Activity');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const activityService = require('../services/activityService');
const { SEVERITIES, STATUSES, STATUS_TRANSITIONS } = require('../constants/incident');

const SORT_OPTIONS = {
  newest: { createdAt: -1, _id: -1 },
  oldest: { createdAt: 1, _id: 1 },
  updated: { updatedAt: -1, _id: -1 },
};
const DEFAULT_PAGE_SIZE = 10;
const MAX_PAGE_SIZE = 50;

// Replace user ids with { _id, name, email } in responses.
const POPULATE_USERS = [
  { path: 'assignee', select: 'name email' },
  { path: 'reportedBy', select: 'name email' },
];

// Query values can arrive as arrays (?status=a&status=b). Accept one string only.
function readQueryString(query, name) {
  const value = query[name];
  if (value === undefined || value === '') return undefined;
  if (typeof value !== 'string') {
    throw new ApiError(400, `Query parameter "${name}" must be a single value`);
  }
  return value.trim();
}

function readPositiveInt(query, name, fallback) {
  const raw = readQueryString(query, name);
  if (raw === undefined) return fallback;
  const number = Number(raw);
  if (!Number.isInteger(number) || number < 1) {
    throw new ApiError(400, `Query parameter "${name}" must be a positive whole number`);
  }
  return number;
}

// Search text is user input: escape it so it is matched literally, not as a regex.
function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// ?assignee=me | unassigned | <userId>
function parseAssigneeFilter(value, currentUser) {
  if (value === 'me') return currentUser._id;
  if (value === 'unassigned') return null;
  if (mongoose.isValidObjectId(value)) return new mongoose.Types.ObjectId(value);
  throw new ApiError(400, 'Invalid assignee filter. Use "me", "unassigned" or a user id');
}

async function ensureAssigneeExists(assigneeId) {
  if (assigneeId && !(await User.exists({ _id: assigneeId }))) {
    throw new ApiError(400, 'Validation failed', { assignee: 'This team member does not exist' });
  }
}

async function findIncidentOr404(id) {
  const incident = await Incident.findById(id);
  if (!incident) throw new ApiError(404, 'Incident not found');
  return incident;
}

// GET /api/incidents?status=&severity=&assignee=&search=&sort=&page=&limit=
async function listIncidents(req, res) {
  const status = readQueryString(req.query, 'status');
  const severity = readQueryString(req.query, 'severity');
  const assignee = readQueryString(req.query, 'assignee');
  const search = readQueryString(req.query, 'search');
  const sort = readQueryString(req.query, 'sort') || 'newest';
  const page = readPositiveInt(req.query, 'page', 1);
  const limit = Math.min(readPositiveInt(req.query, 'limit', DEFAULT_PAGE_SIZE), MAX_PAGE_SIZE);

  const filter = {};
  if (status) {
    if (!STATUSES.includes(status)) throw new ApiError(400, `Invalid status filter: ${status}`);
    filter.status = status;
  }
  if (severity) {
    if (!SEVERITIES.includes(severity)) throw new ApiError(400, `Invalid severity filter: ${severity}`);
    filter.severity = severity;
  }
  if (assignee) {
    filter.assignee = parseAssigneeFilter(assignee, req.user);
  }
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    // Also match incidents whose assignee's name matches the search.
    const matchingUsers = await User.find({ name: pattern }).select('_id');
    const searchConditions = [{ title: pattern }, { service: pattern }];
    if (matchingUsers.length > 0) {
      searchConditions.push({ assignee: { $in: matchingUsers.map((user) => user._id) } });
    }
    filter.$or = searchConditions;
  }
  if (!SORT_OPTIONS[sort]) {
    throw new ApiError(400, `Invalid sort: ${sort}. Use one of: ${Object.keys(SORT_OPTIONS).join(', ')}`);
  }

  // Run the page query and the total count at the same time.
  const [incidents, total] = await Promise.all([
    Incident.find(filter)
      .sort(SORT_OPTIONS[sort])
      .skip((page - 1) * limit)
      .limit(limit)
      .populate(POPULATE_USERS),
    Incident.countDocuments(filter),
  ]);

  res.json({
    data: incidents,
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  });
}

// GET /api/incidents/stats - numbers for the dashboard cards, in one database call.
async function getStats(req, res) {
  const notResolved = { status: { $ne: 'Resolved' } };
  const [result] = await Incident.aggregate([
    {
      $facet: {
        byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
        bySeverity: [{ $group: { _id: '$severity', count: { $sum: 1 } } }],
        activeCritical: [{ $match: { severity: 'Critical', ...notResolved } }, { $count: 'count' }],
        assignedToMe: [{ $match: { assignee: req.user._id, ...notResolved } }, { $count: 'count' }],
        resolution: [
          { $match: { status: 'Resolved', resolvedAt: { $ne: null } } },
          { $group: { _id: null, avgMs: { $avg: { $subtract: ['$resolvedAt', '$createdAt'] } } } },
        ],
      },
    },
  ]);

  // Turn [{ _id: 'Open', count: 2 }] into { Open: 2, 'In Progress': 0, Resolved: 0 }.
  const toCounts = (keys, rows) =>
    Object.fromEntries(keys.map((key) => [key, rows.find((row) => row._id === key)?.count ?? 0]));

  const byStatus = toCounts(STATUSES, result.byStatus);
  const avgMs = result.resolution[0]?.avgMs;

  res.json({
    data: {
      total: Object.values(byStatus).reduce((sum, count) => sum + count, 0),
      byStatus,
      bySeverity: toCounts(SEVERITIES, result.bySeverity),
      activeCritical: result.activeCritical[0]?.count ?? 0,
      assignedToMe: result.assignedToMe[0]?.count ?? 0,
      avgResolutionHours: avgMs == null ? null : Math.round((avgMs / 3_600_000) * 10) / 10,
    },
  });
}

// GET /api/incidents/:id
async function getIncident(req, res) {
  const incident = await findIncidentOr404(req.params.id);
  await incident.populate(POPULATE_USERS);
  res.json({ data: incident });
}

// POST /api/incidents
async function createIncident(req, res) {
  await ensureAssigneeExists(req.body.assignee);

  const incident = await Incident.create({ ...req.body, reportedBy: req.user._id });
  // Independent steps (Activity write vs. User read), so run them together.
  await Promise.all([
    activityService.recordCreated(incident, req.user),
    incident.populate(POPULATE_USERS),
  ]);
  res.status(201).json({ data: incident });
}

// PATCH /api/incidents/:id
async function updateIncident(req, res) {
  const incident = await findIncidentOr404(req.params.id);

  const nextStatus = req.body.status;
  if (nextStatus && nextStatus !== incident.status) {
    const allowed = STATUS_TRANSITIONS[incident.status];
    if (!allowed.includes(nextStatus)) {
      throw new ApiError(
        409,
        `Cannot change status from "${incident.status}" to "${nextStatus}". Allowed: ${allowed.join(', ')}`
      );
    }
  }
  await ensureAssigneeExists(req.body.assignee);

  const before = activityService.snapshot(incident);
  incident.set(req.body);
  await incident.save(); // save() runs the schema validators and the resolvedAt hook
  // Keep these sequential: recordChanges reads incident.assignee as an id,
  // and populate() replaces it with a user object.
  await activityService.recordChanges(before, incident, req.user);
  await incident.populate(POPULATE_USERS);
  res.json({ data: incident });
}

// DELETE /api/incidents/:id - admins, or the person who reported it.
async function deleteIncident(req, res) {
  const incident = await findIncidentOr404(req.params.id);

  const isReporter = incident.reportedBy.equals(req.user._id);
  if (req.user.role !== 'admin' && !isReporter) {
    throw new ApiError(403, 'Only an admin or the person who reported this incident can delete it');
  }

  await Promise.all([incident.deleteOne(), Activity.deleteMany({ incident: incident._id })]);
  res.status(204).end();
}

module.exports = {
  listIncidents,
  getStats,
  getIncident,
  createIncident,
  updateIncident,
  deleteIncident,
};

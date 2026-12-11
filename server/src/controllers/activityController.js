const Activity = require('../models/Activity');
const Incident = require('../models/Incident');
const ApiError = require('../utils/ApiError');

async function ensureIncidentExists(id) {
  if (!(await Incident.exists({ _id: id }))) throw new ApiError(404, 'Incident not found');
}

// GET /api/incidents/:id/activity - the incident's timeline, oldest first.
async function listActivity(req, res) {
  await ensureIncidentExists(req.params.id);
  const entries = await Activity.find({ incident: req.params.id })
    .sort({ createdAt: 1, _id: 1 })
    .populate('actor', 'name');
  res.json({ data: entries });
}

// POST /api/incidents/:id/comments
async function addComment(req, res) {
  await ensureIncidentExists(req.params.id);
  const comment = await Activity.create({
    incident: req.params.id,
    actor: req.user._id,
    type: 'comment',
    message: req.body.message,
  });
  await comment.populate('actor', 'name');
  res.status(201).json({ data: comment });
}

module.exports = { listActivity, addComment };

const User = require('../models/User');

// GET /api/users - team members, for the "Assignee" dropdown.
async function listUsers(req, res) {
  const users = await User.find().select('name email role').sort({ name: 1 });
  res.json({ data: users });
}

module.exports = { listUsers };

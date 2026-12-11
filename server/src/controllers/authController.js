const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { signToken } = require('../utils/token');

// POST /api/auth/register
// The very first account becomes the admin; everyone after that is a member.
async function register(req, res) {
  const { name, email, password } = req.body;

  if (await User.exists({ email })) {
    throw new ApiError(409, 'An account with this email already exists', {
      email: 'This email is already registered',
    });
  }

  const isFirstUser = (await User.estimatedDocumentCount()) === 0;
  const user = await User.create({ name, email, password, role: isFirstUser ? 'admin' : 'member' });

  res.status(201).json({ data: { user, token: signToken(user) } });
}

// POST /api/auth/login
async function login(req, res) {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+password');

  // Same message for "no such email" and "wrong password", so the API
  // does not reveal which emails have accounts.
  if (!user || !(await user.comparePassword(password))) {
    throw new ApiError(401, 'Invalid email or password');
  }

  res.json({ data: { user, token: signToken(user) } });
}

// GET /api/auth/me - who is logged in (used when the app loads).
function me(req, res) {
  res.json({ data: req.user });
}

module.exports = { register, login, me };

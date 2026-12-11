const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { ROLES } = require('../constants/incident');

// Hashing cost: 12 is a safe production value; tests use 4 to stay fast.
const BCRYPT_ROUNDS = process.env.NODE_ENV === 'test' ? 4 : 12;

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [60, 'Name must be at most 60 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true, // enforced by a unique index in MongoDB
      lowercase: true,
      trim: true,
      maxlength: [254, 'Email is too long'],
    },
    // Only the bcrypt hash is stored. select: false keeps it out of every query by default.
    password: {
      type: String,
      required: [true, 'Password is required'],
      select: false,
    },
    role: {
      type: String,
      enum: { values: ROLES, message: `Role must be one of: ${ROLES.join(', ')}` },
      default: 'member',
    },
  },
  { timestamps: true, versionKey: false }
);

// Hash the password whenever it is new or changed - never store plain text.
userSchema.pre('save', async function hashPassword() {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, BCRYPT_ROUNDS);
});

userSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

// Never send the hash to a client, even if it was selected.
userSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.password;
    return ret;
  },
});

module.exports = mongoose.model('User', userSchema);

const mongoose = require('mongoose');
const { ACTIVITY_TYPES } = require('../constants/incident');

// One entry in an incident's timeline: a change or a comment.
// Kept in its own collection so incidents stay small and timelines can grow.
const activitySchema = new mongoose.Schema(
  {
    incident: { type: mongoose.Schema.Types.ObjectId, ref: 'Incident', required: true },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: {
      type: String,
      enum: { values: ACTIVITY_TYPES, message: 'Unknown activity type' },
      required: true,
    },
    // For changes: the old and new value, as display text (e.g. "Open" -> "Resolved").
    from: { type: String, default: null },
    to: { type: String, default: null },
    // For comments and edits: the text.
    message: { type: String, trim: true, maxlength: 1000, default: '' },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false }
);

// The timeline query: all entries of one incident, oldest first.
activitySchema.index({ incident: 1, createdAt: 1 });

module.exports = mongoose.model('Activity', activitySchema);

const mongoose = require('mongoose');
const { SEVERITIES, STATUSES } = require('../constants/incident');

const incidentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      minlength: [3, 'Title must be at least 3 characters'],
      maxlength: [120, 'Title must be at most 120 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [2000, 'Description must be at most 2000 characters'],
      default: '',
    },
    // The affected system, e.g. "payments-api".
    service: {
      type: String,
      required: [true, 'Service is required'],
      trim: true,
      minlength: [2, 'Service must be at least 2 characters'],
      maxlength: [60, 'Service must be at most 60 characters'],
    },
    severity: {
      type: String,
      required: [true, 'Severity is required'],
      enum: { values: SEVERITIES, message: `Severity must be one of: ${SEVERITIES.join(', ')}` },
    },
    status: {
      type: String,
      enum: { values: STATUSES, message: `Status must be one of: ${STATUSES.join(', ')}` },
      default: 'Open',
    },
    // The team member working on it; null means unassigned.
    assignee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    // Who reported it. Set by the server from the logged-in user, never by the client.
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Reporter is required'],
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true, versionKey: false }
);

// Indexes for the list filters and the default "newest first" sort.
incidentSchema.index({ status: 1, severity: 1 });
incidentSchema.index({ assignee: 1, status: 1 });
incidentSchema.index({ createdAt: -1 });

// Keep resolvedAt in step with status so the two can never disagree.
incidentSchema.pre('save', function setResolvedAt() {
  if (this.isNew || this.isModified('status')) {
    this.resolvedAt = this.status === 'Resolved' ? new Date() : null;
  }
});

module.exports = mongoose.model('Incident', incidentSchema);

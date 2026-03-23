const mongoose = require('mongoose');

const activityLogSchema = new mongoose.Schema({
  action: {
    type: String,
    required: true,
  },
  category: {
    type: String,
    enum: ['auth', 'display', 'message', 'system'],
    default: 'system',
  },
  details: {
    type: String,
    default: '',
  },
  performedBy: {
    uid: String,
    email: String,
  },
  targetId: {
    type: String,
    default: null,
  },
  severity: {
    type: String,
    enum: ['info', 'warning', 'error', 'success'],
    default: 'info',
  },
  timestamp: {
    type: Date,
    default: Date.now,
  },
});

// TTL index - auto-delete logs after 30 days
activityLogSchema.index({ timestamp: 1 }, { expireAfterSeconds: 2592000 });

module.exports = mongoose.model('ActivityLog', activityLogSchema);

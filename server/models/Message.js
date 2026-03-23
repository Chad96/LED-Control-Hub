const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  content: {
    type: String,
    required: true,
    trim: true,
  },
  type: {
    type: String,
    enum: ['text', 'image', 'mixed'],
    default: 'text',
  },
  style: {
    color: { type: String, default: '#00ff41' },
    backgroundColor: { type: String, default: '#000000' },
    fontSize: { type: Number, default: 32 },
    scrollSpeed: { type: Number, default: 5, min: 1, max: 10 },
    fontFamily: { type: String, default: 'monospace' },
    bold: { type: Boolean, default: false },
    blink: { type: Boolean, default: false },
  },
  targetDisplays: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Display',
  }],
  status: {
    type: String,
    enum: ['draft', 'active', 'scheduled', 'completed', 'cancelled'],
    default: 'draft',
  },
  scheduledFor: {
    type: Date,
    default: null,
  },
  sentAt: {
    type: Date,
    default: null,
  },
  expiresAt: {
    type: Date,
    default: null,
  },
  sentBy: {
    type: String, // Firebase UID
    required: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('Message', messageSchema);

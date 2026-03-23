const mongoose = require('mongoose');

const displaySchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
  },
  location: {
    type: String,
    required: true,
    trim: true,
  },
  type: {
    type: String,
    enum: ['billboard', 'petrol_price', 'info_screen', 'indoor', 'outdoor'],
    default: 'billboard',
  },
  status: {
    type: String,
    enum: ['online', 'offline', 'maintenance'],
    default: 'offline',
  },
  resolution: {
    width: { type: Number, default: 1920 },
    height: { type: Number, default: 128 },
  },
  currentMessage: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Message',
    default: null,
  },
  lastSeen: {
    type: Date,
    default: null,
  },
  createdBy: {
    type: String, // Firebase UID
    required: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
});

displaySchema.pre('save', function (next) {
  this.updatedAt = new Date();
  next();
});

module.exports = mongoose.model('Display', displaySchema);

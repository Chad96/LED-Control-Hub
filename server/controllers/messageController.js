const Message = require('../models/Message');
const Display = require('../models/Display');
const ActivityLog = require('../models/ActivityLog');

const logActivity = async (action, category, details, user, targetId = null, severity = 'info') => {
  try {
    await ActivityLog.create({
      action, category, details,
      performedBy: { uid: user.uid, email: user.email },
      targetId, severity
    });
  } catch (e) { /* silent */ }
};

// POST /api/messages/send (admin)
exports.sendMessage = async (req, res) => {
  try {
    const { content, style, targetDisplays, expiresAt } = req.body;

    if (!content || !targetDisplays?.length) {
      return res.status(400).json({ error: 'Content and target displays are required' });
    }

    const message = await Message.create({
      content,
      style: style || {},
      targetDisplays,
      status: 'active',
      sentAt: new Date(),
      expiresAt: expiresAt || null,
      sentBy: req.user.uid,
    });

    // Update displays with current message
    await Display.updateMany(
      { _id: { $in: targetDisplays } },
      { currentMessage: message._id }
    );

    await logActivity(
      'Message Sent',
      'message',
      `Message sent to ${targetDisplays.length} display(s): "${content.substring(0, 50)}..."`,
      req.user,
      message._id.toString(),
      'success'
    );

    if (req.io) {
      // Emit to specific display rooms
      targetDisplays.forEach(displayId => {
        req.io.to(`display:${displayId}`).emit('message:new', {
          displayId,
          message: {
            id: message._id,
            content: message.content,
            style: message.style,
          },
        });
      });

      req.io.emit('activity:new', {
        action: 'Message Sent',
        details: `"${content.substring(0, 40)}" → ${targetDisplays.length} display(s)`,
        severity: 'success',
        timestamp: new Date(),
      });
    }

    res.status(201).json({ success: true, data: message });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// POST /api/messages/schedule (admin)
exports.scheduleMessage = async (req, res) => {
  try {
    const { content, style, targetDisplays, scheduledFor, expiresAt } = req.body;

    if (!content || !targetDisplays?.length || !scheduledFor) {
      return res.status(400).json({ error: 'Content, target displays, and schedule time are required' });
    }

    const scheduleDate = new Date(scheduledFor);
    if (scheduleDate <= new Date()) {
      return res.status(400).json({ error: 'Schedule time must be in the future' });
    }

    const message = await Message.create({
      content,
      style: style || {},
      targetDisplays,
      status: 'scheduled',
      scheduledFor: scheduleDate,
      expiresAt: expiresAt || null,
      sentBy: req.user.uid,
    });

    await logActivity(
      'Message Scheduled',
      'message',
      `Message scheduled for ${scheduleDate.toISOString()}: "${content.substring(0, 50)}"`,
      req.user,
      message._id.toString(),
      'info'
    );

    if (req.io) {
      req.io.emit('message:scheduled', message);
      req.io.emit('activity:new', {
        action: 'Message Scheduled',
        details: `Scheduled for ${scheduleDate.toLocaleString()}`,
        severity: 'info',
        timestamp: new Date(),
      });
    }

    res.status(201).json({ success: true, data: message });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// GET /api/messages/logs
exports.getLogs = async (req, res) => {
  try {
    const { limit = 50, status, displayId } = req.query;
    const filter = {};

    if (status) filter.status = status;
    if (displayId) filter.targetDisplays = displayId;

    const messages = await Message.find(filter)
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .populate('targetDisplays', 'name location');

    res.json({ success: true, data: messages, count: messages.length });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// GET /api/messages/scheduled
exports.getScheduled = async (req, res) => {
  try {
    const messages = await Message.find({ status: 'scheduled' })
      .sort({ scheduledFor: 1 })
      .populate('targetDisplays', 'name location');

    res.json({ success: true, data: messages });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// GET /api/activity-logs
exports.getActivityLogs = async (req, res) => {
  try {
    const { limit = 50 } = req.query;
    const logs = await ActivityLog.find()
      .sort({ timestamp: -1 })
      .limit(parseInt(limit));

    res.json({ success: true, data: logs });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

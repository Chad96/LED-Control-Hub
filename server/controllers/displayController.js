const Display = require('../models/Display');
const ActivityLog = require('../models/ActivityLog');

const logActivity = async (action, category, details, user, targetId = null, severity = 'info') => {
  try {
    await ActivityLog.create({
      action, category, details,
      performedBy: { uid: user.uid, email: user.email },
      targetId, severity
    });
  } catch (e) {
    console.error('Log error:', e);
  }
};

// GET /api/displays
exports.getDisplays = async (req, res) => {
  try {
    const { search, status, type } = req.query;
    const filter = {};

    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { location: { $regex: search, $options: 'i' } },
      ];
    }
    if (status) filter.status = status;
    if (type) filter.type = type;

    const displays = await Display.find(filter).sort({ createdAt: -1 });
    res.json({ success: true, data: displays, count: displays.length });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// GET /api/displays/:id
exports.getDisplay = async (req, res) => {
  try {
    const display = await Display.findById(req.params.id);
    if (!display) return res.status(404).json({ error: 'Display not found' });
    res.json({ success: true, data: display });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// POST /api/displays (admin)
exports.createDisplay = async (req, res) => {
  try {
    const { name, location, type, status, resolution } = req.body;

    const display = await Display.create({
      name, location, type, status,
      resolution: resolution || { width: 1920, height: 128 },
      createdBy: req.user.uid,
    });

    await logActivity(
      'Display Created',
      'display',
      `New display "${name}" added at ${location}`,
      req.user,
      display._id.toString(),
      'success'
    );

    // Emit socket event
    if (req.io) {
      req.io.emit('display:created', display);
      req.io.emit('activity:new', {
        action: 'Display Created',
        details: `"${name}" added at ${location}`,
        severity: 'success',
        timestamp: new Date(),
      });
    }

    res.status(201).json({ success: true, data: display });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// PUT /api/displays/:id (admin)
exports.updateDisplay = async (req, res) => {
  try {
    const display = await Display.findByIdAndUpdate(
      req.params.id,
      { ...req.body, updatedAt: new Date() },
      { new: true, runValidators: true }
    );

    if (!display) return res.status(404).json({ error: 'Display not found' });

    await logActivity(
      'Display Updated',
      'display',
      `Display "${display.name}" updated`,
      req.user,
      display._id.toString(),
      'info'
    );

    if (req.io) {
      req.io.emit('display:updated', display);
      req.io.to(`display:${display._id}`).emit('display:statusChange', {
        displayId: display._id,
        status: display.status,
      });
    }

    res.json({ success: true, data: display });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// DELETE /api/displays/:id (admin)
exports.deleteDisplay = async (req, res) => {
  try {
    const display = await Display.findByIdAndDelete(req.params.id);
    if (!display) return res.status(404).json({ error: 'Display not found' });

    await logActivity(
      'Display Deleted',
      'display',
      `Display "${display.name}" removed`,
      req.user,
      req.params.id,
      'warning'
    );

    if (req.io) {
      req.io.emit('display:deleted', { id: req.params.id });
    }

    res.json({ success: true, message: 'Display deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// POST /api/displays/:id/ping (simulate heartbeat)
exports.pingDisplay = async (req, res) => {
  try {
    const display = await Display.findByIdAndUpdate(
      req.params.id,
      { lastSeen: new Date(), status: 'online' },
      { new: true }
    );
    if (!display) return res.status(404).json({ error: 'Display not found' });

    if (req.io) {
      req.io.emit('display:updated', display);
    }

    res.json({ success: true, data: display });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

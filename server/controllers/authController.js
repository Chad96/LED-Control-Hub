const User = require('../models/User');
const ActivityLog = require('../models/ActivityLog');

// POST /api/auth/register - called after Firebase registration to create MongoDB profile
exports.registerUser = async (req, res) => {
  try {
    const { uid, email, displayName } = req.body;

    // Check if user already exists
    let user = await User.findOne({ uid });
    if (user) {
      return res.json({ success: true, data: user });
    }

    // Create user - first user gets admin role
    const userCount = await User.countDocuments();
    const role = userCount === 0 ? 'admin' : 'user';

    user = await User.create({
      uid,
      email,
      displayName: displayName || email.split('@')[0],
      role,
    });

    await ActivityLog.create({
      action: 'User Registered',
      category: 'auth',
      details: `New ${role} account: ${email}`,
      performedBy: { uid, email },
      severity: 'success',
    });

    res.status(201).json({ success: true, data: user });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// GET /api/auth/me
exports.getMe = async (req, res) => {
  try {
    const user = await User.findOne({ uid: req.user.uid });
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({ success: true, data: user });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// GET /api/auth/users (admin only)
exports.getUsers = async (req, res) => {
  try {
    const users = await User.find().sort({ createdAt: -1 });
    res.json({ success: true, data: users });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// PUT /api/auth/users/:uid/role (admin only)
exports.updateRole = async (req, res) => {
  try {
    const { role } = req.body;
    if (!['admin', 'user'].includes(role)) {
      return res.status(400).json({ error: 'Invalid role' });
    }

    const user = await User.findOneAndUpdate(
      { uid: req.params.uid },
      { role },
      { new: true }
    );

    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({ success: true, data: user });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

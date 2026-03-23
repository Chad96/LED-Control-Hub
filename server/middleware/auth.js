const { admin } = require('../config/firebase');
const User = require('../models/User');

// Demo mode token prefix for testing without Firebase
const DEMO_TOKENS = {
  'demo-admin-token': { uid: 'demo-admin', email: 'admin@led-demo.com', role: 'admin' },
  'demo-user-token': { uid: 'demo-user', email: 'user@led-demo.com', role: 'user' },
};

const authenticateUser = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'No authorization token provided' });
    }

    const token = authHeader.split('Bearer ')[1];

    // Demo mode bypass
    if (DEMO_TOKENS[token]) {
      const demoUser = DEMO_TOKENS[token];
      req.user = demoUser;
      
      // Ensure demo user exists in DB
      await User.findOneAndUpdate(
        { uid: demoUser.uid },
        { uid: demoUser.uid, email: demoUser.email, role: demoUser.role },
        { upsert: true, new: true }
      );
      return next();
    }

    // Real Firebase verification
    let decodedToken;
    try {
      decodedToken = await admin.auth().verifyIdToken(token);
    } catch (firebaseError) {
      return res.status(401).json({ error: 'Invalid or expired token' });
    }

    const { uid, email } = decodedToken;

    // Fetch or create user in MongoDB
    let user = await User.findOne({ uid });
    if (!user) {
      user = await User.create({ uid, email, role: 'user' });
    } else {
      user.lastLogin = new Date();
      await user.save();
    }

    req.user = {
      uid: user.uid,
      email: user.email,
      role: user.role,
    };

    next();
  } catch (error) {
    console.error('Auth middleware error:', error);
    res.status(500).json({ error: 'Authentication service error' });
  }
};

const authorizeAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
};

module.exports = { authenticateUser, authorizeAdmin };

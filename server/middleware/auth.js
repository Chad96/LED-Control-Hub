const jwt = require("jsonwebtoken");
const User = require("../models/User");

// JWT secret - in production, use environment variable
const JWT_SECRET =
  process.env.JWT_SECRET || "your-super-secret-jwt-key-change-in-production";

// Demo mode token prefix for testing without JWT
const DEMO_TOKENS = {
  "demo-admin-token": {
    uid: "demo-admin",
    email: "admin@led-demo.com",
    role: "admin",
  },
  "demo-user-token": {
    uid: "demo-user",
    email: "user@led-demo.com",
    role: "user",
  },
};

const authenticateUser = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "No authorization token provided" });
    }

    const token = authHeader.split("Bearer ")[1];

    // Demo mode bypass
    if (DEMO_TOKENS[token]) {
      const demoUser = DEMO_TOKENS[token];
      req.user = demoUser;

      // Ensure demo user exists in DB
      await User.findOneAndUpdate(
        { uid: demoUser.uid },
        { uid: demoUser.uid, email: demoUser.email, role: demoUser.role },
        { upsert: true, new: true },
      );
      return next();
    }

    // JWT verification
    let decodedToken;
    try {
      decodedToken = jwt.verify(token, JWT_SECRET);
    } catch (jwtError) {
      return res.status(401).json({ error: "Invalid or expired token" });
    }

    const { uid, email } = decodedToken;

    // Fetch user from MongoDB
    let user = await User.findOne({ uid });
    if (!user) {
      return res.status(401).json({ error: "User not found" });
    }

    user.lastLogin = new Date();
    await user.save();

    req.user = { uid: user.uid, email: user.email, role: user.role };
    next();
  } catch (error) {
    console.error("Auth middleware error:", error);
    res.status(500).json({ error: "Authentication failed" });
  }
};

const authorizeAdmin = (req, res, next) => {
  if (req.user.role !== "admin") {
    return res.status(403).json({ error: "Admin access required" });
  }
  next();
};

module.exports = { authenticateUser, authorizeAdmin };

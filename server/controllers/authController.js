const jwt = require("jsonwebtoken");
const User = require("../models/User");
const ActivityLog = require("../models/ActivityLog");

// JWT secret - in production, use environment variable
const JWT_SECRET =
  process.env.JWT_SECRET || "your-super-secret-jwt-key-change-in-production";

const normalizeEmail = (email = "") => email.trim().toLowerCase();

const getConfiguredAdminEmails = () => {
  const raw = [process.env.ADMIN_EMAILS, process.env.ADMIN_EMAIL]
    .filter(Boolean)
    .join(",");
  return raw
    .split(",")
    .map((email) => normalizeEmail(email))
    .filter(Boolean);
};

const isConfiguredAdminEmail = (email) => {
  const normalized = normalizeEmail(email);
  return getConfiguredAdminEmails().includes(normalized);
};

// POST /api/auth/register - register new user with email/password
exports.registerUser = async (req, res) => {
  try {
    const { email, password, displayName } = req.body;
    const normalizedEmail = normalizeEmail(email);

    if (!normalizedEmail || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    // Check if user already exists
    let existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(400).json({ error: "User already exists" });
    }

    // Generate unique uid
    const uid = `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    // Create user - first non-demo user gets admin role, or if no admin users exist
    const adminCount = await User.countDocuments({
      role: "admin",
      uid: { $not: /^demo-/ },
    });
    const role =
      isConfiguredAdminEmail(normalizedEmail) || adminCount === 0
        ? "admin"
        : "user";

    const user = await User.create({
      uid,
      email: normalizedEmail,
      password,
      displayName: displayName || normalizedEmail.split("@")[0],
      role,
    });

    // Generate JWT token
    const token = jwt.sign({ uid: user.uid, email: user.email }, JWT_SECRET, {
      expiresIn: "7d",
    });

    await ActivityLog.create({
      action: "User Registered",
      category: "auth",
      details: `New ${role} account: ${normalizedEmail}`,
      performedBy: { uid, email: normalizedEmail },
      severity: "success",
    });

    res.status(201).json({
      success: true,
      data: {
        user: {
          uid: user.uid,
          email: user.email,
          displayName: user.displayName,
          role: user.role,
        },
        token,
      },
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// POST /api/auth/login - login with email/password
exports.loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;
    const normalizedEmail = normalizeEmail(email);

    if (!normalizedEmail || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    // Find user
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    // Check password
    const isValidPassword = await user.comparePassword(password);
    if (!isValidPassword) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    // Generate JWT token
    const token = jwt.sign({ uid: user.uid, email: user.email }, JWT_SECRET, {
      expiresIn: "7d",
    });

    // Auto-promote configured admin emails if the account already exists as a user.
    if (user.role !== "admin" && isConfiguredAdminEmail(user.email)) {
      user.role = "admin";
    }

    // Update last login
    user.lastLogin = new Date();
    await user.save();

    await ActivityLog.create({
      action: "User Login",
      category: "auth",
      details: `User logged in: ${normalizedEmail}`,
      performedBy: { uid: user.uid, email: user.email },
      severity: "info",
    });

    res.json({
      success: true,
      data: {
        user: {
          uid: user.uid,
          email: user.email,
          displayName: user.displayName,
          role: user.role,
        },
        token,
      },
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// GET /api/auth/me
exports.getMe = async (req, res) => {
  try {
    const user = await User.findOne({ uid: req.user.uid });
    if (!user) return res.status(404).json({ error: "User not found" });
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
    if (!["admin", "user"].includes(role)) {
      return res.status(400).json({ error: "Invalid role" });
    }

    const user = await User.findOneAndUpdate(
      { uid: req.params.uid },
      { role },
      { new: true },
    );

    if (!user) return res.status(404).json({ error: "User not found" });
    res.json({ success: true, data: user });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

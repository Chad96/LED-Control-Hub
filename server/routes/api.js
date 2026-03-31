const express = require("express");
const router = express.Router();
const { authenticateUser, authorizeAdmin } = require("../middleware/auth");
const displayController = require("../controllers/displayController");
const messageController = require("../controllers/messageController");
const authController = require("../controllers/authController");

// Inject socket.io into req
router.use((req, res, next) => {
  req.io = req.app.get("io");
  next();
});

// ─── AUTH ROUTES ──────────────────────────────────────────────
router.post("/auth/register", authController.registerUser);
router.post("/auth/login", authController.loginUser);
router.get("/auth/me", authenticateUser, authController.getMe);
router.get(
  "/auth/users",
  authenticateUser,
  authorizeAdmin,
  authController.getUsers,
);
router.put(
  "/auth/users/:uid/role",
  authenticateUser,
  authorizeAdmin,
  authController.updateRole,
);

// ─── DISPLAY ROUTES ───────────────────────────────────────────
router.get("/displays", authenticateUser, displayController.getDisplays);
router.get("/displays/:id", authenticateUser, displayController.getDisplay);
router.post(
  "/displays",
  authenticateUser,
  authorizeAdmin,
  displayController.createDisplay,
);
router.put(
  "/displays/:id",
  authenticateUser,
  authorizeAdmin,
  displayController.updateDisplay,
);
router.delete(
  "/displays/:id",
  authenticateUser,
  authorizeAdmin,
  displayController.deleteDisplay,
);
router.post(
  "/displays/:id/ping",
  authenticateUser,
  displayController.pingDisplay,
);

// ─── MESSAGE ROUTES ───────────────────────────────────────────
router.get("/messages/logs", authenticateUser, messageController.getLogs);
router.get(
  "/messages/scheduled",
  authenticateUser,
  messageController.getScheduled,
);
router.post(
  "/messages/send",
  authenticateUser,
  authorizeAdmin,
  messageController.sendMessage,
);
router.post(
  "/messages/schedule",
  authenticateUser,
  authorizeAdmin,
  messageController.scheduleMessage,
);

// ─── ACTIVITY ROUTES ──────────────────────────────────────────
router.get(
  "/activity-logs",
  authenticateUser,
  messageController.getActivityLogs,
);

// ─── STATS ROUTE ──────────────────────────────────────────────
const Display = require("../models/Display");
const Message = require("../models/Message");

router.get("/stats", authenticateUser, async (req, res) => {
  try {
    const [totalDisplays, activeDisplays, scheduledMessages, totalMessages] =
      await Promise.all([
        Display.countDocuments(),
        Display.countDocuments({ status: "online" }),
        Message.countDocuments({ status: "scheduled" }),
        Message.countDocuments(),
      ]);

    res.json({
      success: true,
      data: { totalDisplays, activeDisplays, scheduledMessages, totalMessages },
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;

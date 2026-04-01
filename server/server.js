require("dotenv").config();

const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");
const morgan = require("morgan");
const path = require("path");
const cron = require("node-cron");

const connectDB = require("./config/db");
const apiRoutes = require("./routes/api");
const Message = require("./models/Message");
const Display = require("./models/Display");
const ActivityLog = require("./models/ActivityLog");
const User = require("./models/User");

const app = express();
const server = http.createServer(app);

// ─── SOCKET.IO ────────────────────────────────────────────────
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
  },
});

app.set("io", io);

// ─── MIDDLEWARE ───────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(morgan("dev"));

// Serve static frontend files
app.use(express.static(path.join(__dirname, "../client")));

// ─── API ROUTES ───────────────────────────────────────────────
app.use("/api", apiRoutes);

// ─── FRONTEND ROUTES ──────────────────────────────────────────
app.get("/login", (req, res) => {
  res.sendFile(path.join(__dirname, "../client/pages/login.html"));
});
app.get("/register", (req, res) => {
  res.sendFile(path.join(__dirname, "../client/pages/register.html"));
});
app.get("/dashboard", (req, res) => {
  res.sendFile(path.join(__dirname, "../client/pages/dashboard.html"));
});
app.get("/", (req, res) => {
  res.redirect("/login");
});

// ─── SOCKET.IO ROOMS & EVENTS ────────────────────────────────
io.on("connection", (socket) => {
  console.log(`🔌 Client connected: ${socket.id}`);

  // Join a display room
  socket.on("display:join", (displayId) => {
    socket.join(`display:${displayId}`);
    console.log(`Socket ${socket.id} joined display:${displayId}`);
  });

  // Leave a display room
  socket.on("display:leave", (displayId) => {
    socket.leave(`display:${displayId}`);
  });

  // Display heartbeat from simulator
  socket.on("display:heartbeat", async (data) => {
    const { displayId } = data;
    try {
      await Display.findByIdAndUpdate(displayId, {
        lastSeen: new Date(),
        status: "online",
      });
      socket
        .to(`display:${displayId}`)
        .emit("display:alive", { displayId, timestamp: new Date() });
    } catch (e) {
      /* silent */
    }
  });

  socket.on("disconnect", () => {
    console.log(`🔌 Client disconnected: ${socket.id}`);
  });
});

// ─── SCHEDULED MESSAGE PROCESSOR ─────────────────────────────
cron.schedule("* * * * *", async () => {
  try {
    const now = new Date();
    const dueMessages = await Message.find({
      status: "scheduled",
      scheduledFor: { $lte: now },
    });

    for (const msg of dueMessages) {
      msg.status = "active";
      msg.sentAt = now;
      await msg.save();

      // Update displays
      await Display.updateMany(
        { _id: { $in: msg.targetDisplays } },
        { currentMessage: msg._id },
      );

      // Emit to display rooms
      msg.targetDisplays.forEach((displayId) => {
        io.to(`display:${displayId}`).emit("message:new", {
          displayId: displayId.toString(),
          message: {
            id: msg._id,
            content: msg.content,
            style: msg.style,
          },
        });
      });

      io.emit("activity:new", {
        action: "Scheduled Message Sent",
        details: `"${msg.content.substring(0, 40)}" delivered to ${msg.targetDisplays.length} display(s)`,
        severity: "success",
        timestamp: now,
      });

      await ActivityLog.create({
        action: "Scheduled Message Delivered",
        category: "message",
        details: `Auto-delivered: "${msg.content.substring(0, 60)}"`,
        performedBy: { uid: "system", email: "system@led" },
        severity: "success",
      });
    }

    // Expire old messages
    await Message.updateMany(
      { status: "active", expiresAt: { $lte: now } },
      { status: "completed" },
    );
  } catch (error) {
    console.error("Scheduler error:", error);
  }
});

// ─── SEED DATA ────────────────────────────────────────────────
const seedDemoData = async () => {
  const displayCount = await Display.countDocuments();
  if (displayCount > 0) return;

  console.log("🌱 Seeding demo data...");

  const displays = await Display.insertMany([
    {
      name: "Highway A1 Billboard",
      location: "N1 Highway, Johannesburg North",
      type: "billboard",
      status: "online",
      createdBy: "demo-admin",
      lastSeen: new Date(),
    },
    {
      name: "Petro Plaza Price Board",
      location: "Petro Plaza, Centurion",
      type: "petrol_price",
      status: "online",
      createdBy: "demo-admin",
      lastSeen: new Date(),
    },
    {
      name: "Sandton City Info Screen",
      location: "Sandton City Mall, Level 2",
      type: "info_screen",
      status: "online",
      createdBy: "demo-admin",
      lastSeen: new Date(),
    },
    {
      name: "OR Tambo Arrivals Board",
      location: "OR Tambo Int'l Airport, Terminal A",
      type: "info_screen",
      status: "offline",
      createdBy: "demo-admin",
    },
    {
      name: "Rosebank Outdoor Display",
      location: "Oxford Road, Rosebank",
      type: "outdoor",
      status: "maintenance",
      createdBy: "demo-admin",
    },
  ]);

  await Message.insertMany([
    {
      content: "WELCOME TO JOHANNESBURG — GATEWAY TO AFRICA 🌍",
      style: { color: "#00ff41", fontSize: 48, scrollSpeed: 4 },
      targetDisplays: [displays[0]._id],
      status: "active",
      sentAt: new Date(),
      sentBy: "demo-admin",
    },
    {
      content: "PETROL 95: R21.56 | DIESEL 50ppm: R19.78 | LPG: R11.20/kg",
      style: { color: "#ffcc00", fontSize: 36, scrollSpeed: 3 },
      targetDisplays: [displays[1]._id],
      status: "active",
      sentAt: new Date(),
      sentBy: "demo-admin",
    },
    {
      content:
        "STORE HOURS: MON-SAT 9AM-9PM | SUN 10AM-7PM | FREE WIFI AVAILABLE",
      style: { color: "#00ccff", fontSize: 28, scrollSpeed: 5 },
      targetDisplays: [displays[2]._id],
      status: "active",
      sentAt: new Date(),
      sentBy: "demo-admin",
    },
  ]);

  await ActivityLog.insertMany([
    {
      action: "System Started",
      category: "system",
      details: "LED Display Management System initialized",
      performedBy: { uid: "system", email: "system" },
      severity: "success",
    },
    {
      action: "Demo Data Loaded",
      category: "system",
      details: "5 displays and 3 messages created",
      performedBy: { uid: "system", email: "system" },
      severity: "info",
    },
  ]);

  console.log("✅ Demo data seeded");
};

const ensureConfiguredAdminAccount = async () => {
  const adminEmail = (process.env.ADMIN_EMAIL || process.env.ADMIN_EMAILS || "")
    .split(",")[0]
    .trim()
    .toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || "";

  if (!adminEmail || !adminPassword) {
    return;
  }

  let user = await User.findOne({ email: adminEmail });

  if (!user) {
    user = await User.create({
      uid: `admin_${Date.now()}`,
      email: adminEmail,
      password: adminPassword,
      displayName: adminEmail.split("@")[0],
      role: "admin",
    });
    console.log(`✅ Admin account created for ${adminEmail}`);
    return;
  }

  let changed = false;

  if (user.role !== "admin") {
    user.role = "admin";
    changed = true;
  }

  if (!user.password) {
    user.password = adminPassword;
    changed = true;
  } else {
    let matches = false;
    try {
      matches = await user.comparePassword(adminPassword);
    } catch (err) {
      matches = false;
    }
    if (!matches) {
      user.password = adminPassword;
      changed = true;
    }
  }

  if (changed) {
    await user.save();
    console.log(`✅ Admin account updated for ${adminEmail}`);
  }
};

// ─── START SERVER ─────────────────────────────────────────────
const PORT = process.env.PORT || 3000;

(async () => {
  await connectDB();
  await ensureConfiguredAdminAccount();
  await seedDemoData();

  server.listen(PORT, () => {
    console.log(`\n🚀 LED Display Management System`);
    console.log(`   Server: http://localhost:${PORT}`);
    console.log(`   Dashboard: http://localhost:${PORT}/dashboard`);
    console.log(`\n🔑 Demo Credentials:`);
    console.log(`   Admin Token: demo-admin-token`);
    console.log(`   User Token:  demo-user-token\n`);
  });
})();

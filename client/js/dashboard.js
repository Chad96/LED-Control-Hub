// ═══════════════════════════════════════════════════════════
//   LED Display Management System — Dashboard Controller
// ═══════════════════════════════════════════════════════════

// ─── AUTH GUARD ──────────────────────────────────────────────
if (!Auth.requireAuth()) throw new Error("Redirect");

// ─── STATE ───────────────────────────────────────────────────
let allDisplays = [];
let selectedColor = "#00ff41";
let selectedBg = "#000000";
let deleteTargetId = null;
let socket = null;
let activityCount = 0;

// ─── SECTION NAVIGATION ──────────────────────────────────────
const sectionTitles = {
  dashboard: "Dashboard",
  displays: "Display Management",
  simulator: "Live Simulator",
  compose: "Compose Message",
  schedule: "Scheduled Broadcasts",
  logs: "Message Logs",
  users: "Admin Users",
  activity: "Activity Log",
};

function showSection(id) {
  document
    .querySelectorAll(".section")
    .forEach((s) => s.classList.remove("active"));
  document
    .querySelectorAll(".nav-item")
    .forEach((n) => n.classList.remove("active"));

  const section = document.getElementById(`section-${id}`);
  if (section) section.classList.add("active");

  document
    .querySelectorAll(`[data-section="${id}"]`)
    .forEach((n) => n.classList.add("active"));
  document.getElementById("topbar-title").innerHTML =
    `<span>${sectionTitles[id] || id}</span>`;

  // Section-specific load
  if (id === "displays") loadDisplays();
  if (id === "simulator") loadSimulator();
  if (id === "compose") loadComposeDisplays();
  if (id === "schedule") loadScheduled();
  if (id === "logs") loadLogs();
  if (id === "users") loadUsers();
  if (id === "activity") loadActivityLogs();

  // Reset activity badge when visiting activity
  if (id === "activity") {
    activityCount = 0;
    document.getElementById("activity-badge").textContent = "0";
  }

  // Close the sidebar on mobile after navigation to free up screen space
  if (window.innerWidth <= 768) {
    closeSidebar();
  }
}

// ─── INIT ─────────────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", () => {
  setupUser();
  setupSocket();
  loadStats();
  loadDashboardDisplays();
  loadActivityWidget();
  loadSimulator();
  startClock();
  applyRoleUI();
});

// ─── USER SETUP ───────────────────────────────────────────────
function setupUser() {
  const user = Auth.user;
  if (!user) return;

  document.getElementById("user-email").textContent = user.email;
  document.getElementById("user-role").textContent = user.role?.toUpperCase();
  document.getElementById("user-avatar").textContent = user.email
    .charAt(0)
    .toUpperCase();
}

function applyRoleUI() {
  if (Auth.isAdmin()) {
    document
      .querySelectorAll(".admin-only")
      .forEach((el) => el.classList.add("visible"));
  }
}

// ─── LIVE CLOCK ───────────────────────────────────────────────
function startClock() {
  const el = document.getElementById("live-clock");
  const update = () => {
    if (el) el.textContent = new Date().toLocaleTimeString("en-ZA");
  };
  update();
  setInterval(update, 1000);
}

// ─── SOCKET.IO ────────────────────────────────────────────────
function setupSocket() {
  socket = io();

  socket.on("connect", () => {
    setSocketStatus(true);
    addActivityItem({
      action: "Socket Connected",
      details: `ID: ${socket.id}`,
      severity: "success",
      timestamp: new Date(),
    });
  });

  socket.on("disconnect", () => {
    setSocketStatus(false);
    addActivityItem({
      action: "Socket Disconnected",
      details: "Connection lost — reconnecting...",
      severity: "error",
      timestamp: new Date(),
    });
  });

  socket.on("activity:new", (data) => {
    addActivityItem(data);
    activityCount++;
    document.getElementById("activity-badge").textContent = activityCount;
  });

  socket.on("display:created", (display) => {
    allDisplays.unshift(display);
    renderDisplayGrid();
    loadSimulator();
    loadStats();
    updateDisplayBadge();
  });

  socket.on("display:updated", (display) => {
    const idx = allDisplays.findIndex((d) => d._id === display._id);
    if (idx >= 0) allDisplays[idx] = display;
    else allDisplays.unshift(display);
    renderDisplayGrid();
    renderDashboardDisplays();
    updateSimulatorStatus(display);
  });

  socket.on("display:deleted", ({ id }) => {
    allDisplays = allDisplays.filter((d) => d._id !== id);
    renderDisplayGrid();
    loadStats();
    updateDisplayBadge();
  });

  socket.on("message:scheduled", () => {
    loadStats();
    loadScheduled();
  });
}

function setSocketStatus(online) {
  const dot = document.getElementById("socket-dot");
  const text = document.getElementById("socket-status");
  if (online) {
    dot.classList.add("online");
    text.textContent = "System Online";
  } else {
    dot.classList.remove("online");
    text.textContent = "Disconnected";
  }
}

// ─── STATS ────────────────────────────────────────────────────
async function loadStats() {
  try {
    const data = await API.get("/stats");
    const { totalDisplays, activeDisplays, scheduledMessages, totalMessages } =
      data.data;
    document.getElementById("stat-total").textContent = totalDisplays;
    document.getElementById("stat-active").textContent = activeDisplays;
    document.getElementById("stat-scheduled").textContent = scheduledMessages;
    document.getElementById("stat-messages").textContent = totalMessages;
    document.getElementById("scheduled-badge").textContent = scheduledMessages;
    document.getElementById("displays-badge").textContent = totalDisplays;
  } catch (err) {
    console.error("Stats load failed:", err);
  }
}

function updateDisplayBadge() {
  document.getElementById("displays-badge").textContent = allDisplays.length;
}

// ─── DASHBOARD DISPLAYS WIDGET ────────────────────────────────
async function loadDashboardDisplays() {
  try {
    const data = await API.get("/displays");
    allDisplays = data.data;
    renderDashboardDisplays();
  } catch (err) {
    document.getElementById("dashboard-displays").innerHTML =
      `<div style="padding:20px;color:var(--red);font-size:13px">Failed to load: ${err.message}</div>`;
  }
}

function renderDashboardDisplays() {
  const container = document.getElementById("dashboard-displays");
  if (!allDisplays.length) {
    container.innerHTML = `<div class="empty-state"><p>No displays registered</p></div>`;
    return;
  }

  const rows = allDisplays
    .slice(0, 5)
    .map(
      (d) => `
    <div style="display:flex; align-items:center; justify-content:space-between; padding: 10px 16px; border-bottom: 1px solid rgba(0,255,65,0.04); transition: background 0.15s;" onmouseover="this.style.background='var(--green-faint)'" onmouseout="this.style.background='transparent'">
      <div style="display:flex; align-items:center; gap: 10px;">
        <div style="width:6px;height:6px;border-radius:50%;background:${d.status === "online" ? "var(--green)" : d.status === "maintenance" ? "var(--amber)" : "var(--red)"};box-shadow:0 0 6px currentColor;flex-shrink:0"></div>
        <div>
          <div style="font-size:13px;font-weight:600;color:var(--text-primary)">${d.name}</div>
          <div style="font-size:11px;color:var(--text-muted);font-family:var(--font-mono)">${d.location}</div>
        </div>
      </div>
      <div style="display:flex;align-items:center;gap:8px">
        ${statusBadge(d.status)}
        <span style="font-size:10px;color:var(--text-muted);font-family:var(--font-mono)">${d.type.replace("_", " ")}</span>
      </div>
    </div>
  `,
    )
    .join("");

  container.innerHTML = rows;
}

// ─── ACTIVITY WIDGET ──────────────────────────────────────────
async function loadActivityWidget() {
  try {
    const data = await API.get("/activity-logs?limit=20");
    const container = document.getElementById("activity-log-widget");
    container.innerHTML = "";
    data.data.slice(0, 10).forEach((log) => {
      addActivityItem(
        {
          action: log.action,
          details: log.details,
          severity: log.severity,
          timestamp: log.timestamp,
        },
        container,
      );
    });
  } catch (err) {
    console.error("Activity widget load failed:", err);
  }
}

function addActivityItem(data, container = null) {
  const el = document.createElement("div");
  el.className = `activity-item ${data.severity || "info"}`;
  el.innerHTML = `
    <div class="activity-dot"></div>
    <div class="activity-content">
      <div class="activity-action">${data.action}</div>
      <div class="activity-details">${data.details || ""}</div>
    </div>
    <div class="activity-time">${Time.timeOnly(data.timestamp)}</div>
  `;

  // Add to widget
  const widget = container || document.getElementById("activity-log-widget");
  if (widget) {
    widget.insertBefore(el, widget.firstChild);
    // Keep max 15 items in widget
    while (widget.children.length > 15) widget.removeChild(widget.lastChild);
  }

  // Also add to full log if visible
  const fullLog = document.getElementById("full-activity-log");
  if (fullLog && fullLog !== widget) {
    const el2 = el.cloneNode(true);
    fullLog.insertBefore(el2, fullLog.firstChild);
    while (fullLog.children.length > 100)
      fullLog.removeChild(fullLog.lastChild);
  }
}

// ─── ALL DISPLAYS ────────────────────────────────────────────
async function loadDisplays() {
  try {
    const data = await API.get("/displays");
    allDisplays = data.data;
    renderDisplayGrid();
  } catch (err) {
    Toast.error("Failed to load displays: " + err.message);
  }
}

function renderDisplayGrid() {
  const grid = document.getElementById("displays-grid");
  if (!grid) return;

  const search =
    document.getElementById("display-search")?.value.toLowerCase() || "";
  const statusFilter =
    document.getElementById("display-status-filter")?.value || "";
  const typeFilter =
    document.getElementById("display-type-filter")?.value || "";

  const filtered = allDisplays.filter((d) => {
    const matchSearch =
      !search ||
      d.name.toLowerCase().includes(search) ||
      d.location.toLowerCase().includes(search);
    const matchStatus = !statusFilter || d.status === statusFilter;
    const matchType = !typeFilter || d.type === typeFilter;
    return matchSearch && matchStatus && matchType;
  });

  if (!filtered.length) {
    grid.innerHTML = `
      <div style="grid-column: 1/-1;">
        <div class="empty-state">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1">
            <rect x="2" y="7" width="20" height="13" rx="1"/>
          </svg>
          <h3 style="font-size:16px; color:var(--text-secondary); margin-bottom:8px">No displays found</h3>
          <p>Try adjusting your search or filters.</p>
        </div>
      </div>`;
    return;
  }

  grid.innerHTML = filtered.map((d) => displayCard(d)).join("");

  // Join socket rooms for each display
  filtered.forEach((d) => {
    if (socket) socket.emit("display:join", d._id);
  });
}

function displayCard(d) {
  const typeLabels = {
    billboard: "📋 Billboard",
    petrol_price: "⛽ Petrol Board",
    info_screen: "ℹ Info Screen",
    indoor: "🏢 Indoor",
    outdoor: "🌆 Outdoor",
  };

  return `
    <div class="display-card" id="card-${d._id}">
      <div class="display-card-header">
        <div>
          <div style="font-weight:700; font-size:14px; color:var(--text-primary); margin-bottom:2px">${d.name}</div>
          <div style="font-size:11px; color:var(--text-muted); font-family:var(--font-mono)">
            📍 ${d.location}
          </div>
        </div>
        ${statusBadge(d.status)}
      </div>

      <div class="display-card-body">
        <!-- Mini LED Screen -->
        <div class="led-bezel" style="margin-bottom: 12px;">
          <div class="led-bezel-top">
            <span class="led-display-name">${typeLabels[d.type] || d.type}</span>
            <div class="led-indicator">
              <div class="led-power-dot ${d.status === "online" ? "on" : ""}"></div>
              <span style="font-size:9px;color:#444;font-family:var(--font-mono)">LED</span>
            </div>
          </div>
          <div class="led-screen" style="min-height:48px;" id="mini-screen-${d._id}">
            <div class="led-text-container">
              <div class="led-text" style="color:#${d.status === "online" ? "00ff41" : d.status === "maintenance" ? "ffb800" : "333"}; font-size:16px; animation-duration: ${d.status === "online" ? "14" : "999"}s;">
                ${d.status === "online" ? "● SYSTEM ONLINE — AWAITING BROADCAST ●" : d.status === "maintenance" ? "⚙ MAINTENANCE MODE" : "○ DISPLAY OFFLINE"}
              </div>
            </div>
          </div>
        </div>

        <div style="display:flex; justify-content:space-between; font-size:11px; color:var(--text-muted); font-family:var(--font-mono);">
          <span>Last seen: ${d.lastSeen ? Time.relative(d.lastSeen) : "Never"}</span>
          <span>ID: ${d._id.slice(-6)}</span>
        </div>
      </div>

      <div class="display-card-footer">
        <div class="admin-only visible" style="display:flex; gap:6px;">
          <button class="btn btn-outline btn-sm" onclick="editDisplay('${d._id}')">Edit</button>
          <button class="btn btn-danger btn-sm" onclick="promptDelete('${d._id}', '${d.name.replace(/'/g, "\\'")}')">Delete</button>
        </div>
        <div style="display:flex; gap:6px;">
          <button class="btn btn-sm" style="background:rgba(0,212,255,0.1);color:var(--cyan);border:1px solid rgba(0,212,255,0.2);" onclick="sendToDisplay('${d._id}', '${d.name.replace(/'/g, "\\'")}')">
            ↗ Send Message
          </button>
        </div>
      </div>
    </div>
  `;
}

function filterDisplays() {
  renderDisplayGrid();
}

// ─── SAVE DISPLAY ─────────────────────────────────────────────
async function saveDisplay() {
  const btn = document.getElementById("save-display-btn");
  const id = document.getElementById("edit-display-id").value;
  const payload = {
    name: document.getElementById("display-name").value.trim(),
    location: document.getElementById("display-location").value.trim(),
    type: document.getElementById("display-type").value,
    status: document.getElementById("display-status").value,
  };

  if (!payload.name || !payload.location) {
    Toast.warning("Please fill in all required fields.");
    return;
  }

  setLoading(btn, true, "Saving...");
  try {
    if (id) {
      await API.put(`/displays/${id}`, payload);
      Toast.success("Display updated successfully!");
    } else {
      await API.post("/displays", payload);
      Toast.success("Display created successfully!");
    }
    closeModal("modal-add-display");
    clearDisplayForm();
  } catch (err) {
    Toast.error("Failed to save display: " + err.message);
  } finally {
    setLoading(btn, false, "Save Display");
  }
}

function editDisplay(id) {
  const d = allDisplays.find((d) => d._id === id);
  if (!d) return;

  document.getElementById("edit-display-id").value = d._id;
  document.getElementById("display-name").value = d.name;
  document.getElementById("display-location").value = d.location;
  document.getElementById("display-type").value = d.type;
  document.getElementById("display-status").value = d.status;
  document.getElementById("display-modal-title").textContent = "Edit Display";

  openModal("modal-add-display");
}

function clearDisplayForm() {
  document.getElementById("edit-display-id").value = "";
  document.getElementById("display-name").value = "";
  document.getElementById("display-location").value = "";
  document.getElementById("display-type").value = "billboard";
  document.getElementById("display-status").value = "offline";
  document.getElementById("display-modal-title").textContent =
    "Add New Display";
}

// ─── DELETE DISPLAY ───────────────────────────────────────────
function promptDelete(id, name) {
  deleteTargetId = id;
  document.getElementById("delete-display-name").textContent = name;
  openModal("modal-delete");
}

async function confirmDelete() {
  if (!deleteTargetId) return;
  const btn = document.getElementById("confirm-delete-btn");
  setLoading(btn, true, "Deleting...");

  try {
    await API.delete(`/displays/${deleteTargetId}`);
    Toast.success("Display deleted.");
    closeModal("modal-delete");
    deleteTargetId = null;
  } catch (err) {
    Toast.error("Delete failed: " + err.message);
  } finally {
    setLoading(btn, false, "Delete");
  }
}

// ─── SIMULATOR ────────────────────────────────────────────────
async function loadSimulator() {
  try {
    const data = await API.get("/displays");
    allDisplays = data.data;
    renderSimulator();
  } catch (err) {
    Toast.error("Failed to load simulator: " + err.message);
  }
}

function renderSimulator() {
  const fullContainer = document.getElementById("simulator-panels");
  const dashboardContainer = document.getElementById(
    "dashboard-simulator-panels",
  );

  if (!fullContainer && !dashboardContainer) return;

  if (!allDisplays.length) {
    if (fullContainer) {
      fullContainer.innerHTML = `<div class="empty-state"><p>No displays to simulate. Add displays first.</p></div>`;
    }
    if (dashboardContainer) {
      dashboardContainer.innerHTML = `<div class="empty-state"><p>No displays to simulate. Add displays first.</p></div>`;
    }
    return;
  }

  const buildSimulatorMarkup = (displays) =>
    displays
      .map(
        (d) => `
    <div style="margin-bottom: 20px;" id="sim-${d._id}">
      <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom: 8px;">
        <div style="display:flex; align-items:center; gap: 10px;">
          <div style="width:8px;height:8px;border-radius:50%;background:${d.status === "online" ? "var(--green)" : d.status === "maintenance" ? "var(--amber)" : "var(--red)"};box-shadow:0 0 8px currentColor;${d.status === "online" ? "animation:blink 1.5s ease-in-out infinite" : ""}"></div>
          <span style="font-family:var(--font-display); font-weight:700; font-size:15px; text-transform:uppercase; letter-spacing:0.05em">${d.name}</span>
          ${statusBadge(d.status)}
        </div>
        <div style="display:flex;align-items:center;gap:8px">
          <span style="font-size:11px; color:var(--text-muted); font-family:var(--font-mono)">📍 ${d.location}</span>
          ${Auth.isAdmin() ? `<button class="btn btn-sm btn-outline" onclick="sendToDisplay('${d._id}', '${d.name.replace(/'/g, "\\'")}')">Send →</button>` : ""}
        </div>
      </div>
      <div class="led-bezel">
        <div class="led-bezel-top">
          <span class="led-display-name">${d.type.replace("_", " ").toUpperCase()} · ${d._id.slice(-8).toUpperCase()}</span>
          <div class="led-indicator">
            <div class="led-power-dot ${d.status === "online" ? "on" : ""}" id="sim-dot-${d._id}"></div>
            <span style="font-size:9px;color:#444;font-family:var(--font-mono)" id="sim-status-${d._id}">${d.status.toUpperCase()}</span>
          </div>
        </div>
        <div class="led-screen" id="sim-screen-${d._id}" style="min-height: 72px;">
          <div class="led-text-container">
            <div class="led-text" id="sim-text-${d._id}"
              style="color:#${d.status === "online" ? "00ff41" : d.status === "maintenance" ? "ffb800" : "222222"};
                     font-size: 28px;
                     animation-duration: ${d.status === "online" ? "18" : "999"}s;">
              ${
                d.status === "online"
                  ? "● LIVE ● DISPLAY ONLINE ● READY TO RECEIVE BROADCAST ● LED CONTROL HUB v2.0 ●"
                  : d.status === "maintenance"
                    ? "⚙ UNIT UNDER MAINTENANCE — SCHEDULED RESTORATION PENDING ⚙"
                    : "○ — DISPLAY OFFLINE — UNIT NOT RESPONDING — ○"
              }
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
      )
      .join("");

  if (fullContainer) {
    fullContainer.innerHTML = buildSimulatorMarkup(allDisplays);
  }

  if (dashboardContainer) {
    const dashboardDisplays = allDisplays.slice(0, 2);
    dashboardContainer.innerHTML = buildSimulatorMarkup(dashboardDisplays);
  }

  // Listen for messages on each display
  allDisplays.forEach((d) => {
    if (socket) {
      socket.emit("display:join", d._id);
      socket.off(`message:${d._id}`);
    }
  });

  // Global message handler
  if (socket) {
    socket.off("message:new");
    socket.on("message:new", ({ displayId, message }) => {
      updateSimulatorDisplay(displayId, message);
    });
  }
}

function updateSimulatorDisplay(displayId, message) {
  const textEl = document.getElementById(`sim-text-${displayId}`);
  const miniTextEl = document.querySelector(
    `#mini-screen-${displayId} .led-text`,
  );

  const speedMultiplier = 11 - (message.style?.scrollSpeed || 5);
  const duration = speedMultiplier * 4;

  if (textEl) {
    textEl.style.color = message.style?.color || "#00ff41";
    textEl.style.fontSize = (message.style?.fontSize || 28) + "px";
    textEl.style.fontWeight = message.style?.bold ? "bold" : "normal";
    textEl.style.animationDuration = duration + "s";
    textEl.textContent = ` ● ${message.content} ● `;
    textEl.style.filter = `drop-shadow(0 0 8px ${message.style?.color || "#00ff41"})`;
  }

  if (miniTextEl) {
    miniTextEl.style.color = message.style?.color || "#00ff41";
    miniTextEl.textContent = ` ● ${message.content} ● `;
    miniTextEl.style.animationDuration = duration + 2 + "s";
  }

  // Screen background
  const screen = document.getElementById(`sim-screen-${displayId}`);
  if (screen && message.style?.backgroundColor) {
    screen.style.background = message.style.backgroundColor;
  }

  Toast.success(`📡 Message delivered to display`);
}

function updateSimulatorStatus(display) {
  const dot = document.getElementById(`sim-dot-${display._id}`);
  const statusText = document.getElementById(`sim-status-${display._id}`);

  if (dot) {
    dot.className = `led-power-dot ${display.status === "online" ? "on" : ""}`;
  }
  if (statusText) {
    statusText.textContent = display.status.toUpperCase();
  }
}

// ─── COMPOSE ──────────────────────────────────────────────────
async function loadComposeDisplays() {
  try {
    const data = await API.get("/displays");
    allDisplays = data.data;
    renderDisplayCheckboxes();
  } catch (err) {
    Toast.error("Failed to load displays.");
  }
}

function renderDisplayCheckboxes() {
  const container = document.getElementById("display-checkboxes");
  if (!container) return;

  if (!allDisplays.length) {
    container.innerHTML = `<p style="color:var(--text-muted);font-size:13px">No displays available</p>`;
    return;
  }

  container.innerHTML = allDisplays
    .map(
      (d) => `
    <label style="display:flex; align-items:center; gap:10px; padding: 8px 12px; background: var(--bg-deep); border: 1px solid var(--border); border-radius: 3px; cursor: pointer; transition: all 0.2s;" onmouseover="this.style.borderColor='var(--green-dim)'" onmouseout="this.style.borderColor='var(--border)'">
      <input type="checkbox" value="${d._id}" style="accent-color: var(--green); width: 14px; height: 14px;" />
      <div style="flex:1">
        <div style="font-size:13px; font-weight:600; color:var(--text-primary)">${d.name}</div>
        <div style="font-size:11px; color:var(--text-muted); font-family:var(--font-mono)">${d.location}</div>
      </div>
      ${statusBadge(d.status)}
    </label>
  `,
    )
    .join("");
}

// Quick send to specific display
function sendToDisplay(displayId, displayName) {
  showSection("compose");
  setTimeout(() => {
    const cb = document.querySelector(
      `#display-checkboxes input[value="${displayId}"]`,
    );
    if (cb) cb.checked = true;
    document.getElementById("msg-content").focus();
    Toast.info(`Targeted: ${displayName}`);
  }, 200);
}

function getMessagePayload() {
  const content = document.getElementById("msg-content").value.trim();
  const speed = parseInt(document.getElementById("scroll-speed").value);
  const fontSize = parseInt(document.getElementById("font-size").value);
  const targetDisplays = Array.from(
    document.querySelectorAll("#display-checkboxes input:checked"),
  ).map((cb) => cb.value);

  return {
    content,
    targetDisplays,
    style: {
      color: selectedColor,
      backgroundColor: selectedBg,
      scrollSpeed: speed,
      fontSize,
    },
  };
}

async function sendMessage() {
  const payload = getMessagePayload();

  if (!payload.content) {
    Toast.warning("Message content is required.");
    return;
  }
  if (!payload.targetDisplays.length) {
    Toast.warning("Select at least one target display.");
    return;
  }

  try {
    await API.post("/messages/send", payload);
    Toast.success(
      `✅ Message sent to ${payload.targetDisplays.length} display(s)!`,
    );
    document.getElementById("msg-content").value = "";
    document
      .querySelectorAll("#display-checkboxes input")
      .forEach((cb) => (cb.checked = false));
    updatePreview();
    loadStats();
  } catch (err) {
    Toast.error("Send failed: " + err.message);
  }
}

async function scheduleMessage() {
  const payload = getMessagePayload();
  const scheduledFor = document.getElementById("schedule-datetime").value;
  const expiresAt = document.getElementById("schedule-expires").value;

  if (!payload.content) {
    Toast.warning("Message content is required.");
    return;
  }
  if (!payload.targetDisplays.length) {
    Toast.warning("Select at least one target display.");
    return;
  }
  if (!scheduledFor) {
    Toast.warning("Please select a schedule date/time.");
    return;
  }

  try {
    await API.post("/messages/schedule", {
      ...payload,
      scheduledFor,
      expiresAt: expiresAt || undefined,
    });
    Toast.success("⏰ Message scheduled successfully!");
    closeModal("modal-schedule");
    loadStats();
  } catch (err) {
    Toast.error("Schedule failed: " + err.message);
  }
}

// ─── STYLE CONTROLS ───────────────────────────────────────────
function selectColor(el) {
  document
    .querySelectorAll("#color-options .color-swatch")
    .forEach((s) => s.classList.remove("selected"));
  el.classList.add("selected");
  selectedColor = el.dataset.color;
  updatePreview();
}

function setCustomColor(color) {
  selectedColor = color;
  document
    .querySelectorAll("#color-options .color-swatch")
    .forEach((s) => s.classList.remove("selected"));
  updatePreview();
}

function selectBg(el) {
  document
    .querySelectorAll("[data-bg]")
    .forEach((s) => s.classList.remove("selected"));
  el.classList.add("selected");
  selectedBg = el.dataset.bg;
  updatePreview();
}

function updateSpeed(val) {
  document.getElementById("speed-value").textContent = val;
  updatePreview();
}

function updateFontSize(val) {
  document.getElementById("fontsize-value").textContent = val + "px";
  updatePreview();
}

function updatePreview() {
  const content =
    document.getElementById("msg-content")?.value ||
    "← Type your message above to preview";
  const speed = parseInt(document.getElementById("scroll-speed")?.value || 5);
  const fontSize = parseInt(document.getElementById("font-size")?.value || 32);
  const previewText = document.getElementById("preview-text");
  const previewScreen = document.getElementById("preview-screen");

  if (!previewText) return;

  const duration = (11 - speed) * 3;
  previewText.textContent = content
    ? ` ● ${content} ● `
    : "← Type your message above to preview";
  previewText.style.color = selectedColor;
  previewText.style.fontSize = Math.min(fontSize, 36) + "px";
  previewText.style.animationDuration = duration + "s";
  previewText.style.filter = `drop-shadow(0 0 8px ${selectedColor})`;
  if (previewScreen) previewScreen.style.background = selectedBg;
}

// ─── SCHEDULED MESSAGES ───────────────────────────────────────
async function loadScheduled() {
  const container = document.getElementById("scheduled-list");
  if (!container) return;

  try {
    const data = await API.get("/messages/scheduled");
    const msgs = data.data;

    if (!msgs.length) {
      container.innerHTML = `
        <div class="empty-state">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
          <h3 style="font-size:15px;color:var(--text-secondary)">No scheduled messages</h3>
          <p>Schedule a broadcast from the Compose page.</p>
        </div>`;
      return;
    }

    container.innerHTML = msgs
      .map(
        (m) => `
      <div style="padding: 16px 20px; border-bottom: 1px solid var(--border); display:flex; align-items:flex-start; justify-content:space-between; gap: 16px;">
        <div style="flex:1">
          <div style="font-family:var(--font-mono);font-size:14px;color:var(--green);margin-bottom:6px;">${m.content}</div>
          <div style="display:flex;gap:12px;font-size:11px;color:var(--text-muted);font-family:var(--font-mono)">
            <span>🕐 ${Time.format(m.scheduledFor)}</span>
            <span>📡 ${m.targetDisplays?.length || 0} display(s)</span>
          </div>
        </div>
        <div style="display:flex; align-items:center; gap:8px; flex-shrink:0;">
          ${statusBadge(m.status)}
          <div style="width:20px;height:20px;border-radius:2px" style="background:${m.style?.color || "#00ff41"}">
            <div style="width:100%;height:100%;border-radius:2px;background:${m.style?.color || "#00ff41"};opacity:0.8"></div>
          </div>
        </div>
      </div>
    `,
      )
      .join("");
  } catch (err) {
    container.innerHTML = `<div style="padding:20px;color:var(--red)">Failed to load: ${err.message}</div>`;
  }
}

// ─── MESSAGE LOGS ─────────────────────────────────────────────
async function loadLogs() {
  const tbody = document.getElementById("logs-table-body");
  if (!tbody) return;

  tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;padding:30px"><div class="spinner" style="margin:0 auto"></div></td></tr>`;

  try {
    const status = document.getElementById("log-status-filter")?.value || "";
    const data = await API.get(
      `/messages/logs?limit=50${status ? "&status=" + status : ""}`,
    );
    const msgs = data.data;

    if (!msgs.length) {
      tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;padding:40px;color:var(--text-muted)">No messages found</td></tr>`;
      return;
    }

    tbody.innerHTML = msgs
      .map(
        (m) => `
      <tr>
        <td>
          <div style="font-family:var(--font-mono);font-size:12px;color:var(--green);max-width:250px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"
               title="${m.content}">${m.content}</div>
        </td>
        <td>
          <div style="display:flex;align-items:center;gap:6px;">
            <div style="width:12px;height:12px;border-radius:2px;background:${m.style?.color || "#00ff41"};box-shadow:0 0 4px ${m.style?.color || "#00ff41"}"></div>
            <span style="font-size:11px;color:var(--text-muted);font-family:var(--font-mono)">spd:${m.style?.scrollSpeed || 5}</span>
          </div>
        </td>
        <td>
          <span style="font-size:12px;color:var(--text-secondary);font-family:var(--font-mono)">
            ${m.targetDisplays?.map((d) => d.name || d).join(", ") || "—"}
          </span>
        </td>
        <td>${statusBadge(m.status)}</td>
        <td style="font-size:11px;color:var(--text-muted);font-family:var(--font-mono);white-space:nowrap">
          ${Time.format(m.sentAt || m.createdAt)}
        </td>
      </tr>
    `,
      )
      .join("");
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;padding:20px;color:var(--red)">${err.message}</td></tr>`;
  }
}

// ─── ADMIN USERS ─────────────────────────────────────────────
async function loadUsers() {
  const tbody = document.getElementById("users-table-body");
  if (!tbody) return;

  if (!Auth.isAdmin()) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:20px;color:var(--red)">Admin access required.</td></tr>`;
    return;
  }

  tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:30px"><div class="spinner" style="margin:0 auto"></div></td></tr>`;

  try {
    const data = await API.get("/auth/users");
    const users = data.data || [];

    if (!users.length) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:30px;color:var(--text-muted)">No users found.</td></tr>`;
      return;
    }

    tbody.innerHTML = users
      .map((u) => {
        const selfTag = u.uid === Auth.user?.uid ? " (you)" : "";
        return `
          <tr>
            <td style="font-family:var(--font-mono);font-size:12px">${u.email}${selfTag}</td>
            <td>${u.displayName || "—"}</td>
            <td>${statusBadge(u.role === "admin" ? "active" : "draft")}<span style="margin-left:8px;text-transform:uppercase;font-size:10px;color:var(--text-secondary);font-family:var(--font-mono)">${u.role}</span></td>
            <td style="white-space:nowrap;font-size:11px;color:var(--text-muted);font-family:var(--font-mono)">${Time.format(u.createdAt)}</td>
            <td style="white-space:nowrap;font-size:11px;color:var(--text-muted);font-family:var(--font-mono)">${Time.format(u.lastLogin)}</td>
            <td>
              <select class="filter-select" onchange="changeUserRole('${u.uid}', this.value)">
                <option value="admin" ${u.role === "admin" ? "selected" : ""}>Admin</option>
                <option value="user" ${u.role === "user" ? "selected" : ""}>User</option>
              </select>
            </td>
          </tr>
        `;
      })
      .join("");
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:20px;color:var(--red)">${err.message}</td></tr>`;
  }
}

async function changeUserRole(uid, role) {
  try {
    await API.put(`/auth/users/${uid}/role`, { role });
    Toast.success(`User role updated to ${role.toUpperCase()}.`);

    if (Auth.user?.uid === uid) {
      Auth.user.role = role;
      localStorage.setItem("led_user", JSON.stringify(Auth.user));
      setupUser();
      if (role !== "admin") {
        showSection("dashboard");
      }
    }

    applyRoleUI();
    loadUsers();
  } catch (err) {
    Toast.error("Failed to update role: " + err.message);
    loadUsers();
  }
}

// ─── FULL ACTIVITY LOG ────────────────────────────────────────
async function loadActivityLogs() {
  const container = document.getElementById("full-activity-log");
  if (!container) return;

  container.innerHTML = `<div style="padding:20px;text-align:center"><div class="spinner" style="margin:0 auto"></div></div>`;

  try {
    const data = await API.get("/activity-logs?limit=100");
    container.innerHTML = "";
    data.data.forEach((log) => {
      const el = document.createElement("div");
      el.className = `activity-item ${log.severity || "info"}`;
      el.innerHTML = `
        <div class="activity-dot"></div>
        <div class="activity-content">
          <div class="activity-action">${log.action}</div>
          <div class="activity-details">${log.details || ""} ${log.performedBy?.email ? "· " + log.performedBy.email : ""}</div>
        </div>
        <div class="activity-time" style="white-space:nowrap;min-width:80px;text-align:right">${Time.format(log.timestamp)}</div>
      `;
      container.appendChild(el);
    });

    if (!data.data.length) {
      container.innerHTML = `<div class="empty-state"><p>No activity logs yet.</p></div>`;
    }
  } catch (err) {
    container.innerHTML = `<div style="padding:20px;color:var(--red)">Failed to load: ${err.message}</div>`;
  }
}

// ─── SIDEBAR TOGGLE (MOBILE) ──────────────────────────────────
function toggleSidebar(forceState) {
  const sidebar = document.getElementById("sidebar");
  const backdrop = document.getElementById("sidebar-backdrop");
  const isOpen =
    typeof forceState === "boolean"
      ? forceState
      : !sidebar.classList.contains("open");
  sidebar.classList.toggle("open", isOpen);
  backdrop.classList.toggle("active", isOpen);
}

function closeSidebar() {
  toggleSidebar(false);
}

function adaptSidebarUI() {
  const toggleBtn = document.getElementById("sidebar-toggle");
  if (!toggleBtn) return;

  if (window.innerWidth <= 768) {
    toggleBtn.style.display = "flex";
    document.querySelector(".main-content").classList.add("mobile-view");
  } else {
    toggleBtn.style.display = "none";
    document.querySelector(".main-content").classList.remove("mobile-view");
    toggleSidebar(false);
  }
}

window.addEventListener("resize", adaptSidebarUI);
window.addEventListener("load", adaptSidebarUI);

// ─── MIN-WIDTH FOR SCHEDULE DATETIME ─────────────────────────
const dtInput = document.getElementById("schedule-datetime");
if (dtInput) {
  const now = new Date();
  now.setMinutes(now.getMinutes() + 5);
  dtInput.min = now.toISOString().slice(0, 16);
}

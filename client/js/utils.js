// ═══════════════════════════════════════════════════════════
//   LED Display Management System — Shared Utilities
// ═══════════════════════════════════════════════════════════

// ═══════════════════════════════════════════════════════════
//   LED Display Management System — Shared Utilities
// ═══════════════════════════════════════════════════════════

// ─── CONFIG ─────────────────────────────────────────────────
const CONFIG = {
  API_BASE: window.location.origin + "/api",
  // Demo tokens for testing without JWT
  DEMO_ADMIN_TOKEN: "demo-admin-token",
  DEMO_USER_TOKEN: "demo-user-token",
  USE_DEMO_MODE: true, // Set false when using real JWT
};

// ─── AUTH STATE ───────────────────────────────────────────────
const Auth = {
  token: null,
  user: null,

  init() {
    this.token = localStorage.getItem("led_token");
    const userStr = localStorage.getItem("led_user");
    if (userStr) {
      try {
        this.user = JSON.parse(userStr);
      } catch (e) {
        this.clear();
      }
    }
  },

  set(token, user) {
    this.token = token;
    this.user = user;
    localStorage.setItem("led_token", token);
    localStorage.setItem("led_user", JSON.stringify(user));
  },

  clear() {
    this.token = null;
    this.user = null;
    localStorage.removeItem("led_token");
    localStorage.removeItem("led_user");
  },

  isAuthenticated() {
    return !!this.token;
  },

  isAdmin() {
    return this.user?.role === "admin";
  },

  requireAuth() {
    if (!this.isAuthenticated()) {
      window.location.href = "/login";
      return false;
    }
    return true;
  },

  requireGuest() {
    if (this.isAuthenticated()) {
      window.location.href = "/dashboard";
      return false;
    }
    return true;
  },

  logout() {
    this.clear();
    window.location.href = "/login";
  },

  // JWT-based login
  async login(email, password) {
    try {
      const response = await API.request("POST", "/auth/login", {
        email,
        password,
      });
      if (response.success) {
        this.set(response.data.token, response.data.user);
        return { success: true };
      }
    } catch (error) {
      return { success: false, error: error.message };
    }
  },

  // JWT-based register
  async register(email, password, displayName) {
    try {
      const response = await API.request("POST", "/auth/register", {
        email,
        password,
        displayName,
      });
      if (response.success) {
        this.set(response.data.token, response.data.user);
        return { success: true };
      }
    } catch (error) {
      return { success: false, error: error.message };
    }
  },

  // Demo login methods
  demoLogin(role = "user") {
    const token =
      role === "admin" ? CONFIG.DEMO_ADMIN_TOKEN : CONFIG.DEMO_USER_TOKEN;
    const user =
      role === "admin"
        ? { uid: "demo-admin", email: "admin@led-demo.com", role: "admin" }
        : { uid: "demo-user", email: "user@led-demo.com", role: "user" };
    this.set(token, user);
    window.location.href = "/dashboard";
  },
};

Auth.init();

// ─── API CLIENT ───────────────────────────────────────────────
const API = {
  async request(method, path, body = null) {
    const options = {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${Auth.token}`,
      },
    };
    if (body) options.body = JSON.stringify(body);

    const response = await fetch(`${CONFIG.API_BASE}${path}`, options);
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || `HTTP ${response.status}`);
    }

    return data;
  },

  get: (path) => API.request("GET", path),
  post: (path, body) => API.request("POST", path, body),
  put: (path, body) => API.request("PUT", path, body),
  delete: (path) => API.request("DELETE", path),
};

// ─── TOAST NOTIFICATIONS ──────────────────────────────────────
const Toast = {
  container: null,

  init() {
    this.container = document.getElementById("toast-container");
    if (!this.container) {
      this.container = document.createElement("div");
      this.container.id = "toast-container";
      document.body.appendChild(this.container);
    }
  },

  show(message, type = "info", duration = 4000) {
    if (!this.container) this.init();

    const icons = {
      success: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"></polyline></svg>`,
      error: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>`,
      warning: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>`,
      info: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>`,
    };

    const toast = document.createElement("div");
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
      <span class="toast-icon">${icons[type] || icons.info}</span>
      <span class="toast-message">${message}</span>
    `;

    this.container.appendChild(toast);

    setTimeout(() => {
      toast.classList.add("removing");
      setTimeout(() => toast.remove(), 300);
    }, duration);

    return toast;
  },

  success: (msg) => Toast.show(msg, "success"),
  error: (msg) => Toast.show(msg, "error"),
  warning: (msg) => Toast.show(msg, "warning"),
  info: (msg) => Toast.show(msg, "info"),
};

// ─── DATE/TIME HELPERS ────────────────────────────────────────
const Time = {
  format(date) {
    if (!date) return "—";
    return new Date(date).toLocaleString("en-ZA", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  },

  relative(date) {
    if (!date) return "—";
    const diff = Date.now() - new Date(date).getTime();
    const s = Math.floor(diff / 1000);
    if (s < 60) return `${s}s ago`;
    const m = Math.floor(s / 60);
    if (m < 60) return `${m}m ago`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h ago`;
    return `${Math.floor(h / 24)}d ago`;
  },

  timeOnly(date) {
    if (!date) return "—";
    return new Date(date).toLocaleTimeString("en-ZA", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  },
};

// ─── STATUS BADGE HELPER ──────────────────────────────────────
function statusBadge(status) {
  const map = {
    online: `<span class="badge badge-online"><span class="badge-dot"></span>Online</span>`,
    offline: `<span class="badge badge-offline">Offline</span>`,
    maintenance: `<span class="badge badge-maintenance">Maintenance</span>`,
    active: `<span class="badge badge-active"><span class="badge-dot"></span>Active</span>`,
    scheduled: `<span class="badge badge-scheduled">Scheduled</span>`,
    completed: `<span class="badge badge-muted">Completed</span>`,
    draft: `<span class="badge">Draft</span>`,
  };
  return map[status] || `<span class="badge">${status}</span>`;
}

// ─── LOADING HELPERS ──────────────────────────────────────────
function setLoading(btn, loading, text = "Loading...") {
  if (!btn) return;
  if (loading) {
    btn._originalText = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = `<div class="spinner" style="width:14px;height:14px"></div> ${text}`;
  } else {
    btn.disabled = false;
    btn.innerHTML = btn._originalText || text;
  }
}

// ─── MODAL HELPERS ────────────────────────────────────────────
function openModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.add("active");
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove("active");
}

// Close modal on backdrop click
document.addEventListener("click", (e) => {
  if (e.target.classList.contains("modal-overlay")) {
    e.target.classList.remove("active");
  }
});

// ─── ESCAPE KEY CLOSES MODALS ────────────────────────────────
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    document
      .querySelectorAll(".modal-overlay.active")
      .forEach((m) => m.classList.remove("active"));
  }
});

// ─── INITIALIZE COMPONENTS ────────────────────────────────────
Toast.init();

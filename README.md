# ⚡ LED Display Management System

A production-grade real-time platform for controlling LED displays — billboards, petrol price boards, and information screens. Built as a SaaS product to demonstrate real-world LED hardware integration.

---

## 🎯 Features

| Feature | Details |
|---|---|
| **Authentication** | Firebase Auth (email/password) + demo mode for instant testing |
| **Role-Based Access** | Admin vs User — admin-only create/edit/delete/send |
| **Display Management** | Full CRUD with search, filter, type classification |
| **Live Simulator** | Real-time scrolling LED screens per display (Socket.io rooms) |
| **Message Composer** | Rich style controls — color, speed, font size, background |
| **Scheduling** | Set future delivery time — auto-dispatched by cron every minute |
| **Activity Log** | Real-time system event feed with Socket.io push |
| **Stats Dashboard** | Live counters — total/online displays, scheduled/total messages |
| **REST API** | Full authenticated API with admin-gated routes |

---

## 🛠 Tech Stack

- **Frontend**: HTML5, CSS3, Vanilla JavaScript
- **Backend**: Node.js + Express
- **Database**: MongoDB + Mongoose
- **Realtime**: Socket.io
- **Auth**: Firebase Authentication + Firebase Admin SDK
- **Scheduler**: node-cron (checks every minute for due messages)

---

## 🚀 Quick Start (Demo Mode — No Firebase Required)

```bash
# 1. Clone / enter the project
cd led-display-system

# 2. Install dependencies
npm install

# 3. Copy environment config
cp .env.example .env

# 4. Edit .env — only MongoDB URI required for demo mode
#    MONGODB_URI=mongodb://localhost:27017/led_display_system

# 5. Start the server
npm run dev

# 6. Open in browser
open http://localhost:3000
```

### Demo Login Credentials

| Role  | Click on Login Page |
|-------|---------------------|
| Admin | "Admin Login" button |
| User  | "User Login" button  |

The first page automatically seeds 5 sample displays and 3 active messages.

---

## 🔥 Full Firebase Setup

### Step 1: Create Firebase Project

1. Go to [console.firebase.google.com](https://console.firebase.google.com)
2. Click **Add Project** → name it `led-display-system`
3. Enable **Authentication** → **Email/Password** sign-in method

### Step 2: Get Web SDK Config (Frontend)

1. Project Settings → General → Your Apps → **Add App** → Web
2. Copy the config object
3. Edit `client/js/utils.js`:

```js
const FIREBASE_CONFIG = {
  apiKey: "AIza...",
  authDomain: "led-display-system.firebaseapp.com",
  projectId: "led-display-system",
  storageBucket: "led-display-system.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123:web:abc123"
};
```

4. Add Firebase SDK to your HTML pages (before closing `</body>`):

```html
<script src="https://www.gstatic.com/firebasejs/10.7.1/firebase-app-compat.js"></script>
<script src="https://www.gstatic.com/firebasejs/10.7.1/firebase-auth-compat.js"></script>
<script>firebase.initializeApp(FIREBASE_CONFIG);</script>
```

### Step 3: Get Admin SDK Credentials (Backend)

1. Project Settings → **Service Accounts** → **Generate new private key**
2. Download the JSON file
3. Fill in your `.env`:

```env
FIREBASE_PROJECT_ID=led-display-system
FIREBASE_PRIVATE_KEY_ID=abc123...
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nMIIE...\n-----END PRIVATE KEY-----\n"
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-xxxxx@led-display-system.iam.gserviceaccount.com
FIREBASE_CLIENT_ID=123456789
```

### Step 4: Disable Demo Mode

In `client/js/utils.js`, set:
```js
USE_DEMO_MODE: false,
```

---

## 📁 Project Structure

```
led-display-system/
├── client/
│   ├── css/
│   │   └── main.css              # Full dark industrial theme
│   ├── js/
│   │   ├── utils.js              # Auth, API client, Toast, helpers
│   │   └── dashboard.js          # All dashboard logic + Socket.io
│   └── pages/
│       ├── login.html            # Firebase + demo login
│       ├── register.html         # Firebase registration
│       └── dashboard.html        # Full SaaS dashboard
│
├── server/
│   ├── config/
│   │   ├── firebase.js           # Firebase Admin SDK init
│   │   └── db.js                 # MongoDB connection
│   ├── controllers/
│   │   ├── authController.js     # Register, me, role management
│   │   ├── displayController.js  # CRUD + Socket emit
│   │   └── messageController.js  # Send, schedule, logs
│   ├── middleware/
│   │   └── auth.js               # authenticateUser, authorizeAdmin
│   ├── models/
│   │   ├── User.js               # uid, email, role
│   │   ├── Display.js            # name, location, type, status
│   │   ├── Message.js            # content, style, schedule, targets
│   │   └── ActivityLog.js        # All system events (30-day TTL)
│   ├── routes/
│   │   └── api.js                # All REST endpoints
│   └── server.js                 # Express + Socket.io + cron + seed
│
├── .env.example
├── package.json
└── README.md
```

---

## 🔌 API Reference

### Authentication
All requests require: `Authorization: Bearer <token>`

Demo tokens:
- `demo-admin-token` — full admin access
- `demo-user-token` — read-only access

### Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/auth/register` | Public | Create MongoDB user profile |
| GET | `/api/auth/me` | User | Get current user |
| GET | `/api/auth/users` | Admin | List all users |
| PUT | `/api/auth/users/:uid/role` | Admin | Update user role |
| GET | `/api/displays` | User | List all displays (search/filter) |
| GET | `/api/displays/:id` | User | Get single display |
| POST | `/api/displays` | **Admin** | Create display |
| PUT | `/api/displays/:id` | **Admin** | Update display |
| DELETE | `/api/displays/:id` | **Admin** | Delete display |
| POST | `/api/displays/:id/ping` | User | Update lastSeen / set online |
| POST | `/api/messages/send` | **Admin** | Send message immediately |
| POST | `/api/messages/schedule` | **Admin** | Schedule future message |
| GET | `/api/messages/logs` | User | Message history |
| GET | `/api/messages/scheduled` | User | Pending scheduled |
| GET | `/api/activity-logs` | User | System event log |
| GET | `/api/stats` | User | Dashboard statistics |

### Example: Send a Message

```bash
curl -X POST http://localhost:3000/api/messages/send \
  -H "Authorization: Bearer demo-admin-token" \
  -H "Content-Type: application/json" \
  -d '{
    "content": "PETROL 95: R22.50 | DIESEL: R20.10",
    "targetDisplays": ["<display_id>"],
    "style": {
      "color": "#ffb800",
      "backgroundColor": "#000000",
      "fontSize": 36,
      "scrollSpeed": 4
    }
  }'
```

---

## ⚡ Socket.io Events

### Client → Server
| Event | Payload | Description |
|-------|---------|-------------|
| `display:join` | `displayId` | Subscribe to display room |
| `display:leave` | `displayId` | Unsubscribe from room |
| `display:heartbeat` | `{ displayId }` | Hardware ping (sets online) |

### Server → Client
| Event | Payload | Description |
|-------|---------|-------------|
| `display:created` | Display object | New display added |
| `display:updated` | Display object | Display modified |
| `display:deleted` | `{ id }` | Display removed |
| `message:new` | `{ displayId, message }` | Message pushed to display |
| `message:scheduled` | Message object | New scheduled message |
| `activity:new` | Activity object | Real-time log entry |

---

## 🏭 Hardware Integration

For real LED hardware, your display unit should:

1. **Connect via Socket.io** client on the display hardware
2. **Join its room**: `socket.emit('display:join', displayId)`
3. **Send heartbeat** every 30s: `socket.emit('display:heartbeat', { displayId })`
4. **Listen for messages**: `socket.on('message:new', (data) => renderToLED(data.message))`

Example Arduino/Raspberry Pi pseudocode:
```python
import socketio
sio = socketio.Client()
sio.connect('http://your-server.com')
sio.emit('display:join', 'YOUR_DISPLAY_ID')

@sio.on('message:new')
def on_message(data):
    led_matrix.set_text(data['message']['content'])
    led_matrix.set_color(data['message']['style']['color'])
    led_matrix.set_speed(data['message']['style']['scrollSpeed'])
```

---

## 📦 Environment Variables

```env
# Required
MONGODB_URI=mongodb://localhost:27017/led_display_system
PORT=3000

# Firebase Admin (required for real auth, optional for demo)
FIREBASE_PROJECT_ID=
FIREBASE_PRIVATE_KEY_ID=
FIREBASE_PRIVATE_KEY=
FIREBASE_CLIENT_EMAIL=
FIREBASE_CLIENT_ID=
```

---

## 🎨 UI Theme

Industrial dark cyberpunk aesthetic:
- **Primary**: `#00ff41` (Matrix green) with glow effects
- **Amber**: `#ffb800` for warnings/petrol boards
- **Cyan**: `#00d4ff` for info/scheduled
- **Background**: Near-black (`#050508`) with subtle grid scanlines
- **Typography**: Exo 2 (display) + Rajdhani (UI) + Share Tech Mono (data)
- Scanline overlay for authentic CRT/LED hardware feel

---

*Built to impress companies building real LED hardware systems.*

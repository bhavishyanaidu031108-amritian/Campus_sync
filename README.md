# CampusConnect Backend

A beginner-friendly REST API backend for **CampusConnect**, built with Python, Flask, and Supabase. It lets organizers create campus events, lets students browse events and register for them, and enforces validation rules (valid UUIDs, positive capacity, open event status, duplicate registration prevention, and capacity limits).

---

## 1. Project Overview

```text
campus_connect/
├── backend/
│   ├── app.py                  # Flask application and all 7 API endpoints
│   ├── requirements.txt        # Pinned Python dependencies (UTF-8)
│   ├── .env.example            # Template for environment variables
│   ├── .env                    # Local secrets (NEVER committed to Git)
│   └── tests/
│       ├── __init__.py
│       ├── test_api.py         # Isolated unit tests (mocked Supabase)
│       └── test_integration.py # Read-only live Supabase tests
├── .gitignore                  # Excludes secrets, venvs, cache, logs
└── README.md                   # Project documentation
```

---

## 2. Technologies Used

- **Python 3.12** — backend runtime
- **Flask 3.1** — lightweight web framework
- **Flask-CORS** — enables Cross-Origin Resource Sharing for frontend clients
- **Supabase (`supabase-py`)** — hosted PostgreSQL database and REST API client
- **python-dotenv** — loads local environment variables from `backend/.env`
- **Gunicorn** — production WSGI server used on Render (Linux)
- **unittest** — built-in Python testing framework

---

## 3. Database Tables (Supabase)

The backend uses three existing tables in the `public` schema:

### `users`
| Column | Type | Notes |
| --- | --- | --- |
| `id` | `uuid` | Primary Key (`gen_random_uuid()`) |
| `email` | `text` | Required |
| `role` | `text` | Observed values: `organizer`, `attendee` |

### `events`
| Column | Type | Notes |
| --- | --- | --- |
| `id` | `uuid` | Primary Key (`gen_random_uuid()`) |
| `organizer_id` | `uuid` | Required Foreign Key -> `users.id` |
| `title` | `text` | Event title |
| `capacity` | `int32` | Maximum number of attendees |
| `status` | `text` | Observed values: `open`, `closed` |

### `registrations`
| Column | Type | Notes |
| --- | --- | --- |
| `id` | `uuid` | Primary Key (`gen_random_uuid()`) |
| `user_id` | `uuid` | Required Foreign Key -> `users.id` |
| `event_id` | `uuid` | Foreign Key -> `events.id` |
| `created_at` | `timestamptz` | Default `now()` |

> **Note on concurrency:** Duplicate registration and capacity checks are currently enforced in Python. If you expect high simultaneous traffic later, consider adding a database `UNIQUE (user_id, event_id)` constraint and/or an atomic PostgreSQL RPC function in Supabase.

---

## 4. API Endpoints

| Method | Endpoint | Description | Success Status |
| --- | --- | --- | --- |
| `GET` | `/` | Health check and Supabase client initialization status | `200` |
| `GET` | `/events` | Fetch all events | `200` |
| `GET` | `/event/<event_id>` | Fetch details for one event | `200` |
| `POST` | `/add-event` | Create a new event | `201` |
| `POST` | `/register-event` | Register a student for an event | `201` |
| `GET` | `/registrations` | Fetch all registrations | `200` |
| `GET` | `/student-registrations/<user_id>` | Fetch registrations for a specific student | `200` |

### Common Error Status Codes

- `400 Bad Request` — Missing field, invalid JSON, non-UUID ID, blank title, invalid capacity, or invalid status
- `404 Not Found` — Referenced user/organizer/event does not exist, or unknown endpoint
- `405 Method Not Allowed` — Wrong HTTP method for a route
- `409 Conflict` — Event is closed, event is full, or student is already registered
- `500 Internal Server Error` — Safe generic error (no secret or stack trace exposed to clients)

---

## 5. Request and Response Examples

### `GET /`
```json
{
  "status": "Server is running",
  "message": "Welcome to CampusConnect Backend!",
  "database": "Supabase client initialized",
  "supabase_initialized": true
}
```

### `GET /events`
```json
{
  "success": true,
  "total_events": 1,
  "events": [
    {
      "id": "de100000-0000-4000-8000-000000000001",
      "organizer_id": "de000000-0000-4000-8000-000000000001",
      "title": "Demo: Python Backend Workshop",
      "capacity": 20,
      "status": "open"
    }
  ]
}
```

### `GET /event/<event_id>`
```json
{
  "success": true,
  "event": {
    "id": "de100000-0000-4000-8000-000000000001",
    "organizer_id": "de000000-0000-4000-8000-000000000001",
    "title": "Demo: Python Backend Workshop",
    "capacity": 20,
    "status": "open"
  }
}
```

### `POST /add-event`
Request body:
```json
{
  "title": "Hackathon 2026",
  "capacity": 50,
  "status": "open",
  "organizer_id": "de000000-0000-4000-8000-000000000001"
}
```

Response (`201 Created`):
```json
{
  "success": true,
  "message": "Event added successfully",
  "event": {
    "id": "de100000-0000-4000-8000-000000000099",
    "organizer_id": "de000000-0000-4000-8000-000000000001",
    "title": "Hackathon 2026",
    "capacity": 50,
    "status": "open"
  }
}
```

Validation rules:
- `title`: required non-empty string
- `capacity`: required positive integer (`1` to `2147483647`; rejects booleans, floats, and numeric strings)
- `status`: required string (`"open"` or `"closed"`, normalized to lowercase)
- `organizer_id`: required valid UUID matching an existing row in `users`

### `POST /register-event`
Request body:
```json
{
  "user_id": "de000000-0000-4000-8000-000000000003",
  "event_id": "de100000-0000-4000-8000-000000000001"
}
```

Response (`201 Created`):
```json
{
  "success": true,
  "message": "Event registration successful",
  "registration": {
    "id": "de200000-0000-4000-8000-000000000099",
    "user_id": "de000000-0000-4000-8000-000000000003",
    "event_id": "de100000-0000-4000-8000-000000000001",
    "created_at": "2026-12-29T10:00:00+00:00"
  }
}
```

Validation rules:
1. Both `user_id` and `event_id` must be valid UUIDs.
2. The user must exist in `users`.
3. The event must exist in `events`.
4. The event `status` must be `"open"`.
5. The student must not already be registered for the event.
6. The number of existing registrations must be strictly less than `capacity`.

### `GET /registrations`
```json
{
  "success": true,
  "total_registrations": 1,
  "registrations": [
    {
      "id": "de200000-0000-4000-8000-000000000001",
      "user_id": "de000000-0000-4000-8000-000000000003",
      "event_id": "de100000-0000-4000-8000-000000000001",
      "created_at": "2026-12-27T07:17:48.559157+00:00"
    }
  ]
}
```

### `GET /student-registrations/<user_id>`
```json
{
  "success": true,
  "user_id": "de000000-0000-4000-8000-000000000003",
  "total_registrations": 1,
  "registrations": [
    {
      "id": "de200000-0000-4000-8000-000000000001",
      "user_id": "de000000-0000-4000-8000-000000000003",
      "event_id": "de100000-0000-4000-8000-000000000001",
      "created_at": "2026-12-27T07:17:48.559157+00:00"
    }
  ]
}
```

---

## 6. Installation Steps

From the project root (`campus_connect`):

```powershell
# 1. Activate the existing virtual environment (PowerShell)
.\venv\Scripts\Activate.ps1

# 2. Install or verify dependencies
pip install -r backend\requirements.txt

# 3. Configure environment variables (only if backend\.env does not exist yet)
Copy-Item backend\.env.example backend\.env
# Edit backend\.env with your real SUPABASE_URL and SUPABASE_KEY
```

---

## 7. How to Run Locally

```powershell
# Activate venv first if not already active
.\venv\Scripts\Activate.ps1
cd backend
python app.py
```

By default, the local development server runs on:

`http://127.0.0.1:8080`

### Why port `8080` instead of `5000`? (Windows `WinError 10013`)

On some Windows machines, listening on IPv4 ports such as `5000`, `5001`, `5050`, or `8000` fails at `socket.listen()` with:

`PermissionError: [WinError 10013] An attempt was made to access a socket in a way forbidden by its access permissions`

Diagnostics confirmed that `bind()` succeeds on those ports, while `listen()` is blocked on IPv4 (even when Windows Firewall shows no explicit block rule for Python). Both **`127.0.0.1:8080`** and IPv6 loopback **`::1:5000`** work reliably without modifying Windows networking or firewall settings.

To override the host or port in PowerShell:

```powershell
# Custom IPv4 port
$env:PORT = "8080"
python app.py

# Or IPv6 loopback on port 5000
$env:HOST = "::1"
$env:PORT = "5000"
python app.py
```

*(Note: `gunicorn` is a Linux/Unix server and is used for Render deployment, not local Windows execution.)*

---

## 8. How to Test APIs

### A. Run automated unit tests (mocked Supabase — safe, no DB writes)

```powershell
cd backend
..\venv\Scripts\python.exe -m unittest tests/test_api.py -v
```

### B. Run live read-only Supabase integration tests (no DB writes)

Requires `backend/.env` with valid Supabase credentials:

```powershell
cd backend
..\venv\Scripts\python.exe -m unittest tests/test_integration.py -v
```

### C. Quick manual test in PowerShell (with server running)

```powershell
Invoke-RestMethod http://127.0.0.1:8080/
Invoke-RestMethod http://127.0.0.1:8080/events
```

---

## 9. Supabase Configuration

1. Open your project in the [Supabase Dashboard](https://supabase.com/dashboard).
2. Go to **Project Settings -> API** (or **Data API**).
3. Copy:
   - **Project URL** -> `SUPABASE_URL`
   - **API Key** -> `SUPABASE_KEY`
4. Store them in `backend/.env` locally (never commit this file to GitHub).
5. **Security note:** If `SUPABASE_KEY` is a **secret / `service_role` key** (starts with `sb_secret_...`), it bypasses Row Level Security (RLS). Keep it strictly on the backend server (`.env` locally and Render environment variables in production). Never put it in frontend code or GitHub.

---

## 10. Render Deployment

Create a new **Web Service** on [Render](https://render.com) connected to your GitHub repository:

| Setting | Value |
| --- | --- |
| **Service Type** | Web Service |
| **Root Directory** | `backend` |
| **Build Command** | `pip install -r requirements.txt` |
| **Start Command** | `gunicorn app:app` |

Add these **Environment Variables** in Render:

- `SUPABASE_URL` — your Supabase project URL
- `SUPABASE_KEY` — your Supabase API key

Render automatically assigns `PORT` and Gunicorn binds to it using `gunicorn app:app`. Do **not** hardcode localhost URLs or ports in production settings.

---

## 11. Notes on GitHub

- `.env`, `backend/.env`, `venv/`, `venv_backup/`, `__pycache__/`, and `*.pyc` are excluded by `.gitignore`.
- `backend/.env.example` is safe to commit because it only contains placeholder values.
- Always run `git status` before committing to confirm no secrets are staged.

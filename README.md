# Campus Sync – Backend

A REST API backend for **Campus Sync**, built using Python, Flask, and Supabase. It allows organizers to create campus events, students to browse available events and register for them. The backend includes input validation, duplicate registration prevention, event capacity checks, and event status validation.

---

## 1. Project Overview

Campus Sync provides a backend service for managing campus events and student registrations.

### Project Structure

```text
campus_sync/
├── backend/
│   ├── app.py
│   ├── requirements.txt
│   ├── .env.example
│   ├── .env
│   └── tests/
│       ├── __init__.py
│       ├── test_api.py
│       └── test_integration.py
├── .gitignore
└── README.md
```

- `app.py` – Flask application containing the API endpoints.
- `requirements.txt` – Python dependencies.
- `.env.example` – Environment variable template.
- `.env` – Local configuration and secret credentials (not committed to GitHub).
- `test_api.py` – Unit tests using mocked Supabase responses.
- `test_integration.py` – Read-only integration tests with Supabase.

---

## 2. Technologies Used

| Technology | Purpose |
|---|---|
| Python 3.12 | Backend programming language |
| Flask 3.1 | REST API development |
| Flask-CORS | Cross-Origin Resource Sharing |
| Supabase | PostgreSQL database and backend services |
| python-dotenv | Environment variable management |
| Gunicorn | Production WSGI server |
| unittest | Automated testing |

---

## 3. Database Structure (Supabase)

Campus Sync uses three tables in the Supabase `public` schema.

### Users Table

| Column | Data Type | Description |
|---|---|---|
| id | UUID | Primary key |
| email | Text | User email |
| role | Text | Organizer or attendee |

### Events Table

| Column | Data Type | Description |
|---|---|---|
| id | UUID | Primary key |
| organizer_id | UUID | Foreign key referencing users.id |
| title | Text | Event title |
| capacity | Integer | Maximum attendees |
| status | Text | Open or closed |

### Registrations Table

| Column | Data Type | Description |
|---|---|---|
| id | UUID | Primary key |
| user_id | UUID | Foreign key referencing users.id |
| event_id | UUID | Foreign key referencing events.id |
| created_at | Timestamp | Registration creation time |

**Database relationships:**
- One organizer can create multiple events.
- One student can register for multiple events.
- One event can have multiple student registrations.

**Note:** Duplicate registration and capacity checks are enforced in Python. For stronger protection against simultaneous registrations, a database-level unique constraint and an atomic PostgreSQL function can be added in the future.

---

## 4. API Endpoints

The backend provides seven REST API endpoints.

| HTTP Method | Endpoint | Description | Success Code |
|---|---|---|---|
| GET | `/` | Backend health check | 200 |
| GET | `/events` | Retrieve all events | 200 |
| GET | `/event/<event_id>` | Retrieve a particular event | 200 |
| POST | `/add-event` | Create a new event | 201 |
| POST | `/register-event` | Register a student for an event | 201 |
| GET | `/registrations` | Retrieve all registrations | 200 |
| GET | `/student-registrations/<user_id>` | Retrieve a student's registrations | 200 |

### Common HTTP Error Codes

| Status Code | Meaning |
|---|---|
| 400 | Invalid or missing input |
| 404 | Requested user or event not found |
| 405 | HTTP method not allowed |
| 409 | Duplicate registration, closed event or full event |
| 500 | Internal server error |

---

## 5. API Request and Response Examples

### 5.1 Health Check

**GET /**

Example response:

```json
{
  "status": "Server is running",
  "message": "Welcome to Campus Sync Backend!",
  "database": "Supabase client initialized",
  "supabase_initialized": true
}
```

### 5.2 Get All Events

**GET /events**

Example response:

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

### 5.3 Get a Specific Event

**GET /event/<event_id>**

Example response:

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

### 5.4 Add a New Event

**POST /add-event**

Request body:

```json
{
  "title": "Hackathon 2026",
  "capacity": 50,
  "status": "open",
  "organizer_id": "de000000-0000-4000-8000-000000000001"
}
```

Expected success response: `201 Created`

Validation rules:

- Event title must not be empty.
- Capacity must be a positive integer.
- Status must be either `open` or `closed`.
- Organizer ID must be a valid UUID.
- Organizer must exist in the users table.

### 5.5 Register for an Event

**POST /register-event**

Request body:

```json
{
  "user_id": "de000000-0000-4000-8000-000000000003",
  "event_id": "de100000-0000-4000-8000-000000000001"
}
```

Validation rules:

1. User ID and event ID must be valid UUIDs.
2. The student must exist in the users table.
3. The event must exist in the events table.
4. The event must have an open status.
5. The student must not already be registered.
6. The event must have available capacity.

Expected success response: `201 Created`

### 5.6 Get All Registrations

**GET /registrations**

Returns all student event registrations from Supabase.

### 5.7 Get Student Registrations

**GET /student-registrations/<user_id>**

Returns registrations associated with a particular student.

---

## 6. Installation and Setup

### Prerequisites

- Python 3.12 or later
- Git
- Visual Studio Code
- Supabase account

### Step 1: Open the project directory

```powershell
cd campus_connect
```

### Step 2: Activate
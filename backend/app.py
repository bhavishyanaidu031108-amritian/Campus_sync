"""CampusConnect Flask Backend API connected to Supabase."""

import os
from pathlib import Path
from uuid import UUID

from dotenv import load_dotenv
from flask import Flask, jsonify, request
from flask_cors import CORS
from postgrest.exceptions import APIError
from supabase import create_client


# --------------------------------------------------
# 1. LOAD ENVIRONMENT VARIABLES & INITIALIZE SUPABASE
# --------------------------------------------------

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

SUPABASE_URL = os.getenv("SUPABASE_URL", "").strip()
SUPABASE_KEY = os.getenv("SUPABASE_KEY", "").strip()

if not SUPABASE_URL or not SUPABASE_KEY:
    raise ValueError(
        "SUPABASE_URL and SUPABASE_KEY must be set in backend/.env "
        "or as environment variables."
    )

supabase = create_client(SUPABASE_URL, SUPABASE_KEY)


# --------------------------------------------------
# 2. INITIALIZE FLASK APPLICATION
# --------------------------------------------------

app = Flask(__name__)
CORS(app)

# Allowed event statuses matching the existing database records
ALLOWED_EVENT_STATUSES = {"open", "closed"}
# PostgreSQL int32 max value for the events.capacity column
MAX_INT32 = 2_147_483_647


# --------------------------------------------------
# 3. HELPER FUNCTIONS
# --------------------------------------------------

def is_valid_uuid(value):
    """Return True if value is a valid UUID string."""
    if not isinstance(value, str):
        return False
    try:
        UUID(value.strip())
        return True
    except (ValueError, AttributeError):
        return False


def get_json_object():
    """Return request JSON body if it is a dict, otherwise None."""
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return None
    return data


def handle_api_error(error):
    """Map Supabase/PostgREST API errors to safe HTTP JSON responses."""
    code = getattr(error, "code", None)
    app.logger.warning("Supabase API error (code=%s): %s", code, getattr(error, "message", ""))

    if code == "22P02":
        return jsonify({
            "success": False,
            "message": "Invalid input format"
        }), 400

    if code == "22003":
        return jsonify({
            "success": False,
            "message": "Numeric value is out of allowed range"
        }), 400

    if code == "23503":
        return jsonify({
            "success": False,
            "message": "Referenced user or event does not exist"
        }), 404

    if code == "23505":
        return jsonify({
            "success": False,
            "message": "Duplicate record already exists"
        }), 409

    return jsonify({
        "success": False,
        "message": "Database request failed"
    }), 500


def handle_unexpected_error(error):
    """Log unexpected server errors without leaking internals to clients."""
    app.logger.exception("Unexpected server error: %s", error)
    return jsonify({
        "success": False,
        "message": "An internal server error occurred"
    }), 500


def error_response(message, status_code):
    """Build a consistent JSON error response."""
    return jsonify({
        "success": False,
        "message": message
    }), status_code


# --------------------------------------------------
# 4. GLOBAL ERROR HANDLERS
# --------------------------------------------------

@app.errorhandler(404)
def not_found(_error):
    return error_response("Endpoint not found", 404)


@app.errorhandler(405)
def method_not_allowed(_error):
    return error_response("Method not allowed", 405)


@app.errorhandler(500)
def internal_server_error(_error):
    return error_response("An internal server error occurred", 500)


# --------------------------------------------------
# 5. HOME / HEALTH ROUTE
# --------------------------------------------------

@app.route("/", methods=["GET"])
def home():
    return jsonify({
        "status": "Server is running",
        "message": "Welcome to CampusConnect Backend!",
        "database": "Supabase client initialized",
        "supabase_initialized": supabase is not None
    }), 200


# --------------------------------------------------
# 6. GET ALL EVENTS
# --------------------------------------------------

@app.route("/events", methods=["GET"])
def get_events():
    try:
        response = supabase.table("events").select("*").execute()
        events = response.data or []

        return jsonify({
            "success": True,
            "total_events": len(events),
            "events": events
        }), 200

    except APIError as e:
        return handle_api_error(e)
    except Exception as e:
        return handle_unexpected_error(e)


# --------------------------------------------------
# 7. ADD A NEW EVENT
# --------------------------------------------------

@app.route("/add-event", methods=["POST"])
def add_event():
    try:
        data = get_json_object()
        if data is None:
            return error_response("Request body must be a valid JSON object", 400)

        required_fields = ["title", "capacity", "status", "organizer_id"]
        for field in required_fields:
            if field not in data or data[field] is None or data[field] == "":
                return error_response(f"Missing required field: {field}", 400)

        # Validate title
        title = data["title"]
        if not isinstance(title, str) or not title.strip():
            return error_response("title must be a non-empty string", 400)
        title = title.strip()

        # Validate capacity (must be a true positive int32, not bool/float/string)
        raw_capacity = data["capacity"]
        if isinstance(raw_capacity, bool) or not isinstance(raw_capacity, int):
            return error_response("capacity must be a valid integer", 400)
        if raw_capacity <= 0:
            return error_response("capacity must be greater than zero", 400)
        if raw_capacity > MAX_INT32:
            return error_response(f"capacity must not exceed {MAX_INT32}", 400)

        # Validate status
        raw_status = data["status"]
        if not isinstance(raw_status, str) or not raw_status.strip():
            return error_response("status must be a non-empty string", 400)
        status = raw_status.strip().lower()
        if status not in ALLOWED_EVENT_STATUSES:
            allowed = ", ".join(sorted(ALLOWED_EVENT_STATUSES))
            return error_response(f"status must be one of: {allowed}", 400)

        # Validate organizer_id format and existence
        organizer_id = data["organizer_id"]
        if not is_valid_uuid(organizer_id):
            return error_response("organizer_id must be a valid UUID", 400)
        organizer_id = organizer_id.strip()

        organizer_response = (
            supabase.table("users")
            .select("id")
            .eq("id", organizer_id)
            .execute()
        )
        if not organizer_response.data:
            return error_response("Organizer not found", 404)

        event_data = {
            "title": title,
            "capacity": raw_capacity,
            "status": status,
            "organizer_id": organizer_id
        }

        response = supabase.table("events").insert(event_data).execute()
        created_event = response.data[0] if response.data else None

        return jsonify({
            "success": True,
            "message": "Event added successfully",
            "event": created_event
        }), 201

    except APIError as e:
        return handle_api_error(e)
    except Exception as e:
        return handle_unexpected_error(e)


# --------------------------------------------------
# 8. REGISTER FOR AN EVENT
# --------------------------------------------------

@app.route("/register-event", methods=["POST"])
def register_event():
    try:
        data = get_json_object()
        if data is None:
            return error_response("Request body must be a valid JSON object", 400)

        user_id = data.get("user_id")
        event_id = data.get("event_id")

        if user_id in (None, "") or event_id in (None, ""):
            return error_response("user_id and event_id are required", 400)

        if not is_valid_uuid(user_id):
            return error_response("user_id must be a valid UUID", 400)
        if not is_valid_uuid(event_id):
            return error_response("event_id must be a valid UUID", 400)

        user_id = user_id.strip()
        event_id = event_id.strip()

        # 1. Verify student/user exists
        user_response = (
            supabase.table("users")
            .select("id")
            .eq("id", user_id)
            .execute()
        )
        if not user_response.data:
            return error_response("Student not found", 404)

        # 2. Verify event exists
        event_response = (
            supabase.table("events")
            .select("id, capacity, status")
            .eq("id", event_id)
            .execute()
        )
        if not event_response.data:
            return error_response("Event not found", 404)

        event = event_response.data[0]

        # 3. Verify event is open for registration
        event_status = (event.get("status") or "").strip().lower()
        if event_status != "open":
            return error_response("Event is closed for registration", 409)

        # 4. Prevent duplicate registrations
        existing_registration = (
            supabase.table("registrations")
            .select("id")
            .eq("user_id", user_id)
            .eq("event_id", event_id)
            .execute()
        )
        if existing_registration.data:
            return error_response(
                "Student is already registered for this event",
                409
            )

        # 5. Enforce event capacity
        capacity = event.get("capacity")
        if capacity is not None:
            reg_count_response = (
                supabase.table("registrations")
                .select("id", count="exact")
                .eq("event_id", event_id)
                .execute()
            )
            current_count = (
                reg_count_response.count
                if reg_count_response.count is not None
                else len(reg_count_response.data or [])
            )
            if current_count >= capacity:
                return error_response("Event is already full", 409)

        # 6. Create registration
        registration_data = {
            "user_id": user_id,
            "event_id": event_id
        }
        response = (
            supabase.table("registrations")
            .insert(registration_data)
            .execute()
        )
        created_registration = response.data[0] if response.data else None

        return jsonify({
            "success": True,
            "message": "Event registration successful",
            "registration": created_registration
        }), 201

    except APIError as e:
        return handle_api_error(e)
    except Exception as e:
        return handle_unexpected_error(e)


# --------------------------------------------------
# 9. GET ALL REGISTRATIONS
# --------------------------------------------------

@app.route("/registrations", methods=["GET"])
def get_registrations():
    try:
        response = supabase.table("registrations").select("*").execute()
        registrations = response.data or []

        return jsonify({
            "success": True,
            "total_registrations": len(registrations),
            "registrations": registrations
        }), 200

    except APIError as e:
        return handle_api_error(e)
    except Exception as e:
        return handle_unexpected_error(e)


# --------------------------------------------------
# 10. GET REGISTRATIONS OF A STUDENT
# --------------------------------------------------

@app.route("/student-registrations/<user_id>", methods=["GET"])
def get_student_registrations(user_id):
    try:
        if not is_valid_uuid(user_id):
            return error_response("user_id must be a valid UUID", 400)
        user_id = user_id.strip()

        user_response = (
            supabase.table("users")
            .select("id")
            .eq("id", user_id)
            .execute()
        )
        if not user_response.data:
            return error_response("Student not found", 404)

        response = (
            supabase.table("registrations")
            .select("*")
            .eq("user_id", user_id)
            .execute()
        )
        registrations = response.data or []

        return jsonify({
            "success": True,
            "user_id": user_id,
            "total_registrations": len(registrations),
            "registrations": registrations
        }), 200

    except APIError as e:
        return handle_api_error(e)
    except Exception as e:
        return handle_unexpected_error(e)


# --------------------------------------------------
# 11. GET EVENT DETAILS
# --------------------------------------------------

@app.route("/event/<event_id>", methods=["GET"])
def get_event(event_id):
    try:
        if not is_valid_uuid(event_id):
            return error_response("event_id must be a valid UUID", 400)
        event_id = event_id.strip()

        response = (
            supabase.table("events")
            .select("*")
            .eq("id", event_id)
            .execute()
        )
        if not response.data:
            return error_response("Event not found", 404)

        return jsonify({
            "success": True,
            "event": response.data[0]
        }), 200

    except APIError as e:
        return handle_api_error(e)
    except Exception as e:
        return handle_unexpected_error(e)


# --------------------------------------------------
# 12. RUN LOCAL DEVELOPMENT SERVER
# --------------------------------------------------

if __name__ == "__main__":
    # Production on Render uses Gunicorn (`gunicorn app:app`) and assigns PORT automatically.
    # For local Windows development, port 8080 is used by default because some Windows
    # environments restrict listening on IPv4 ports 5000/8000 with WinError 10013.
    host = os.getenv("HOST", "127.0.0.1")
    port = int(os.getenv("PORT", "8080"))

    try:
        app.run(host=host, port=port, debug=False, use_reloader=False)
    except (OSError, SystemExit) as exc:
        if isinstance(exc, OSError) and getattr(exc, "winerror", None) == 10013:
            print(
                f"\nCould not listen on {host}:{port} due to Windows socket "
                "permissions (WinError 10013)."
            )
            print("Try running with a different port or IPv6 loopback, e.g.:")
            print("  $env:PORT=8080; python app.py")
            print("  $env:HOST='::1'; $env:PORT=5000; python app.py")
        raise


import os
from flask import Flask, jsonify, request
from supabase import create_client
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")

# Check Supabase credentials
if not SUPABASE_URL or not SUPABASE_KEY:
    raise ValueError(
        "Supabase credentials are missing! Check your .env file."
    )

# Connect to Supabase
supabase = create_client(SUPABASE_URL, SUPABASE_KEY)

# Create Flask application
app = Flask(__name__)


# 1. Home route
@app.route("/", methods=["GET"])
def home():
    return jsonify({
        "message": "Welcome to CampusConnect Backend!",
        "status": "Server is running",
        "database": "Supabase client initialized"
    })


# 2. Get all events
@app.route("/events", methods=["GET"])
def get_events():
    try:
        response = supabase.table("events").select("*").execute()

        return jsonify({
            "success": True,
            "events": response.data
        }), 200

    except Exception as e:
        return jsonify({
            "success": False,
            "error": str(e)
        }), 500


# 3. Add a new event
@app.route("/add-event", methods=["POST"])
def add_event():
    try:
        data = request.get_json(silent=True)

        if not data:
            return jsonify({
                "success": False,
                "message": "Please provide event details."
            }), 400

        response = supabase.table("events").insert(data).execute()

        return jsonify({
            "success": True,
            "message": "Event added successfully!",
            "event": response.data
        }), 201

    except Exception as e:
        return jsonify({
            "success": False,
            "error": str(e)
        }), 500


# 4. Register a student for an event
@app.route("/register-event", methods=["POST"])
def register_event():
    try:
        data = request.get_json(silent=True) or {}

        user_id = data.get("user_id")
        event_id = data.get("event_id")

        if not user_id or not event_id:
            return jsonify({
                "success": False,
                "message": "user_id and event_id are required."
            }), 400

        # Check whether student exists
        user = (
            supabase.table("users")
            .select("id")
            .eq("id", user_id)
            .execute()
        )

        if not user.data:
            return jsonify({
                "success": False,
                "message": "Student not found."
            }), 404

        # Check whether event exists
        event = (
            supabase.table("events")
            .select("id")
            .eq("id", event_id)
            .execute()
        )

        if not event.data:
            return jsonify({
                "success": False,
                "message": "Event not found."
            }), 404

        # Check for existing registration
        existing = (
            supabase.table("registrations")
            .select("id")
            .eq("user_id", user_id)
            .eq("event_id", event_id)
            .execute()
        )

        if existing.data:
            return jsonify({
                "success": False,
                "message": "Student is already registered for this event."
            }), 409

        # Insert registration
        response = (
            supabase.table("registrations")
            .insert({
                "user_id": user_id,
                "event_id": event_id
            })
            .execute()
        )

        return jsonify({
            "success": True,
            "message": "Registration successful!",
            "registration": response.data
        }), 201

    except Exception as e:
        return jsonify({
            "success": False,
            "error": str(e)
        }), 500


# 5. Get all registrations
@app.route("/registrations", methods=["GET"])
def get_registrations():
    try:
        response = (
            supabase.table("registrations")
            .select("*")
            .execute()
        )

        return jsonify({
            "success": True,
            "registrations": response.data
        }), 200

    except Exception as e:
        return jsonify({
            "success": False,
            "error": str(e)
        }), 500


# 6. Get registrations of a particular student
@app.route("/student-registrations/<user_id>", methods=["GET"])
def student_registrations(user_id):
    try:
        response = (
            supabase.table("registrations")
            .select("*")
            .eq("user_id", user_id)
            .execute()
        )

        return jsonify({
            "success": True,
            "user_id": user_id,
            "registrations": response.data
        }), 200

    except Exception as e:
        return jsonify({
            "success": False,
            "error": str(e)
        }), 500


# 7. Get event details using event ID
@app.route("/event/<event_id>", methods=["GET"])
def get_event(event_id):
    try:
        response = (
            supabase.table("events")
            .select("*")
            .eq("id", event_id)
            .execute()
        )

        if not response.data:
            return jsonify({
                "success": False,
                "message": "Event not found."
            }), 404

        return jsonify({
            "success": True,
            "event": response.data[0]
        }), 200

    except Exception as e:
        return jsonify({
            "success": False,
            "error": str(e)
        }), 500


# Start Flask server
if __name__ == "__main__":
    from werkzeug.serving import run_simple

    run_simple(
        hostname="127.0.0.1",
        port=0,
        application=app,
        use_reloader=False,
        use_debugger=False,
        threaded=False
        )

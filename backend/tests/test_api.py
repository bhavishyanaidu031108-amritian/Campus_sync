"""Isolated unit tests for CampusConnect Flask API using mocked Supabase.

Run from the `backend/` directory:
    python -m unittest tests/test_api.py -v
"""

import os
import sys
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from postgrest.exceptions import APIError

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

# Provide safe dummy credentials only if env vars are absent so tests can run
# in CI or environments without backend/.env.
os.environ.setdefault("SUPABASE_URL", "https://example.supabase.co")
os.environ.setdefault("SUPABASE_KEY", "test-placeholder-key")

with patch("supabase.create_client", return_value=MagicMock()):
    import app as backend_app


ORGANIZER_ID = "de000000-0000-4000-8000-000000000001"
STUDENT_ID = "de000000-0000-4000-8000-000000000003"
MISSING_UUID = "00000000-0000-4000-8000-000000000099"
EVENT_ID = "de100000-0000-4000-8000-000000000001"
REG_ID = "de200000-0000-4000-8000-000000000001"


class FakeQuery:
    """Minimal chainable fake matching supabase-py query builder calls."""

    def __init__(self, result=None, error=None):
        self._result = result
        self._error = error

    def select(self, *_args, **_kwargs):
        return self

    def insert(self, *_args, **_kwargs):
        return self

    def eq(self, *_args, **_kwargs):
        return self

    def execute(self):
        if self._error is not None:
            raise self._error
        return self._result


def make_response(data, count=None):
    return SimpleNamespace(data=data, count=count)


class CampusConnectAPITestCase(unittest.TestCase):
    def setUp(self):
        backend_app.app.config["TESTING"] = True
        self.client = backend_app.app.test_client()
        self.mock_supabase = MagicMock()
        self.patcher = patch.object(backend_app, "supabase", self.mock_supabase)
        self.patcher.start()

    def tearDown(self):
        self.patcher.stop()

    def configure_table_responses(self, responses_by_table):
        """Return sequential FakeQuery responses per table name."""
        queues = {table: list(items) for table, items in responses_by_table.items()}

        def table_side_effect(table_name):
            items = queues.get(table_name, [])
            if not items:
                raise AssertionError(f"Unexpected extra query on table '{table_name}'")
            return items.pop(0)

        self.mock_supabase.table.side_effect = table_side_effect

    # --------------------------------------------------
    # GET /
    # --------------------------------------------------

    def test_home_health_check(self):
        resp = self.client.get("/")
        self.assertEqual(resp.status_code, 200)
        body = resp.get_json()
        self.assertEqual(body["status"], "Server is running")
        self.assertIn("message", body)
        self.assertEqual(body["database"], "Supabase client initialized")
        self.assertTrue(body["supabase_initialized"])

    # --------------------------------------------------
    # GET /events
    # --------------------------------------------------

    def test_get_events_success(self):
        events = [
            {
                "id": EVENT_ID,
                "organizer_id": ORGANIZER_ID,
                "title": "Python Workshop",
                "capacity": 20,
                "status": "open",
            }
        ]
        self.configure_table_responses({"events": [FakeQuery(make_response(events))]})

        resp = self.client.get("/events")
        self.assertEqual(resp.status_code, 200)
        body = resp.get_json()
        self.assertTrue(body["success"])
        self.assertEqual(body["total_events"], 1)
        self.assertEqual(body["events"], events)

    def test_get_events_empty(self):
        self.configure_table_responses({"events": [FakeQuery(make_response([]))]})
        resp = self.client.get("/events")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.get_json(), {"success": True, "total_events": 0, "events": []})

    def test_get_events_unexpected_error_does_not_leak_details(self):
        self.configure_table_responses(
            {"events": [FakeQuery(error=RuntimeError("secret-db-connection-string"))]}
        )
        resp = self.client.get("/events")
        self.assertEqual(resp.status_code, 500)
        body = resp.get_json()
        self.assertFalse(body["success"])
        self.assertNotIn("secret-db-connection-string", str(body))

    # --------------------------------------------------
    # POST /add-event
    # --------------------------------------------------

    def test_add_event_success(self):
        created = {
            "id": EVENT_ID,
            "organizer_id": ORGANIZER_ID,
            "title": "Hackathon 2026",
            "capacity": 50,
            "status": "open",
        }
        self.configure_table_responses({
            "users": [FakeQuery(make_response([{"id": ORGANIZER_ID}]))],
            "events": [FakeQuery(make_response([created]))],
        })

        resp = self.client.post(
            "/add-event",
            json={
                "title": "  Hackathon 2026  ",
                "capacity": 50,
                "status": "OPEN",
                "organizer_id": ORGANIZER_ID,
            },
        )
        self.assertEqual(resp.status_code, 201)
        body = resp.get_json()
        self.assertTrue(body["success"])
        self.assertEqual(body["event"], created)

    def test_add_event_invalid_json_body(self):
        for payload in ([1, 2, 3], "not-an-object", 42):
            resp = self.client.post("/add-event", json=payload)
            self.assertEqual(resp.status_code, 400)
            self.assertFalse(resp.get_json()["success"])

        resp = self.client.post("/add-event", data="{bad json", content_type="application/json")
        self.assertEqual(resp.status_code, 400)

    def test_add_event_missing_required_fields(self):
        base = {
            "title": "Tech Talk",
            "capacity": 10,
            "status": "open",
            "organizer_id": ORGANIZER_ID,
        }
        for field in base:
            payload = {k: v for k, v in base.items() if k != field}
            resp = self.client.post("/add-event", json=payload)
            self.assertEqual(resp.status_code, 400, f"Expected 400 when missing {field}")
            self.assertIn(field, resp.get_json()["message"])

    def test_add_event_invalid_title(self):
        for bad_title in ("   ", 123, True, ["Title"]):
            resp = self.client.post(
                "/add-event",
                json={
                    "title": bad_title,
                    "capacity": 10,
                    "status": "open",
                    "organizer_id": ORGANIZER_ID,
                },
            )
            self.assertEqual(resp.status_code, 400, f"Failed for title={bad_title!r}")

    def test_add_event_invalid_capacity(self):
        for bad_cap in (0, -5, "10", 12.5, True, False, 2_147_483_648):
            resp = self.client.post(
                "/add-event",
                json={
                    "title": "Tech Talk",
                    "capacity": bad_cap,
                    "status": "open",
                    "organizer_id": ORGANIZER_ID,
                },
            )
            self.assertEqual(resp.status_code, 400, f"Failed for capacity={bad_cap!r}")

    def test_add_event_invalid_status(self):
        for bad_status in ("pending", "cancelled", "   ", 1):
            resp = self.client.post(
                "/add-event",
                json={
                    "title": "Tech Talk",
                    "capacity": 10,
                    "status": bad_status,
                    "organizer_id": ORGANIZER_ID,
                },
            )
            self.assertEqual(resp.status_code, 400, f"Failed for status={bad_status!r}")

    def test_add_event_invalid_organizer_id(self):
        resp = self.client.post(
            "/add-event",
            json={
                "title": "Tech Talk",
                "capacity": 10,
                "status": "open",
                "organizer_id": "not-a-uuid",
            },
        )
        self.assertEqual(resp.status_code, 400)
        self.assertIn("UUID", resp.get_json()["message"])

    def test_add_event_organizer_not_found(self):
        self.configure_table_responses({"users": [FakeQuery(make_response([]))]})
        resp = self.client.post(
            "/add-event",
            json={
                "title": "Tech Talk",
                "capacity": 10,
                "status": "open",
                "organizer_id": MISSING_UUID,
            },
        )
        self.assertEqual(resp.status_code, 404)
        self.assertEqual(resp.get_json()["message"], "Organizer not found")

    def test_add_event_api_error_fk_violation(self):
        self.configure_table_responses({
            "users": [FakeQuery(make_response([{"id": ORGANIZER_ID}]))],
            "events": [FakeQuery(error=APIError({"code": "23503", "message": "fk violation"}))],
        })
        resp = self.client.post(
            "/add-event",
            json={
                "title": "Tech Talk",
                "capacity": 10,
                "status": "open",
                "organizer_id": ORGANIZER_ID,
            },
        )
        self.assertEqual(resp.status_code, 404)

    # --------------------------------------------------
    # POST /register-event
    # --------------------------------------------------

    def test_register_event_success(self):
        created_reg = {
            "id": REG_ID,
            "user_id": STUDENT_ID,
            "event_id": EVENT_ID,
            "created_at": "2026-12-29T10:00:00+00:00",
        }
        self.configure_table_responses({
            "users": [FakeQuery(make_response([{"id": STUDENT_ID}]))],
            "events": [FakeQuery(make_response([{"id": EVENT_ID, "capacity": 10, "status": "open"}]))],
            "registrations": [
                FakeQuery(make_response([])),             # duplicate check
                FakeQuery(make_response([], count=5)),    # capacity count check
                FakeQuery(make_response([created_reg])),  # insert
            ],
        })

        resp = self.client.post(
            "/register-event",
            json={"user_id": STUDENT_ID, "event_id": EVENT_ID},
        )
        self.assertEqual(resp.status_code, 201)
        body = resp.get_json()
        self.assertTrue(body["success"])
        self.assertEqual(body["registration"], created_reg)

    def test_register_event_missing_or_invalid_ids(self):
        for payload in (
            {},
            {"user_id": STUDENT_ID},
            {"event_id": EVENT_ID},
            {"user_id": "bad", "event_id": EVENT_ID},
            {"user_id": STUDENT_ID, "event_id": "bad"},
        ):
            resp = self.client.post("/register-event", json=payload)
            self.assertEqual(resp.status_code, 400, f"Failed for payload={payload!r}")

    def test_register_event_user_not_found(self):
        self.configure_table_responses({"users": [FakeQuery(make_response([]))]})
        resp = self.client.post(
            "/register-event",
            json={"user_id": MISSING_UUID, "event_id": EVENT_ID},
        )
        self.assertEqual(resp.status_code, 404)
        self.assertEqual(resp.get_json()["message"], "Student not found")

    def test_register_event_event_not_found(self):
        self.configure_table_responses({
            "users": [FakeQuery(make_response([{"id": STUDENT_ID}]))],
            "events": [FakeQuery(make_response([]))],
        })
        resp = self.client.post(
            "/register-event",
            json={"user_id": STUDENT_ID, "event_id": MISSING_UUID},
        )
        self.assertEqual(resp.status_code, 404)
        self.assertEqual(resp.get_json()["message"], "Event not found")

    def test_register_event_closed_event(self):
        self.configure_table_responses({
            "users": [FakeQuery(make_response([{"id": STUDENT_ID}]))],
            "events": [FakeQuery(make_response([{"id": EVENT_ID, "capacity": 10, "status": "closed"}]))],
        })
        resp = self.client.post(
            "/register-event",
            json={"user_id": STUDENT_ID, "event_id": EVENT_ID},
        )
        self.assertEqual(resp.status_code, 409)
        self.assertEqual(resp.get_json()["message"], "Event is closed for registration")

    def test_register_event_duplicate_registration(self):
        self.configure_table_responses({
            "users": [FakeQuery(make_response([{"id": STUDENT_ID}]))],
            "events": [FakeQuery(make_response([{"id": EVENT_ID, "capacity": 10, "status": "open"}]))],
            "registrations": [FakeQuery(make_response([{"id": REG_ID}]))],
        })
        resp = self.client.post(
            "/register-event",
            json={"user_id": STUDENT_ID, "event_id": EVENT_ID},
        )
        self.assertEqual(resp.status_code, 409)
        self.assertIn("already registered", resp.get_json()["message"])

    def test_register_event_full_event(self):
        self.configure_table_responses({
            "users": [FakeQuery(make_response([{"id": STUDENT_ID}]))],
            "events": [FakeQuery(make_response([{"id": EVENT_ID, "capacity": 2, "status": "open"}]))],
            "registrations": [
                FakeQuery(make_response([])),          # not duplicate
                FakeQuery(make_response([], count=2)), # already full
            ],
        })
        resp = self.client.post(
            "/register-event",
            json={"user_id": STUDENT_ID, "event_id": EVENT_ID},
        )
        self.assertEqual(resp.status_code, 409)
        self.assertEqual(resp.get_json()["message"], "Event is already full")

    def test_register_event_api_error_unique_violation(self):
        self.configure_table_responses({
            "users": [FakeQuery(make_response([{"id": STUDENT_ID}]))],
            "events": [FakeQuery(make_response([{"id": EVENT_ID, "capacity": 10, "status": "open"}]))],
            "registrations": [
                FakeQuery(make_response([])),
                FakeQuery(make_response([], count=0)),
                FakeQuery(error=APIError({"code": "23505", "message": "duplicate key"})),
            ],
        })
        resp = self.client.post(
            "/register-event",
            json={"user_id": STUDENT_ID, "event_id": EVENT_ID},
        )
        self.assertEqual(resp.status_code, 409)

    # --------------------------------------------------
    # GET /registrations
    # --------------------------------------------------

    def test_get_registrations_success(self):
        regs = [{"id": REG_ID, "user_id": STUDENT_ID, "event_id": EVENT_ID}]
        self.configure_table_responses({"registrations": [FakeQuery(make_response(regs))]})

        resp = self.client.get("/registrations")
        self.assertEqual(resp.status_code, 200)
        body = resp.get_json()
        self.assertTrue(body["success"])
        self.assertEqual(body["total_registrations"], 1)
        self.assertEqual(body["registrations"], regs)

    def test_get_registrations_api_error(self):
        self.configure_table_responses({
            "registrations": [FakeQuery(error=APIError({"code": "PGRST000", "message": "boom"}))]
        })
        resp = self.client.get("/registrations")
        self.assertEqual(resp.status_code, 500)
        self.assertFalse(resp.get_json()["success"])

    # --------------------------------------------------
    # GET /student-registrations/<user_id>
    # --------------------------------------------------

    def test_get_student_registrations_success(self):
        regs = [{"id": REG_ID, "user_id": STUDENT_ID, "event_id": EVENT_ID}]
        self.configure_table_responses({
            "users": [FakeQuery(make_response([{"id": STUDENT_ID}]))],
            "registrations": [FakeQuery(make_response(regs))],
        })

        resp = self.client.get(f"/student-registrations/{STUDENT_ID}")
        self.assertEqual(resp.status_code, 200)
        body = resp.get_json()
        self.assertTrue(body["success"])
        self.assertEqual(body["user_id"], STUDENT_ID)
        self.assertEqual(body["total_registrations"], 1)
        self.assertEqual(body["registrations"], regs)

    def test_get_student_registrations_empty_for_existing_user(self):
        self.configure_table_responses({
            "users": [FakeQuery(make_response([{"id": STUDENT_ID}]))],
            "registrations": [FakeQuery(make_response([]))],
        })
        resp = self.client.get(f"/student-registrations/{STUDENT_ID}")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.get_json()["total_registrations"], 0)

    def test_get_student_registrations_invalid_uuid(self):
        resp = self.client.get("/student-registrations/not-a-uuid")
        self.assertEqual(resp.status_code, 400)
        self.assertIn("UUID", resp.get_json()["message"])

    def test_get_student_registrations_user_not_found(self):
        self.configure_table_responses({"users": [FakeQuery(make_response([]))]})
        resp = self.client.get(f"/student-registrations/{MISSING_UUID}")
        self.assertEqual(resp.status_code, 404)
        self.assertEqual(resp.get_json()["message"], "Student not found")

    # --------------------------------------------------
    # GET /event/<event_id>
    # --------------------------------------------------

    def test_get_event_success(self):
        event = {
            "id": EVENT_ID,
            "organizer_id": ORGANIZER_ID,
            "title": "Python Workshop",
            "capacity": 20,
            "status": "open",
        }
        self.configure_table_responses({"events": [FakeQuery(make_response([event]))]})

        resp = self.client.get(f"/event/{EVENT_ID}")
        self.assertEqual(resp.status_code, 200)
        body = resp.get_json()
        self.assertTrue(body["success"])
        self.assertEqual(body["event"], event)

    def test_get_event_invalid_uuid(self):
        resp = self.client.get("/event/not-a-uuid")
        self.assertEqual(resp.status_code, 400)
        self.assertIn("UUID", resp.get_json()["message"])

    def test_get_event_not_found(self):
        self.configure_table_responses({"events": [FakeQuery(make_response([]))]})
        resp = self.client.get(f"/event/{MISSING_UUID}")
        self.assertEqual(resp.status_code, 404)
        self.assertEqual(resp.get_json()["message"], "Event not found")

    # --------------------------------------------------
    # Global error handlers
    # --------------------------------------------------

    def test_unknown_route_returns_json_404(self):
        resp = self.client.get("/does-not-exist")
        self.assertEqual(resp.status_code, 404)
        self.assertEqual(resp.get_json(), {"success": False, "message": "Endpoint not found"})

    def test_wrong_method_returns_json_405(self):
        resp = self.client.delete("/events")
        self.assertEqual(resp.status_code, 405)
        self.assertEqual(resp.get_json(), {"success": False, "message": "Method not allowed"})


if __name__ == "__main__":
    unittest.main()

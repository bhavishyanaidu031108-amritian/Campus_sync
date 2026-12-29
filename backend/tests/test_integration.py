"""Read-only integration tests against the live Supabase database.

These tests NEVER insert, update, or delete any rows in Supabase.
Run from the `backend/` directory:
    python -m unittest tests/test_integration.py -v
"""

import os
import sys
import unittest
from collections import Counter
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BACKEND_DIR / ".env")

HAS_SUPABASE_ENV = bool(os.getenv("SUPABASE_URL") and os.getenv("SUPABASE_KEY"))

if HAS_SUPABASE_ENV:
    if str(BACKEND_DIR) not in sys.path:
        sys.path.insert(0, str(BACKEND_DIR))
    import app as backend_app


MISSING_UUID = "00000000-0000-4000-8000-000000000099"


@unittest.skipUnless(HAS_SUPABASE_ENV, "SUPABASE_URL and SUPABASE_KEY are not configured")
class CampusConnectLiveReadOnlyTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        backend_app.app.config["TESTING"] = True
        cls.client = backend_app.app.test_client()

        events_resp = cls.client.get("/events")
        assert events_resp.status_code == 200
        cls.events = events_resp.get_json()["events"]

        regs_resp = cls.client.get("/registrations")
        assert regs_resp.status_code == 200
        cls.registrations = regs_resp.get_json()["registrations"]

        cls.reg_counts = Counter(r["event_id"] for r in cls.registrations)
        cls.users = backend_app.supabase.table("users").select("id, role").execute().data or []

    def test_home(self):
        resp = self.client.get("/")
        self.assertEqual(resp.status_code, 200)
        self.assertTrue(resp.get_json()["supabase_initialized"])

    def test_events_schema_and_count(self):
        self.assertGreater(len(self.events), 0)
        sample = self.events[0]
        for key in ("id", "organizer_id", "title", "capacity", "status"):
            self.assertIn(key, sample)

    def test_get_single_event_and_errors(self):
        event_id = self.events[0]["id"]
        ok = self.client.get(f"/event/{event_id}")
        self.assertEqual(ok.status_code, 200)
        self.assertEqual(ok.get_json()["event"]["id"], event_id)

        not_found = self.client.get(f"/event/{MISSING_UUID}")
        self.assertEqual(not_found.status_code, 404)

        bad_id = self.client.get("/event/invalid-id")
        self.assertEqual(bad_id.status_code, 400)

    def test_get_registrations_and_student_registrations(self):
        self.assertGreater(len(self.registrations), 0)
        user_id = self.registrations[0]["user_id"]

        ok = self.client.get(f"/student-registrations/{user_id}")
        self.assertEqual(ok.status_code, 200)
        self.assertGreater(ok.get_json()["total_registrations"], 0)

        not_found = self.client.get(f"/student-registrations/{MISSING_UUID}")
        self.assertEqual(not_found.status_code, 404)

        bad_id = self.client.get("/student-registrations/invalid-id")
        self.assertEqual(bad_id.status_code, 400)

    def test_register_event_rejects_duplicate_closed_and_full_without_inserting(self):
        # 1. Duplicate registration (409)
        existing = self.registrations[0]
        dup_event = next(e for e in self.events if e["id"] == existing["event_id"])
        if dup_event["status"] == "open":
            resp = self.client.post(
                "/register-event",
                json={"user_id": existing["user_id"], "event_id": existing["event_id"]},
            )
            self.assertEqual(resp.status_code, 409)
            self.assertIn("already registered", resp.get_json()["message"])

        # 2. Closed event (409)
        closed_events = [e for e in self.events if (e.get("status") or "").lower() == "closed"]
        if closed_events:
            resp = self.client.post(
                "/register-event",
                json={"user_id": self.users[0]["id"], "event_id": closed_events[0]["id"]},
            )
            self.assertEqual(resp.status_code, 409)
            self.assertEqual(resp.get_json()["message"], "Event is closed for registration")

        # 3. Full open event with an unregistered user (409)
        full_open = [
            e for e in self.events
            if (e.get("status") or "").lower() == "open"
            and e.get("capacity") is not None
            and self.reg_counts.get(e["id"], 0) >= e["capacity"]
        ]
        if full_open:
            full_event = full_open[0]
            registered_users = {
                r["user_id"] for r in self.registrations if r["event_id"] == full_event["id"]
            }
            unregistered_user = next(
                (u for u in self.users if u["id"] not in registered_users), None
            )
            if unregistered_user:
                resp = self.client.post(
                    "/register-event",
                    json={"user_id": unregistered_user["id"], "event_id": full_event["id"]},
                )
                self.assertEqual(resp.status_code, 409)
                self.assertEqual(resp.get_json()["message"], "Event is already full")

    def test_register_and_add_event_reject_invalid_inputs_without_inserting(self):
        # Missing user on register
        resp = self.client.post(
            "/register-event",
            json={"user_id": MISSING_UUID, "event_id": self.events[0]["id"]},
        )
        self.assertEqual(resp.status_code, 404)

        # Missing organizer on add-event
        resp = self.client.post(
            "/add-event",
            json={
                "title": "Should Not Be Created",
                "capacity": 10,
                "status": "open",
                "organizer_id": MISSING_UUID,
            },
        )
        self.assertEqual(resp.status_code, 404)

        # Invalid capacity on add-event
        resp = self.client.post(
            "/add-event",
            json={
                "title": "Should Not Be Created",
                "capacity": -5,
                "status": "open",
                "organizer_id": self.users[0]["id"],
            },
        )
        self.assertEqual(resp.status_code, 400)


if __name__ == "__main__":
    unittest.main()

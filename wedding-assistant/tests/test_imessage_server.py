"""Tests for the iMessage MCP server. Run with: python3 -m unittest discover -s tests"""

import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SERVER = Path(__file__).resolve().parent.parent / "servers" / "imessage_server.py"
sys.path.insert(0, str(SERVER.parent))

import imessage_server as srv  # noqa: E402


class ServerTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        os.environ["WEDDING_ASSISTANT_HOME"] = self.tmp.name
        os.environ["WEDDING_ASSISTANT_DRY_RUN"] = "1"
        os.environ.pop("WEDDING_ASSISTANT_COUNTRY_CODE", None)

    def tearDown(self):
        self.tmp.cleanup()

    def guests(self):
        return [
            {"Name": "Alice Smith", "Phone": "(555) 123-4567", "Table": "4"},
            {"Name": "Bob Jones", "Phone": "555.123.4567", "Table": "5"},  # duplicate number
            {"Name": "Carol King", "Phone": "12", "Table": "6"},  # invalid
            {"Name": "Dan Wu", "Phone": "5559876543.0"},  # Sheets float, missing table
            {"Name": "Eve Park", "Phone": "+44 7700 900123", "Table": "1"},
        ]

    def test_normalize_handle(self):
        self.assertEqual(srv.normalize_handle("(555) 123-4567"), "+15551234567")
        self.assertEqual(srv.normalize_handle("1-555-123-4567"), "+15551234567")
        self.assertEqual(srv.normalize_handle("+44 7700 900123"), "+447700900123")
        self.assertEqual(srv.normalize_handle("5551234567.0"), "+15551234567")
        self.assertEqual(srv.normalize_handle("Me@iCloud.com"), "me@icloud.com")
        self.assertIsNone(srv.normalize_handle("123"))
        self.assertIsNone(srv.normalize_handle(""))

    def test_preview_filters_and_renders(self):
        out = srv.tool_preview({
            "campaign": "seating",
            "template": "Hi {first_name}, you're at table {Table}!",
            "recipients": self.guests(),
        })
        self.assertEqual(out["ready_to_send"], 2)
        msgs = {m["name"]: m["message"] for m in out["messages"]}
        self.assertEqual(msgs["Alice Smith"], "Hi Alice, you're at table 4!")
        self.assertEqual(msgs["Eve Park"], "Hi Eve, you're at table 1!")
        reasons = {s["name"]: s["reason"] for s in out["skipped"]}
        self.assertIn("duplicate", reasons["Bob Jones"])
        self.assertIn("invalid", reasons["Carol King"])
        self.assertIn("table", reasons["Dan Wu"])

    def test_send_requires_confirm_and_is_idempotent(self):
        out = srv.tool_preview({"campaign": "rsvp", "template": "Hi {first_name}", "recipients": self.guests()})
        pid = out["preview_id"]
        with self.assertRaises(srv.ToolError):
            srv.tool_send_previewed({"preview_id": pid})
        res = srv.tool_send_previewed({"preview_id": pid, "confirm": True, "delay_seconds": 1, "max_messages": 2})
        self.assertEqual(len(res["this_batch"]), 2)
        self.assertEqual(res["remaining"], 1)
        res = srv.tool_send_previewed({"preview_id": pid, "confirm": True, "delay_seconds": 1})
        self.assertEqual(res["remaining"], 0)
        self.assertTrue(all(r["status"] == "dry-run" for r in res["this_batch"]))

        again = srv.tool_preview({"campaign": "rsvp", "template": "Hi {first_name}", "recipients": self.guests()})
        self.assertEqual(again["ready_to_send"], 0)  # everyone already texted in this campaign
        other = srv.tool_preview({"campaign": "shuttle", "template": "Hi {first_name}", "recipients": self.guests()})
        self.assertEqual(other["ready_to_send"], 3)

        hist = srv.tool_history({"campaign": "rsvp"})
        self.assertEqual(hist["summary_by_campaign"]["rsvp"]["dry-run"], 3)

    def test_bad_template(self):
        with self.assertRaises(srv.ToolError):
            srv.tool_preview({"campaign": "x", "template": "Hi {name", "recipients": self.guests()})

    def test_bad_preview_id(self):
        with self.assertRaises(srv.ToolError):
            srv.tool_send_previewed({"preview_id": "../../etc", "confirm": True})

    def test_stdio_protocol(self):
        env = dict(os.environ)
        reqs = [
            {"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {"protocolVersion": "2025-06-18", "capabilities": {}, "clientInfo": {"name": "t", "version": "0"}}},
            {"jsonrpc": "2.0", "method": "notifications/initialized"},
            {"jsonrpc": "2.0", "id": 2, "method": "tools/list"},
            {"jsonrpc": "2.0", "id": 3, "method": "tools/call", "params": {"name": "send_single_message", "arguments": {"phone": "5551234567", "message": "Hi!", "confirm": True}}},
            {"jsonrpc": "2.0", "id": 4, "method": "nope"},
        ]
        proc = subprocess.run(
            [sys.executable, str(SERVER)],
            input="\n".join(json.dumps(r) for r in reqs) + "\n",
            capture_output=True, text=True, env=env, timeout=30,
        )
        replies = [json.loads(l) for l in proc.stdout.splitlines()]
        self.assertEqual([r["id"] for r in replies], [1, 2, 3, 4])
        self.assertEqual(replies[0]["result"]["serverInfo"]["name"], "wedding-imessage")
        self.assertEqual(len(replies[1]["result"]["tools"]), 5)
        body = json.loads(replies[2]["result"]["content"][0]["text"])
        self.assertEqual(body["status"], "dry-run")
        self.assertEqual(replies[3]["error"]["code"], -32601)


if __name__ == "__main__":
    unittest.main()

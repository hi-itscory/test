#!/usr/bin/env python3
"""
Wedding Assistant - iMessage MCP server.

A dependency-free MCP (Model Context Protocol) stdio server that lets Claude
send text reminders to wedding guests through the Messages app on a Mac.

Safety model
------------
* Bulk texts are a two-step flow: `preview_messages` renders every message and
  returns a preview_id; `send_previewed_messages` sends exactly what was
  previewed, and only with confirm=true. Nothing is sent without a preview.
* Every send is logged to a CSV. Within a "campaign" (e.g. "rsvp-reminder-1")
  a phone number that was already texted successfully is skipped by default,
  so re-running a reminder never double-texts a guest.
* Large lists are sent in chunks (default 25 per call) so a single tool call
  never runs long enough to time out; calling send again resumes.
* Dry-run mode (automatic on non-Mac systems, or WEDDING_ASSISTANT_DRY_RUN=1)
  simulates sends without touching Messages.

Environment variables
---------------------
WEDDING_ASSISTANT_HOME     Data folder (default: ~/.wedding-assistant)
WEDDING_ASSISTANT_DRY_RUN  "1" to simulate sends
WEDDING_ASSISTANT_COUNTRY_CODE  Default country code for 10-digit numbers (default: 1)
"""

from __future__ import annotations

import csv
import datetime as dt
import hashlib
import json
import os
import platform
import re
import string
import subprocess
import sys
import time
from pathlib import Path
from typing import Any

SERVER_NAME = "wedding-imessage"
SERVER_VERSION = "0.1.0"
DEFAULT_PROTOCOL = "2025-06-18"
PREVIEW_TTL_SECONDS = 2 * 60 * 60
DEFAULT_CHUNK = 25
LONG_MESSAGE_CHARS = 600

LOG_FIELDS = ["timestamp", "campaign", "name", "handle", "service", "status", "detail", "message"]

APPLESCRIPT = r'''
on run argv
    set targetHandle to item 1 of argv
    set msgText to item 2 of argv
    set svcName to item 3 of argv
    tell application "Messages"
        if svcName is "SMS" then
            set targetAccount to 1st account whose service type = SMS
        else
            set targetAccount to 1st account whose service type = iMessage
        end if
        set targetParticipant to participant targetHandle of targetAccount
        send msgText to targetParticipant
    end tell
    return "sent"
end run
'''


# --------------------------------------------------------------------------
# Configuration / storage helpers
# --------------------------------------------------------------------------

def data_dir() -> Path:
    base = os.environ.get("WEDDING_ASSISTANT_HOME") or os.path.join(Path.home(), ".wedding-assistant")
    path = Path(base).expanduser()
    (path / "previews").mkdir(parents=True, exist_ok=True)
    return path


def log_path() -> Path:
    return data_dir() / "sent_log.csv"


def is_dry_run() -> bool:
    if os.environ.get("WEDDING_ASSISTANT_DRY_RUN", "").strip().lower() in {"1", "true", "yes"}:
        return True
    return platform.system() != "Darwin"


def now_iso() -> str:
    return dt.datetime.now().astimezone().isoformat(timespec="seconds")


def read_log() -> list[dict[str, str]]:
    path = log_path()
    if not path.exists():
        return []
    with path.open(newline="", encoding="utf-8") as fh:
        return list(csv.DictReader(fh))


def append_log(row: dict[str, str]) -> None:
    path = log_path()
    new_file = not path.exists()
    with path.open("a", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=LOG_FIELDS)
        if new_file:
            writer.writeheader()
        writer.writerow({k: row.get(k, "") for k in LOG_FIELDS})


def already_sent(campaign: str) -> set[str]:
    return {
        r["handle"]
        for r in read_log()
        if r.get("campaign") == campaign and r.get("status") in {"sent", "dry-run"}
    }


def preview_file(preview_id: str) -> Path:
    if not re.fullmatch(r"[a-f0-9]{12}", preview_id or ""):
        raise ToolError("That preview_id doesn't look right. Run preview_messages again.")
    return data_dir() / "previews" / f"{preview_id}.json"


def save_preview(preview: dict[str, Any]) -> None:
    preview_file(preview["preview_id"]).write_text(json.dumps(preview, indent=2), encoding="utf-8")


def load_preview(preview_id: str) -> dict[str, Any]:
    path = preview_file(preview_id)
    if not path.exists():
        raise ToolError("No preview with that id. Run preview_messages again.")
    return json.loads(path.read_text(encoding="utf-8"))


# --------------------------------------------------------------------------
# Phone numbers and templates
# --------------------------------------------------------------------------

def normalize_handle(raw: Any) -> str | None:
    """Return an iMessage handle (E.164 phone or email), or None if unusable."""
    if raw is None:
        return None
    text = str(raw).strip()
    if not text:
        return None
    if "@" in text:
        return text.lower() if re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", text) else None
    # Google Sheets sometimes turns phone numbers into floats like 5551234567.0
    if re.fullmatch(r"\d+\.0", text):
        text = text[:-2]
    has_plus = text.startswith("+")
    digits = re.sub(r"\D", "", text)
    country = re.sub(r"\D", "", os.environ.get("WEDDING_ASSISTANT_COUNTRY_CODE", "1")) or "1"
    if has_plus:
        return f"+{digits}" if 8 <= len(digits) <= 15 else None
    if country == "1":
        if len(digits) == 10:
            return f"+1{digits}"
        if len(digits) == 11 and digits.startswith("1"):
            return f"+{digits}"
        return None
    if digits.startswith("00") and 10 <= len(digits) - 2 <= 15:
        return f"+{digits[2:]}"
    if digits.startswith("0"):
        digits = digits[1:]
    return f"+{country}{digits}" if 6 <= len(digits) <= 13 else None


def field_key(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", str(name).strip().lower()).strip("_")


def recipient_fields(recipient: dict[str, Any]) -> dict[str, str]:
    fields = {}
    for key, value in recipient.items():
        fields[field_key(key)] = "" if value is None else str(value).strip()
    name = fields.get("name") or fields.get("full_name") or fields.get("guest_name") or ""
    if name and not fields.get("name"):
        fields["name"] = name
    if name and not fields.get("first_name"):
        fields["first_name"] = name.split()[0]
    return fields


def template_fields(template: str) -> list[str]:
    try:
        return [field_key(f) for _, f, _, _ in string.Formatter().parse(template) if f]
    except ValueError as exc:
        raise ToolError(
            f"The message template has a formatting problem ({exc}). "
            "Placeholders look like {first_name}; write a literal brace as {{ or }}."
        ) from exc


def render(template: str, fields: dict[str, str]) -> tuple[str, list[str]]:
    needed = template_fields(template)
    missing = [f for f in needed if not fields.get(f)]
    normalized = re.sub(
        r"\{([^{}]+)\}",
        lambda m: "{" + field_key(m.group(1)) + "}",
        template,
    )
    safe = {f: fields.get(f, "") for f in needed}
    return normalized.format_map(safe), missing


# --------------------------------------------------------------------------
# Sending
# --------------------------------------------------------------------------

def send_one(handle: str, message: str, service: str) -> tuple[str, str]:
    """Send a single message. Returns (status, detail)."""
    if is_dry_run():
        return "dry-run", "Simulated (dry-run mode); nothing was sent."
    try:
        proc = subprocess.run(
            ["osascript", "-", handle, message, service],
            input=APPLESCRIPT,
            capture_output=True,
            text=True,
            timeout=30,
        )
    except FileNotFoundError:
        return "failed", "osascript not found; this must run on a Mac."
    except subprocess.TimeoutExpired:
        return "failed", "Messages did not respond within 30 seconds."
    if proc.returncode != 0:
        err = (proc.stderr or proc.stdout).strip()
        if "-1743" in err or "Not authorized" in err:
            err = ("macOS blocked access to Messages. Open System Settings > Privacy & Security > "
                   "Automation and allow Claude to control Messages. Original error: " + err)
        return "failed", err[:500]
    return "sent", ""


# --------------------------------------------------------------------------
# Tools
# --------------------------------------------------------------------------

class ToolError(Exception):
    pass


def tool_status(_: dict[str, Any]) -> dict[str, Any]:
    info = {
        "platform": platform.system(),
        "dry_run": is_dry_run(),
        "data_folder": str(data_dir()),
        "sent_log": str(log_path()),
        "messages_logged": len(read_log()),
    }
    if platform.system() == "Darwin":
        proc = subprocess.run(
            ["osascript", "-e", 'tell application "Messages" to get name of every account'],
            capture_output=True, text=True, timeout=20,
        )
        info["messages_accounts"] = proc.stdout.strip() if proc.returncode == 0 else None
        info["messages_error"] = proc.stderr.strip() or None
    else:
        info["note"] = "Not running on a Mac, so messages can only be simulated."
    return info


def tool_preview(args: dict[str, Any]) -> dict[str, Any]:
    campaign = str(args.get("campaign") or "").strip()
    template = str(args.get("template") or "")
    recipients = args.get("recipients") or []
    service = str(args.get("service") or "iMessage")
    skip_sent = bool(args.get("skip_already_sent", True))
    if not campaign:
        raise ToolError("Give this batch a campaign name, e.g. 'rsvp-reminder-1'.")
    if not template.strip():
        raise ToolError("The message template is empty.")
    if service not in {"iMessage", "SMS"}:
        raise ToolError("service must be 'iMessage' or 'SMS'.")
    if not isinstance(recipients, list) or not recipients:
        raise ToolError("recipients must be a non-empty list of guests.")
    template_fields(template)  # validate early

    sent_before = already_sent(campaign) if skip_sent else set()
    seen: set[str] = set()
    ready, skipped = [], []
    for i, raw in enumerate(recipients, start=1):
        if not isinstance(raw, dict):
            skipped.append({"row": i, "reason": "not a guest record"})
            continue
        fields = recipient_fields(raw)
        label = fields.get("name") or f"row {i}"
        phone_raw = fields.get("phone") or fields.get("mobile") or fields.get("cell") or fields.get("handle") or ""
        handle = normalize_handle(phone_raw)
        if not handle:
            skipped.append({"name": label, "phone": phone_raw, "reason": "missing or invalid phone number"})
            continue
        if handle in seen:
            skipped.append({"name": label, "phone": handle, "reason": "duplicate number in this list"})
            continue
        if handle in sent_before:
            skipped.append({"name": label, "phone": handle, "reason": f"already texted in campaign '{campaign}'"})
            continue
        text, missing = render(template, fields)
        if missing:
            skipped.append({"name": label, "phone": handle, "reason": "missing field(s): " + ", ".join(missing)})
            continue
        seen.add(handle)
        item = {"name": label, "handle": handle, "message": text, "status": "pending"}
        if len(text) > LONG_MESSAGE_CHARS:
            item["warning"] = f"long message ({len(text)} characters)"
        ready.append(item)

    digest = hashlib.sha256(
        json.dumps([campaign, service, ready, time.time()], sort_keys=True).encode()
    ).hexdigest()[:12]
    preview = {
        "preview_id": digest,
        "campaign": campaign,
        "service": service,
        "created": time.time(),
        "created_iso": now_iso(),
        "messages": ready,
        "skipped": skipped,
    }
    if ready:
        save_preview(preview)
    return {
        "preview_id": digest if ready else None,
        "campaign": campaign,
        "service": service,
        "dry_run": is_dry_run(),
        "ready_to_send": len(ready),
        "skipped": skipped,
        "messages": [{k: m[k] for k in m if k != "status"} for m in ready],
        "next_step": (
            "Show these to the user. Only after they approve, call send_previewed_messages "
            f"with preview_id='{digest}' and confirm=true."
            if ready else "Nothing to send."
        ),
    }


def tool_send_previewed(args: dict[str, Any]) -> dict[str, Any]:
    if args.get("confirm") is not True:
        raise ToolError("Refusing to send: confirm must be true, and only after the user approved the preview.")
    preview = load_preview(str(args.get("preview_id") or ""))
    if time.time() - preview["created"] > PREVIEW_TTL_SECONDS:
        raise ToolError("This preview is more than 2 hours old. Run preview_messages again so the user can re-check it.")
    delay = max(1.0, min(float(args.get("delay_seconds", 3)), 30.0))
    limit = max(1, min(int(args.get("max_messages", DEFAULT_CHUNK)), 100))

    campaign, service = preview["campaign"], preview["service"]
    sent_before = already_sent(campaign)
    results = []
    processed = 0
    for item in preview["messages"]:
        if item["status"] != "pending":
            continue
        if processed >= limit:
            break
        if item["handle"] in sent_before:
            item["status"], detail = "skipped", "already texted in this campaign"
        else:
            if processed > 0:
                time.sleep(delay)
            item["status"], detail = send_one(item["handle"], item["message"], service)
        processed += 1
        append_log({
            "timestamp": now_iso(), "campaign": campaign, "name": item["name"],
            "handle": item["handle"], "service": service, "status": item["status"],
            "detail": detail, "message": item["message"],
        })
        save_preview(preview)  # persist progress after every message
        results.append({"name": item["name"], "handle": item["handle"], "status": item["status"], "detail": detail})

    remaining = sum(1 for m in preview["messages"] if m["status"] == "pending")
    counts: dict[str, int] = {}
    for m in preview["messages"]:
        counts[m["status"]] = counts.get(m["status"], 0) + 1
    return {
        "campaign": campaign,
        "dry_run": is_dry_run(),
        "this_batch": results,
        "totals": counts,
        "remaining": remaining,
        "next_step": (
            f"{remaining} message(s) left. Call send_previewed_messages again with the same preview_id to continue."
            if remaining else "All messages in this preview have been processed."
        ),
    }


def tool_send_single(args: dict[str, Any]) -> dict[str, Any]:
    if args.get("confirm") is not True:
        raise ToolError("Refusing to send: confirm must be true, and only after the user approved the exact text.")
    handle = normalize_handle(args.get("phone"))
    if not handle:
        raise ToolError("That phone number (or Apple ID email) doesn't look valid.")
    message = str(args.get("message") or "").strip()
    if not message:
        raise ToolError("The message is empty.")
    service = str(args.get("service") or "iMessage")
    if service not in {"iMessage", "SMS"}:
        raise ToolError("service must be 'iMessage' or 'SMS'.")
    campaign = str(args.get("campaign") or "one-off")
    status, detail = send_one(handle, message, service)
    append_log({
        "timestamp": now_iso(), "campaign": campaign, "name": str(args.get("name") or ""),
        "handle": handle, "service": service, "status": status, "detail": detail, "message": message,
    })
    return {"handle": handle, "status": status, "detail": detail, "dry_run": is_dry_run()}


def tool_history(args: dict[str, Any]) -> dict[str, Any]:
    campaign = args.get("campaign")
    rows = read_log()
    if campaign:
        rows = [r for r in rows if r.get("campaign") == campaign]
    campaigns: dict[str, dict[str, int]] = {}
    for r in rows:
        c = campaigns.setdefault(r.get("campaign", ""), {})
        c[r.get("status", "")] = c.get(r.get("status", ""), 0) + 1
    limit = max(1, min(int(args.get("limit", 50)), 500))
    return {"summary_by_campaign": campaigns, "recent": rows[-limit:], "log_file": str(log_path())}


RECIPIENT_SCHEMA = {
    "type": "object",
    "description": "One guest. Needs 'name' and 'phone'; any other keys (e.g. table, hotel, shuttle_time) can be used as {placeholders}.",
    "properties": {"name": {"type": "string"}, "phone": {"type": "string"}},
    "required": ["phone"],
    "additionalProperties": True,
}

TOOLS = [
    {
        "name": "imessage_status",
        "description": "Check whether iMessage sending works on this computer (Mac + Messages signed in), whether dry-run mode is on, and where the send log lives. Call this before the first send in a conversation.",
        "inputSchema": {"type": "object", "properties": {}},
        "handler": tool_status,
    },
    {
        "name": "preview_messages",
        "description": (
            "Step 1 of texting a group of guests. Renders a personalized message for each guest from a template with "
            "{placeholders} (e.g. 'Hi {first_name}! Please RSVP by {rsvp_deadline}'), validates phone numbers, removes "
            "duplicates and guests already texted in the same campaign, and returns a preview_id. Sends NOTHING. "
            "Always show the user the rendered messages and skipped guests before sending."
        ),
        "inputSchema": {
            "type": "object",
            "properties": {
                "campaign": {"type": "string", "description": "Short name for this batch, e.g. 'rsvp-reminder-1' or 'shuttle-info'. Guests are never texted twice in the same campaign."},
                "template": {"type": "string", "description": "Message text with {placeholders} matching guest fields. {first_name} is derived from name automatically."},
                "recipients": {"type": "array", "items": RECIPIENT_SCHEMA},
                "service": {"type": "string", "enum": ["iMessage", "SMS"], "default": "iMessage", "description": "SMS requires iPhone Text Message Forwarding to this Mac."},
                "skip_already_sent": {"type": "boolean", "default": True},
            },
            "required": ["campaign", "template", "recipients"],
        },
        "handler": tool_preview,
    },
    {
        "name": "send_previewed_messages",
        "description": (
            "Step 2: send the messages from a preview, exactly as previewed. Requires confirm=true, which you may only "
            "pass after the user has explicitly approved that preview in this conversation. Sends up to max_messages per "
            "call; call again with the same preview_id to continue."
        ),
        "inputSchema": {
            "type": "object",
            "properties": {
                "preview_id": {"type": "string"},
                "confirm": {"type": "boolean"},
                "delay_seconds": {"type": "number", "default": 3, "description": "Pause between texts (1-30s)."},
                "max_messages": {"type": "integer", "default": DEFAULT_CHUNK},
            },
            "required": ["preview_id", "confirm"],
        },
        "handler": tool_send_previewed,
    },
    {
        "name": "send_single_message",
        "description": "Send one text to one person (e.g. a vendor or a single guest). Requires confirm=true after the user approved the exact wording and recipient.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "phone": {"type": "string", "description": "Phone number or Apple ID email."},
                "message": {"type": "string"},
                "name": {"type": "string"},
                "campaign": {"type": "string", "default": "one-off"},
                "service": {"type": "string", "enum": ["iMessage", "SMS"], "default": "iMessage"},
                "confirm": {"type": "boolean"},
            },
            "required": ["phone", "message", "confirm"],
        },
        "handler": tool_send_single,
    },
    {
        "name": "sent_history",
        "description": "Show who has been texted, per campaign, with sent/failed counts and recent log entries. Use to answer 'who did we already remind?' or to retry failures.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "campaign": {"type": "string"},
                "limit": {"type": "integer", "default": 50},
            },
        },
        "handler": tool_history,
    },
]
HANDLERS = {t["name"]: t["handler"] for t in TOOLS}


# --------------------------------------------------------------------------
# MCP stdio protocol (newline-delimited JSON-RPC 2.0)
# --------------------------------------------------------------------------

def handle_request(msg: dict[str, Any]) -> dict[str, Any] | None:
    method = msg.get("method")
    msg_id = msg.get("id")
    params = msg.get("params") or {}

    if msg_id is None:  # notification
        return None
    if method == "initialize":
        result = {
            "protocolVersion": params.get("protocolVersion") or DEFAULT_PROTOCOL,
            "capabilities": {"tools": {"listChanged": False}},
            "serverInfo": {"name": SERVER_NAME, "version": SERVER_VERSION},
        }
    elif method == "ping":
        result = {}
    elif method == "tools/list":
        result = {"tools": [{k: v for k, v in t.items() if k != "handler"} for t in TOOLS]}
    elif method == "tools/call":
        name = params.get("name")
        handler = HANDLERS.get(name)
        if not handler:
            return {"jsonrpc": "2.0", "id": msg_id, "error": {"code": -32602, "message": f"Unknown tool: {name}"}}
        try:
            payload = handler(params.get("arguments") or {})
            result = {"content": [{"type": "text", "text": json.dumps(payload, indent=2)}], "isError": False}
        except ToolError as exc:
            result = {"content": [{"type": "text", "text": str(exc)}], "isError": True}
        except Exception as exc:  # noqa: BLE001 - report, don't crash the server
            result = {"content": [{"type": "text", "text": f"Unexpected error: {type(exc).__name__}: {exc}"}], "isError": True}
    else:
        return {"jsonrpc": "2.0", "id": msg_id, "error": {"code": -32601, "message": f"Method not found: {method}"}}
    return {"jsonrpc": "2.0", "id": msg_id, "result": result}


def main() -> None:
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        try:
            msg = json.loads(line)
        except json.JSONDecodeError:
            reply = {"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": "Parse error"}}
        else:
            reply = handle_request(msg) if isinstance(msg, dict) else None
        if reply is not None:
            sys.stdout.write(json.dumps(reply) + "\n")
            sys.stdout.flush()


if __name__ == "__main__":
    main()

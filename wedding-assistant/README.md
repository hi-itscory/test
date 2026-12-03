# Wedding Assistant (Claude plugin)

A wedding planning assistant for the Claude desktop app (Cowork / Claude Code) that can:

- **Text guests reminders through iMessage**: RSVP nudges, hotel deadlines, shuttle times, table assignments, day-before details and thank-yous. Each guest gets an individual, personalized text pulled from your guest list.
- **Organize and track your wedding spreadsheets in Google Drive**: find scattered sheets, flag duplicates, set up a clean folder layout, keep a "Wedding Index" of every file, create guest list / budget / vendor / timeline sheets, and give status reports (RSVPs, headcount, meals, payments due, overdue tasks).

## What you need

| Requirement | Why |
|---|---|
| A **Mac** signed in to iMessage in the Messages app | Texts are sent by the Messages app; this can't be done from Windows, a phone, or the cloud |
| **Claude desktop app** on that Mac | Runs the plugin and its small local texting server |
| **python3** on the Mac | Runs the texting server (no extra packages). If `python3` isn't found, run `xcode-select --install` in Terminal |
| **Google Drive connector** in Claude (Settings → Connectors). Add the Google Sheets connector too if it's available | Reading and organizing your spreadsheets |
| Optional: iPhone **Text Message Forwarding** to this Mac | Lets it text Android guests via SMS |

## Install

1. Install `wedding-assistant.plugin` in the Claude desktop app (open the file, or drag it into Claude, then accept).
2. The first time it sends a text, macOS asks whether Claude may control **Messages**. Click **OK**. If you clicked "Don't Allow", go to System Settings → Privacy & Security → Automation → Claude and turn on Messages.
3. Try it: *"Check that wedding texting works"* runs a status check without sending anything.

## How texting stays safe

- **Preview first, always.** Claude shows you every message and recipient, plus anyone skipped (bad number, duplicate, missing info). Nothing is sent until you say yes.
- **No double texts.** Each batch has a campaign name (e.g. `rsvp-nudge-1`). A guest who was already texted in that campaign is skipped automatically, even if you run it again.
- **Paced sending.** Texts go out one at a time with a pause between them, in chunks, so large lists don't trip Apple's spam filters.
- **Full log.** Every text is recorded in `~/.wedding-assistant/sent_log.csv`. Ask *"who have we reminded?"* any time.
- **Practice mode.** Set `WEDDING_ASSISTANT_DRY_RUN=1` to simulate sends.

## Things to ask

- "Organize my wedding stuff in Google Drive."
- "Set up a guest list spreadsheet."
- "Who hasn't RSVP'd yet?" / "What are our meal counts?"
- "Text everyone who hasn't RSVP'd a friendly reminder that the deadline is May 1."
- "Send the shuttle guests their pickup times."
- "Text our photographer that we're running 15 minutes late."
- "Give me a status report on the wedding."

## Settings (optional environment variables)

| Variable | Default | Purpose |
|---|---|---|
| `WEDDING_ASSISTANT_HOME` | `~/.wedding-assistant` | Where the send log and previews are stored |
| `WEDDING_ASSISTANT_DRY_RUN` | off | `1` simulates sends |
| `WEDDING_ASSISTANT_COUNTRY_CODE` | `1` | Country code for numbers written without `+` |

## Contents

```
.claude-plugin/plugin.json      plugin manifest
.mcp.json                       registers the local iMessage server
servers/imessage_server.py      iMessage MCP server (Python stdlib only)
skills/wedding-planner/         core knowledge: sheet schemas, Drive layout, message templates
skills/text-guests/             preview → approve → send texting workflow
skills/organize-drive/          Drive inventory, cleanup, Wedding Index, status reports
templates/*.csv                 starter columns for guest list, budget, vendors, timeline
tests/                          unit tests (python3 -m unittest discover -s tests)
```

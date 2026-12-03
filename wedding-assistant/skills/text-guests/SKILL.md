---
name: text-guests
description: Text wedding guests reminders through iMessage from the guest list spreadsheet — RSVP nudges, hotel deadlines, shuttle times, table assignments, day-before details and thank-yous. Use when the user says "text my guests", "send a reminder", "remind people who haven't RSVP'd", "message the bridal party", "text everyone the shuttle time", "who have we reminded?", or wants to text a single guest or vendor.
---

# Text Guests via iMessage

Send personalized texts from the user's Mac using the `wedding-imessage` MCP tools. Every bulk send goes through **preview → user approval → send**. Never skip the approval step, and never treat the original request ("remind everyone") as approval.

## Workflow

1. **Check readiness.** Call `imessage_status` once per conversation. If `dry_run` is true, tell the user that messages will only be simulated (they are not on a Mac, or dry-run is on) before continuing. If `messages_error` mentions authorization, explain the Automation permission fix from the plugin README.

2. **Pick the recipients.** Read the guest list from Google Drive/Sheets (see the `wedding-planner` skill for finding it). Filter to who the user means, e.g.:
   - "hasn't RSVP'd" → `RSVP` is Pending or blank
   - "everyone coming" → `RSVP` = Yes
   - "people on the shuttle" → `Shuttle` is Yes or has a time
   - A named group → match `Party`, `Side`, `Invited To` or `Notes`
   Tell the user how many guests matched and how many lack a phone number.

3. **Draft the message.** Start from `../wedding-planner/references/message-templates.md`, filled with the real date, venue, links and the couple's sign-off. Use placeholders only for per-guest fields (`{first_name}`, `{table}`, `{shuttle_time}`, ...). Ask the user to confirm the wording if they didn't supply it.

4. **Choose a campaign name**: short and specific, e.g. `rsvp-nudge-1`, `rsvp-final-call`, `shuttle-info`. Re-using a campaign name is what prevents double-texting someone; use a new name only for a genuinely new reminder.

5. **Preview.** Call `preview_messages` with campaign, template and recipients. Pass each guest as an object with `name`, `phone`, plus any columns the template uses (keep the sheet's header names). Show the user:
   - How many will be sent, and 3–5 sample rendered messages (all of them if 15 or fewer)
   - Every skipped guest and the reason (bad number, duplicate, already texted, missing field)
   - Whether it is a dry run
   Then ask plainly: "Send these N texts now?"

6. **Send only after an explicit yes.** Call `send_previewed_messages` with the preview_id and `confirm: true`. If `remaining` > 0, keep calling with the same preview_id until done, reporting progress between calls. If the user edits the wording or the list, make a new preview instead.

7. **Report and record.** Summarize sent / failed counts and list any failures with their reason. Then offer to write `Last Texted` (today's date) and `Last Text Campaign` back to the guest list for the guests who were sent successfully.

## Single texts

For one person ("text my photographer that we're running 15 min late"), show the exact message and number, get a yes, then call `send_single_message` with `confirm: true`.

## Follow-ups and history

- "Who did we remind?" / "Did Aunt May get the text?" → `sent_history` (optionally filtered by campaign).
- Retrying failures: take the failed guests from `sent_history`, fix their numbers if needed, and preview again under the same campaign (successful sends are skipped automatically).

## Good practice

- Send in daytime hours in the guests' time zone (roughly 9am–8pm); suggest waiting if it's late.
- Keep the default 3-second pause between texts; large blasts sent too quickly can be flagged as spam by Apple.
- iMessage only reaches Apple devices. For Android guests, the user needs Text Message Forwarding from their iPhone enabled on this Mac and `service: "SMS"`. If several sends fail for the same guests, suggest SMS for them.
- Group texts are not supported on purpose: each guest gets their own individual message, so replies don't go to everyone.

# Reminder message templates

Placeholders in `{braces}` are filled per guest from guest-list columns (header names are matched case-insensitively, with spaces treated as underscores, so a "Shuttle Time" column is `{shuttle_time}`). `{first_name}` is derived from Name automatically. Event-wide details (dates, links) should be typed directly into the template, not left as placeholders.

Keep texts short (under ~320 characters), warm, and signed with the couple's names. Avoid links from URL shorteners (they look like spam).

**RSVP nudge (gentle)**
> Hi {first_name}! Just a friendly reminder to RSVP for our wedding on June 6 by May 1: <rsvp link>. Can't wait to celebrate with you! – Sam & Alex

**RSVP final call**
> Hi {first_name}, we're finalizing our headcount this week and haven't seen your RSVP yet. Could you let us know by Friday whether you can make it? You can reply here or use <rsvp link>. Thank you! – Sam & Alex

**Hotel block deadline**
> Hi {first_name}! Heads up: our hotel room block at <hotel> releases on <date>. Book with code <code> here: <link>. – Sam & Alex

**Final details (week before)**
> Hi {first_name}! We're so excited to see you Saturday. Ceremony starts at 4:00 PM at <venue, address>. Parking: <info>. Dress: <dress code>. – Sam & Alex

**Shuttle info** (needs a `Shuttle Time` column)
> Hi {first_name}! Your shuttle leaves <hotel> at {shuttle_time} on Saturday. See you there! – Sam & Alex

**Table assignment** (needs a `Table` column)
> Hi {first_name}! You'll be seated at table {table} at the reception. – Sam & Alex

**Thank you**
> Hi {first_name}, thank you so much for celebrating with us and for the thoughtful gift. It meant the world to us! – Sam & Alex

---
name: organize-drive
description: Organize and keep track of wedding spreadsheets and files in Google Drive — find scattered wedding sheets, set up a clean folder structure, maintain a Wedding Index of every file, spot duplicates and stale versions, create guest list / budget / vendor / timeline sheets, and give a status report across them. Use when the user says "organize my wedding Drive", "where is my budget sheet", "clean up my wedding spreadsheets", "set up a guest list sheet", "what's the status of everything", or "keep track of my wedding files".
---

# Organize Wedding Files in Google Drive

Use the Google Drive connector (and Google Sheets connector, if available). Load the `google-workspace` skill before creating or changing any Google file. Never delete anything; archive into `99 Archive` instead.

## 1. Inventory (read-only — always do this first)

1. Search Drive for wedding-related files: names containing wedding, guest, RSVP, invite, budget, vendor, venue, caterer, photographer, florist, seating, timeline, honeymoon, hotel, shuttle, plus the couple's names and the wedding year. Include spreadsheets, docs, PDFs and forms.
2. For each spreadsheet, read the header row and row count to identify what it is (guest list, budget, vendors, timeline, seating, RSVP form responses, other).
3. Present an inventory table: File (linked) · Type · Current folder · Last modified · Rows · Notes. Flag:
   - **Likely duplicates**: same type with similar names ("Guest List", "Guest list FINAL", "Copy of Guest List"). Compare row counts and modified dates and say which looks current.
   - **Stale**: not modified in 60+ days while a similar file is newer.
   - **Gaps**: no guest list, budget, vendor or timeline sheet; guest list without Phone or RSVP columns.

## 2. Propose a plan, then act

Propose specific moves and renames following `../wedding-planner/references/drive-layout.md`, e.g. "Move 'Copy of Guest List' to 99 Archive; rename 'guests v3' to 'Guest List'; move it to 01 Guests." Wait for the user's OK.

Before moving, renaming or trashing, check the file's capabilities (`canMoveItemWithinDrive`, `canEdit`) as the Drive connector instructions require. Files the connector can't change: skip them, and at the end list them with links so the user can move them by hand.

## 3. Wedding Index

Create or update a `Wedding Index` sheet in `00 Dashboard` with one row per key file (columns in `drive-layout.md`). Update it whenever files are created, moved or renamed so future questions ("where's the florist contract?") can be answered from the index first.

## 4. Creating sheets

When the user needs a new sheet, use the column sets in `../wedding-planner/references/sheet-schemas.md`. Freeze the header row, add filters, Yes/No and RSVP dropdowns, and formulas for budget totals and balances. Import data from an existing messy sheet only after showing the user the column mapping.

## 5. Status report

When asked for a status / "where are we", read the guest list, budget, vendors and timeline sheets and report:

- **Guests**: invited, RSVP yes/no/pending, confirmed headcount, meals, guests missing phone numbers
- **Budget**: estimated vs. actual total, paid to date, upcoming payments in 30 days
- **Vendors**: contracts unsigned, deposits unpaid
- **Timeline**: overdue tasks and next 14 days
- **Reminders**: campaigns sent so far (from `sent_history`) and who's still pending

Offer next actions, e.g. "12 guests are still pending — want me to draft an RSVP reminder?"

## Keeping sheets in sync

- After texts are sent, write `Last Texted` and `Last Text Campaign` back to the guest list.
- When a guest RSVPs by text and the user relays it, update the `RSVP`, `Headcount` and `Meal` cells and confirm the change.
- Before large edits to a sheet, offer to save a dated snapshot copy in `99 Archive`.

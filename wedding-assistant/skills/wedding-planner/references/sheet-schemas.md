# Standard sheet schemas

Use these column sets when creating a new sheet. When an existing sheet uses different headers, map by meaning (e.g. "Cell #" → Phone, "Attending?" → RSVP).

## Guest List (one row per invited party or person)

| Column | Meaning / allowed values |
|---|---|
| Guest ID | Stable id like G001 — never reuse |
| Name | Full name of the primary guest (used for {first_name}) |
| Party | Household / group label, e.g. "Smith Family" |
| Phone | Mobile number for texting. Any format; +country code for non-US |
| Email | Optional |
| Side | Partner 1 / Partner 2 / Both |
| Invited To | e.g. Ceremony + Reception, Rehearsal Dinner |
| Save the Date Sent | Yes / No |
| Invitation Sent | Yes / No |
| RSVP | Pending / Yes / No |
| Headcount | Number attending from this party (count only when RSVP = Yes) |
| Meal | Meal choice(s) |
| Dietary Notes | Allergies and restrictions |
| Plus One Name | |
| Table | Table number or name |
| Hotel | Hotel block they booked, if any |
| Shuttle | Yes / No / pickup time |
| Last Texted | Date of last reminder (written back after sends) |
| Last Text Campaign | Campaign name of last reminder |
| Gift | Description |
| Thank You Sent | Yes / No |
| Notes | |

Add a frozen header row, a filter, and data validation dropdowns for Yes/No and RSVP columns.

## Budget

Category · Item · Vendor · Estimated · Actual · Deposit Paid · Balance Due (`=Actual-Deposit Paid`) · Due Date · Paid In Full · Notes. Add a totals row and a summary by category.

## Vendors

Category · Vendor · Contact Name · Phone · Email · Contract Signed · Deposit Paid · Final Payment Due · Arrival Time · Day-of Contact · Notes.

## Timeline / To-Do

Due Date · Task · Owner · Category · Status (Not started / In progress / Done / Blocked) · Notes. Sort by Due Date.

## Seating (optional)

Table · Seat · Guest ID · Name · Meal · Notes. Look up Name and Meal from the guest list by Guest ID rather than retyping.

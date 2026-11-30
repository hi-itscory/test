# Clearwell

**A health record organized around the patient, not the clinician.**

Clearwell (a working name — change it in `src/brand.ts`) reads the same record a clinic keeps and rearranges it
for the person it belongs to: what am I managing, how is each thing going, what am I doing about it, and what's
next. This folder is a working MVP of that idea as a web app, built so the same code can later ship as iPhone and
Android apps.

It opens with a built-in **sample record for a fictional patient**, so everything can be explored without
connecting anything.

<p>
  <img src="docs/home-phone.png" alt="Home: a one-sentence snapshot and each condition's status" width="205">
  <img src="docs/health-phone.png" alt="My health: the reframed problem list" width="205">
  <img src="docs/lab-phone.png" alt="A lab result shown against the patient's goal, with its trend" width="205">
  <img src="docs/med-phone.png" alt="A medicine page with an 'is it working?' chart" width="205">
</p>

## The idea: reframing the chart

An EHR is built for the people who write in it. Its organizing objects — the problem list, the results review, the
medication list, health maintenance — answer a clinician's questions and a billing department's. Clearwell keeps
the facts and changes the framing.

| In the chart | In Clearwell | What changes |
| --- | --- | --- |
| **Problem list** — "Type 2 diabetes mellitus without complications (E11.9)" | **My health** — "Type 2 diabetes: keeping blood sugar in a healthy range" | Each diagnosis becomes a topic with a plain name, a status (on track / keep an eye on it / needs attention), the numbers that belong to it, the medicines for it, and the check-ups that go with it. Sorted by what needs attention, not by code. The chart's wording and codes stay one tap away. |
| **Results** with H / L flags against a population range | **Labs** shown against *your* goal | An A1c of 7.1% is flagged "High" by every lab, forever, for anyone with diabetes. Clearwell compares it with the diabetes goal instead ("just above goal — and down 0.4") and explains why the two differ. Every result gets a position on a range bar and a trend. |
| **Medication list** — "metFORMIN HCl 1000 MG Oral Tablet" | **Medicines** — "Metformin 1000 mg · lowers blood sugar · twice a day" | What it's for, when to take it, a daily checklist, days of supply left, and an "is it working?" chart that marks when the medicine was started against the number it's meant to move. |
| **Health maintenance** | **Staying healthy** | Screenings and vaccines by age and sex, read from the record, with "I've had this done" for care that happened elsewhere. |
| Inbox of result notifications | **For you** | Alerts worked out from the data, in three tones: to do, good to know, and *going well*. Not every slightly-off number becomes an alert. |
| — | **Track** | Home blood pressure, blood sugar, weight, steps and sleep, charted against the same goals. |
| — | **Get ready for your visit** | Questions saved as you think of them, plus what's worth raising from the record. |

## What's in the MVP

- **Home** — a one-sentence snapshot, what needs attention, today's medicines, key numbers, what's coming up.
- **My health** — the reframed problem list, plus topic pages (how it's going, what I'm doing, what's next, in plain words, in your chart).
- **Labs** — by topic or by date; each test has a detail page with a range bar, trend chart and every past result.
- **Medicines** — today's doses, supply and refills, per-medicine pages.
- **Track** — five home trackers with charts and entry forms.
- **For you** — alerts; **Visit prep**; **My records** — connect, import, erase.
- Works on a phone (bottom tabs) and on a desktop (sidebar), in light and dark mode, and can be added to a phone's home screen.

## Run it

Needs Node 20.19 or newer.

```bash
npm install
```

```bash
npm run dev
```

Then open the address it prints (usually http://localhost:5173).

Other commands:

| Command | What it does |
| --- | --- |
| `npm test` | Runs the unit tests for the data and status logic |
| `npm run build` | Type-checks and builds the app into `dist/` |
| `npm run build:single` | Builds one self-contained `dist-single/index.html` — handy for sharing a demo |
| `npm run lint` | Lints the code |
| `npm run mock-ehr` | Starts a stand-in patient portal on localhost (see below) |

## Connecting real records

Everything enters the app as **FHIR R4**, the format US health systems are required to offer patients. There is
one doorway (`src/fhir/normalize.ts`) and three ways through it:

1. **The sample record** — generated in `src/fhir/sample.ts`, with dates relative to today so it never goes stale.
2. **A record file** — any FHIR export (`.json` Bundle or `.ndjson`) can be dropped onto *My records*.
3. **A patient portal** — the *SMART on FHIR* standalone patient launch (`src/fhir/smart.ts`). This is the standard
   mechanism behind "connect your MyChart" in other apps: the patient signs in on their health system's own page,
   approves what to share, and the app receives a short-lived token to read the record. Clearwell uses PKCE, holds
   no secret, never sees the password, and does not store the token — it takes a snapshot.

### Trying the portal flow locally

Real portals only talk to registered apps, so the repo includes a small stand-in that speaks the same protocol:

```bash
npm run mock-ehr
```

With the dev server also running, go to **My records → Patient portal → Use the local demo portal → Connect**.
You'll be sent to a demo sign-in page, asked what to share, and returned with the record loaded.

### Going live with MyChart and other portals

This part is not code; it's registration and directories:

- **Register the app** with each EHR vendor to get an app ID (client ID). For Epic that is done at fhir.epic.com;
  Oracle Health, athenahealth, MEDITECH and others have equivalents. Until then, real endpoints will refuse it.
- **A directory of health systems.** Patients shouldn't type a FHIR address. Vendors publish lists of their
  customers' endpoints; the product needs a searchable "find my clinic" built from them.
- **Staying connected.** The MVP downloads once. Keeping records fresh needs refresh tokens, which in turn needs
  somewhere safe to keep them — on a phone, the system keychain; on the web, a backend.
- **What portals actually release** varies. Conditions, labs, vitals, medicines, allergies, immunizations and
  procedures are standard. Pharmacy fill history and appointments are less consistently available, so the app
  already degrades gracefully when they're missing.

Other routes worth knowing about: Apple Health records (HealthKit can hand an iPhone app the clinical records a
patient has already linked), and record-aggregation services that handle the health-system connections for you.

## How it's built

React + TypeScript + Vite, no backend. Charts are hand-written SVG.

```
record (FHIR)  ─►  normalize  ─►  plain record  ─┐
                                                 ├─►  model  ─►  screens
patient's own entries (doses, readings, notes)  ─┘
```

| Folder | What lives there |
| --- | --- |
| `src/fhir/` | FHIR types, the FHIR → app normalizer, the SMART on FHIR client, the sample record |
| `src/knowledge/` | The plain-language dictionaries: conditions → topics, LOINC → lab names and explanations, medicines → purposes, screenings by age and sex. **This is the clinical content; it is where a clinician's review matters most.** |
| `src/domain/` | The logic, with no UI: series, goal-vs-range assessment, topics, medicine schedules and supply, routine care, alerts. Pure functions, covered by tests. |
| `src/components/`, `src/screens/` | UI and charts |
| `src/state/` | App state, saved to the browser's local storage |
| `scripts/mock-ehr.ts` | The stand-in patient portal |

A few decisions worth knowing:

- **A personal goal beats the lab's range, which beats a typical range.** Goals come from the patient's conditions
  (`src/knowledge/topics.ts`) and are labelled as common targets, not prescriptions.
- **Unknown data is never dropped.** A test or diagnosis with no dictionary entry is shown in the chart's own words.
- **Alerts are derived, not stored.** They're recomputed from the data each time, so they can't go stale. Dismissing
  one hides it until the underlying data changes.
- **Colour is never the only signal.** Every status pairs an icon with words; charts have keyboard access and a
  table of the same values.

## Toward iPhone and Android

The app is already mobile-first and installable from the browser. The shortest path to the app stores is to wrap
this same build in native shells with **Capacitor**, then add the things only native apps can do:

- push notifications (refills, doses, new results, visits)
- Apple Health / Health Connect for automatic vitals and activity
- a secure store for portal tokens, and Face ID / fingerprint lock
- camera input (scan a pill bottle, photograph a home BP cuff)

The data and logic layers (`src/fhir`, `src/knowledge`, `src/domain`) have no browser dependencies, so they would
also carry over unchanged to a React Native rewrite if a fully native interface is wanted later.

## What this MVP is not (yet)

- **Not clinically reviewed.** The explanations, goals, ranges and screening schedules were written carefully but
  have not been reviewed by a clinical team, and guidelines change. Treat `src/knowledge/` as a draft.
- **Terminology codes were not checked against the official servers.** The SNOMED, LOINC, RxNorm and CVX codes in
  the dictionaries and sample record were written from memory; a handful were spot-checked against public
  references, the rest should be verified. Matching also falls back to names, so a wrong code degrades rather
  than breaks.
- **Not secure storage.** Records sit unencrypted in the browser's local storage. Fine for a demo with synthetic
  data; not for real patients.
- **No accounts, sync or sharing.** One browser, one person.
- **Goals aren't personal yet.** They're common targets by condition. The real product should take goals from the
  care team (FHIR `Goal`) or let the patient set them.
- **Requests go nowhere.** There is no refill request or scheduling; those depend on the portal connection.
- **English only, US conventions** (units, screening schedules).

Before real patients use it, it also needs a privacy and regulatory review: a patient-chosen app like this
generally sits outside HIPAA but inside FTC health-data rules and state privacy laws, and anything that starts to
recommend treatment raises medical-device questions.

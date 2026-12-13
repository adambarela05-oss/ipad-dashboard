# Synced Wall Board — Design

Date: 2026-12-12 · Status: approved by owner 2026-12-12

## Intent (why)

The owner has ADHD, tends to forget things and get them "all mixed up," and
doesn't currently keep a reliable system (has *tried* Google Calendar). The goal
is **one place to look**: a calm, wall-mounted iPad board that always shows
what matters today, fed from the phone (including Siri) and from Claude, so
nothing lives in scattered apps or in their head. Inspiration: Skylight.

Success = they glance at the wall and know the one thing, what's next, and
what's left; adding something takes one sentence to Siri; it keeps working
without fiddling.

## Goals

1. **ADHD-friendly above all** — calm, low clutter, big touch targets,
   satisfying check-offs, prominent "Focus on just one thing today."
2. **Sync** of tasks, focus, time-blocks, and brain dump between the iPad, the
   owner's iPhone, and Claude.
3. **Google Calendar events** shown on the wall (today/upcoming + month view).
4. **Siri capture:** "Hey Siri, add to my board" → spoken text becomes a task.
5. **Claude access:** in any future chat, Claude can read/add/edit/complete
   tasks and change the dashboard code.
6. **Keep everything from v1** (`index.html` today): 15 s clock, NWS weather
   (Green Valley, AZ), 30 min weather refresh, night dimming 10 PM–6:30 AM,
   Art Mode after 3 min idle with museum + NASA art, pixel shifting, dark
   palette, battery-conscious behavior.
7. Runs without the owner's PC being on.

8. **Timed reminders buzz the phone:** anything added with a time (via Siri,
   the board, or Claude) also becomes a Google Calendar event with an alert.
9. **Color groups by urgency/type** used consistently on calendar events,
   tasks, and the wall (see "Color groups").
10. **Routines:** recurring chores reappear on their own (v1: trash, Tuesday
    night).

## Non-goals (v1)

- A native/App Store app (iOS 12 can't run anything we could build/ship).
- Multiple users / family chore charts.
- Editing arbitrary Google Calendar events *from the board* (the board shows
  them; it only creates events for its own timed tasks and routines).
- Claude acting on its own between conversations.

## Anti-goals (would be a failure even if it "works")

- Clutter, alarms, flashing, or anything that adds overwhelm.
- Losing a task the owner entered (sync conflicts, offline drops).
- Requiring regular maintenance, re-logins, or the PC to be on.
- Secrets (the write key) visible in public page source.

## Constraints

- **iPad mini 2, iOS 12.5.8, Safari 12, 1 GB RAM.** Strict ES5, XHR, prefixed
  flex, no `gap`. Mostly on battery, wall-mounted.
- **Owner's single Google account** is the backbone (Calendar already there).
- Free services only.
- Owner is non-technical: setup must be a short checklist; no command lines
  on their side beyond copy/paste if unavoidable.

## Approaches considered

| | Approach | Trade-offs | Verdict |
|---|---|---|---|
| 1 | **Google-powered board:** Google Apps Script web app + Google Sheet for data; Google Calendar read directly by the script; static dashboard hosted free online | One account the owner already has; calendar access is native; data visible in a Sheet. Responses take ~1–2 s; one-time Google "authorize" screen | **Chosen by owner** |
| 2 | Separate small cloud service (e.g. Cloudflare Workers + KV) | Faster, flexible; new account; calendar still needs Google link | Rejected: extra moving parts for little gain |
| 3 | Ready-made (Skylight / DAKboard) | Least work; not ADHD-tuned, no Siri-to-task, Claude can't change it; Skylight needs paid hardware | Rejected |
| — | Native iPad app; Google Tasks as the task store | iOS 12 can't run it / old Safari can't do Google sign-in reliably | Ruled out |

## Architecture

```
 iPhone (Siri Shortcut, phone view) ─┐
 iPad wall dashboard (Safari 12) ────┼──HTTPS──▶ Google Apps Script web app ──▶ Google Sheet "Wall Board Data"
 Claude (curl from a chat session) ──┘                    │
                                                          └──▶ Google Calendar (read all; create/move/delete
                                                               events only for board tasks & routines)
 Static files (index.html) hosted on free static hosting (GitHub Pages)
```

### 1. Backend — Google Apps Script web app (owner's account)

- Deployed as web app: *Execute as: me*, *Who has access: Anyone*.
- **Auth:** every request must include `key=<secret>`. The secret is a long
  random string stored in Script Properties. Wrong/missing key → error.
- **Endpoints** (all JSON; writes accepted via GET-with-params *or* simple
  `text/plain` POST — see Risks):
  - `state` → tasks, focus, plan blocks, brain dump, `rev` (revision number).
  - `calendar?days=N` → events from the configured calendars for today + N
    days (title, start, end, all-day, calendar color).
  - `addTask(text, [due])`, `updateTask(id, fields)`, `completeTask(id, done)`,
    `deleteTask(id)`, `clearCompleted()`.
  - `setFocus(text, done)`, `setBlock(name, text)`, `setBrainDump(text)`.
  - `ping` → version, for health checks.
- Every write bumps `rev` and stamps `updatedAt`. Uses `LockService` to
  serialize writes.
- **Sheet layout:** tab `Tasks` (id, text, done, created, completed, due,
  group, eventId, source[ipad|phone|siri|claude|routine], order); tab `Board`
  (key/value rows for focus, focusDone, morning, afternoon, evening,
  brainDump, rev); tab `Routines` (id, text, days-of-week, time, group,
  active). Owner can open the Sheet to see/fix anything.
- **Timed tasks → Calendar:** when a task has a `due` time, the script creates
  an event (15 min long) in the owner's primary Google Calendar with a popup
  alert at the due time, colored by its group, and stores `eventId`.
  Completing the task leaves the event; deleting the task deletes the event;
  changing the time moves it.
- **Routines:** a daily time-driven trigger (≈ 4 AM) adds that day's routine
  tasks (no duplicates). Each routine also has one recurring Google Calendar
  event with an alert, created once when the routine is set up.
  v1 routine: **"Take out the trash" — Tuesdays, alert 7:00 PM, group
  Routine/chore.**

### Color groups (same everywhere)

Google Calendar event colors, mapped to meaning. On the dark wall they're
shown as a slim colored bar / dot (muted shades, never big blocks).

| Group | Meaning | Google color | How it's chosen |
|---|---|---|---|
| Urgent | must happen today / hard deadline | Tomato (red) | say "urgent" (e.g. "urgent call the pharmacy at 3pm") |
| Important | soon, has consequences (bills, appointments) | Tangerine (orange) | say "important", or anything with "appointment / bill / pay / due" |
| Routine | chores & repeats (trash) | Banana (yellow) | routines |
| Health | meds, self-care, exercise | Sage (green) | words like "meds / pill / doctor / workout" |
| Normal | everything else with a time | Peacock (blue) | default |

Keyword rules live in one config list so they're easy to change. The wall
shows a tiny legend in the calendar panel.

### Fun icons (owner request — small doses of delight)

- **Emoji everywhere:** a keyword → emoji map (same config list as the color
  rules) prefixes task and event titles, so icons also appear in Google
  Calendar and on the phone's notifications. Examples: meds/pill → 💊,
  trash → 🗑️, dentist/teeth → 🦷, call/phone → 📞, bill/pay → 💸,
  workout/gym → 💪, groceries/food → 🛒, laundry → 🧺, dog/walk → 🐕,
  doctor → ❤️ (🩺 is too new for iOS 12), birthday → 🎂, water → 💧. No match → no icon (keeps it calm).
  Only emoji that exist on iOS 12 (Emoji 11 or older), or the iPad shows boxes.
- **8-bit pixel icons on the wall:** hand-made pixel-art sprites (tiny inline
  SVG, crisp at any size, no image downloads) replace the emoji on the board
  for the most common ones: pill, trash can, tooth, phone, coin/bill,
  dumbbell, shopping cart, laundry basket, dog, heart (health), star
  (focus/default for Focus box). Others fall back to the emoji.
- **Retro + animated (owner request):** sprites use a limited NES-style
  palette and 2–4 hand-drawn frames each, played with CSS `steps()` at a
  deliberately choppy retro ~4 fps (cheap to draw). Each sprite has:
  - an **idle loop** (pill wobbles/sparkles, trash lid flaps, tooth gleams,
    phone rings, coin spins, dumbbell lifts, cart wheels roll, dog wags,
    heart beats, star twinkles);
  - **The dog sprite is Ben, the owner's black dog:** black coat with a
    slight dark-gray highlight so he reads on the charcoal background, wagging
    tail. Keywords "dog", "walk", and "Ben" all use him (e.g. "walk Ben" → 🐕
    + Ben sprite).
  - a **celebrate** one-shot on check-off: sprite jumps + a small 8-bit
    pixel burst (~0.8 s).
- **When idle loops play (battery + calm rule):** only for tasks that are
  *due within 30 minutes or overdue*, plus the "Next up" card — so motion
  means "this needs you now." At most 3 animated sprites at once; everything
  else shows its still first frame. No loops at night (10 PM–6:30 AM), in
  Art Mode, or on the phone view except the celebrate burst. Config switch:
  `ANIMATE: 'due-only' | 'always' | 'off'`.
- **A little humor:** rotating friendly lines, never naggy. Siri confirmations
  ("Added. Future you says thanks.", "Got it — it's on the wall."), the
  all-done message ("Everything's done. Suspiciously productive. 😎"), and the
  empty-list prompt. A config switch turns jokes off.

### 2. Dashboard (iPad) — evolves today's `index.html`

- Keeps all v1 features and battery rules.
- **First-run setup screen:** paste the backend URL + key once; stored in
  localStorage (never in page source).
- **Sync:** local-first. Every edit applies instantly on screen + to a local
  outbox, then is sent to the backend; outbox retries until acknowledged
  (survives offline/reload). Polls `state` with `rev` check: ~60 s while
  someone is using it, ~5 min in Art Mode/idle, ~15 min at night. Calendar
  refreshed every 15 min.
- **Conflict rule:** last write wins per field/task; tasks are separate rows,
  so two devices adding tasks never collide.
- **New "Next up" card** (ADHD aid): the next calendar event today with a
  gentle countdown ("Dentist in 45 min"); nothing shown if none.
- **Calendar panel:** today/upcoming agenda list from Google + month grid with
  small dots on days that have events. (Replaces the heavy Google iframe.)
- **Art Mode** floating clock also shows the next event.
- A subtle "synced 2 min ago" / "offline — saved locally" line; no popups.

### 3. Phone view

- Same URL; a narrow-screen layout shows only: Focus, Next up, Tasks (add,
  check off), Brain dump. No art/weather/night mode on phone.
- Owner adds it to the iPhone home screen. Same one-time URL+key setup.

### 4. Siri Shortcut (iPhone)

- Shortcut named **"Add to my board"**: Dictate Text → *Get Dates from
  Input* (iOS's built-in date detector) → Get Contents of URL (backend
  `addTask` with text, optional due, source=siri) → speak "Added" or
  "Added — I'll remind you at 3 PM."
- Requires the **Google Calendar app** on the iPhone with notifications on,
  so alerts buzz and colors are visible (Apple's Calendar app ignores
  per-event colors).
- Optional second Shortcut **"What's on my board"**: fetch `state` → speak
  the focus + number of open tasks + first three tasks.
- Delivered as step-by-step instructions (iOS Shortcuts can't be installed
  from a file without sharing via iCloud link).

### 5. Claude access

- Code lives in a git repo (GitHub). Claude edits and pushes; hosting updates;
  the iPad picks it up on its next reload (dashboard checks a `version` value
  every ~30 min and reloads itself when it changes — local data is safe).
- Data: Claude calls the backend with the key. The key is kept in a local
  file on the owner's PC (`C:\Users\adamb\ipad-dashboard\.board-key`,
  git-ignored) — not in Claude's memory or the repo.

## Decided by the owner

- Approach 1 (Google-powered).
- ADHD-friendly is the top priority; keep night mode and idle Art Mode.
- Siri on the phone should be able to add to the board.
- Google Calendar is the calendar.
- Timed items should make the phone buzz (calendar alerts).
- Free GitHub account for hosting; owner signs in once so Claude can push.
- Routine: trash on Tuesday night.
- Calendar reminders color-coded by group/urgency.
- Fun/funny icons, e.g. an 8-bit pill or pill emoji for med reminders.
- Icons should be retro and animated.

## Calls made by Claude (owner can override)

- Single user; board shows calendar, creates events only for its own timed
  tasks and routines.
- The five color groups, their colors, and keyword rules above.
- Trash alert at 7:00 PM Tuesday (owner confirmed); timed-task events 15 min
  long, alert at the due time.
- Routine tasks from earlier days clear themselves the next morning (done or
  not), so missed chores don't pile up.
- Owner rarely opens a calendar app, so no per-group calendars: colors live
  on the board (wall + phone view); iPhone Calendar only delivers the alerts
  (owner allows Calendar through Sleep Focus).
- Free static hosting = GitHub Pages; backend = Apps Script; data = Sheet.
- Secret key entered once per device, never in page source.
- Local-first sync with outbox; last-write-wins.
- Poll intervals above (battery vs freshness).
- "Next up" card and agenda list added; Google iframe removed.
- Phone view = same page, reduced layout.

## Spike result (2026-12-12)

Tested on the real iPad mini 2 (Safari 12) against a deployed Apps Script
web app: GET read ✔, GET with a 1.5 KB parameter ✔, POST `text/plain` ✔.
**Decision: `WRITE_TRANSPORT = 'post'`** (reads via GET, writes via simple
`text/plain` POST — no CORS preflight).

## Risks / to verify early (spike first)

1. **Safari 12 ↔ Apps Script CORS.** GET to `/exec` redirects to
   `script.googleusercontent.com`, which returns `Access-Control-Allow-Origin: *`
   — expected to work. POST behavior after redirect is less certain on
   Safari 12; fallback is doing writes as GET with URL params (payloads are
   small). Verify on the real iPad before building the rest.
2. Apps Script cold-start latency (1–3 s) — hidden by local-first UI.
3. Apps Script quotas (~20k URL calls/day, 90 min runtime/day on consumer
   accounts): polling budget above is ~1–2k calls/day — fine.

## Left to the builder

- Exact visual styling of new cards (must match v1 palette and calm rules).
- Code structure inside the single HTML file and the Apps Script project.
- ID format, exact poll timings within the ranges above, error copy.

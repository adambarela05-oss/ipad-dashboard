# Week Board redesign — design

Date: 2026-12-14 · Status: draft for owner approval
Builds on: `docs/2026-12-12-synced-board-design.md` (sync, Siri, calendar, routines — unchanged unless stated)

## Intent

The board works but its screen was designed as a retro "game" with three quiet
columns and a month view. The owner (one adult with ADHD; iPad mini 2 on the
wall, iPhone in pocket) wants:

- a **modern card layout** like commercial family calendars (Skylight, Cozyla,
  Dragon Touch, Yaeger): rounded, color-coded cards; **retro look dropped for now**;
- a **week view instead of a month view**, because a month is overwhelming;
- to **add and remove tasks on the display itself**, obviously and easily;
- two ADHD strategies from a reel the owner found (wholewardbehavior):
  **transition timers** (a 5-minute warning before switching tasks) and
  **habit stacking** (attach new habits to ones already on autopilot);
- a **midnight-purple night sky** instead of near-black.

Why: in one glance from across the room, see what's now, what's next and
what's this week, without a wall of information; get a gentle heads-up before
switching; and get the morning routine done every day.

## Goals

1. Week view is the main screen: 7 day columns starting today, Today wider.
2. Tasks can be given a day (and optionally a time) and appear on that day.
3. Big "+" opens an add sheet; tasks can be checked off and deleted on screen.
4. 5-minute warning band on the wall + phone buzz 5 min early and on time.
5. Morning habit stack shown at the top in the morning, stepped through in order.
6. Night sky is midnight purple.

## Non-goals (this round)

- Full-year calendar, Structured-style hour-by-hour timeline, scheduled
  meals/rest, end-of-day reset (all from the reel; owner chose only
  transitions and stacking).
- Editing stacks on the screen (Claude or the Sheet changes them for now).
- Sound on the iPad (Safari 12 needs a tap before playing audio; unreliable).
- Any change to Siri, Art Mode, brightness/sleep, self-update.

## Anti-goals (failure even if it works)

- The week feels as crowded as the month did. Hard cap: **3 cards per day
  column**, overflow becomes "+N more".
- Text too small to read from ~3 m: card text ≥ 17 px, Today ≥ 20 px.
- Nagging: the warning band never flashes, never repeats once dismissed, and
  the stack never shames (no red "overdue" on stack steps).
- Accidental deletes: deleting always needs a second, deliberate action.

## Constraints

- iPad mini 2, iOS 12, Safari 12, 1024×768 landscape: **strict ES5**, no build
  step, flexbox with `-webkit-` prefixes, no CSS grid, no `gap` in flexbox.
- Everything stays local-first through `Sync.apply(op)` and the shared pure
  logic in `backend/Logic.js`; the Sheet remains the source of truth.
- New fields must be backward compatible: old tasks without them still load
  (Sheet columns are appended at the end of `TASK_COLS` / `ROUTINE_COLS`).
- Tests: browser harness (`tests/unit.html`), ES5 parse check, headless
  screenshots at 1024×768 and 390×844, PowerShell smoke test for the backend.

## Approaches considered

1. **Rework the current board in place** — keep sync/Siri/calendar/routines,
   replace the layout, add week view, warning band and stacks; stacks stored
   as routines in the Sheet. Least risk, reuses tested code. **Chosen by owner.**
2. Build a new page next to the old one reusing the backend — cleaner start
   but duplicated front-end and a switch-over step.
3. Ready-made dashboard (MagicMirror/DAKboard) — rejected: too modern for
   Safari 12; loses Siri capture, color groups and phone sync.

## The design

### Screen (iPad, landscape)

```
┌────────────────────────────────────────────────────────────────┐
│ 8:42 AM  Monday, Dec 14   ☀ 68°        Next up: Dentist in 40 min│
│ ★ The one thing: Call the pharmacy                          ( ) │
├────────────────────────────────────────────────────────────────┤
│ ⏳ In 5 min: Dentist. Start wrapping up.                  [ OK ] │  ← only when due
├────────────────────────────────────────────────────────────────┤
│ ☀ Morning  ✓ Meds & vitamins → ● Review the board → ○ Overdraft │  ← mornings only
├───────────────┬───────┬───────┬───────┬───────┬───────┬────────┤
│ Today         │ Tue   │ Wed   │ Thu   │ Fri   │ Sat   │ Sun    │
│ [💊 Meds 3 PM]│[🗑 7PM]│[🦷10AM]│       │[🐕    ]│       │        │
│ [📞 Pharmacy ]│       │       │       │       │       │        │
│ +2 more       │       │       │       │       │       │        │
├───────────────┴───────┴───────┴───────┴───────┴───────┴────────┤
│ To do: [🛒 Groceries] [Return library book]                 ( + )│
│ Synced · ● Urgent ● Important ● Health ● Routine ● Everyday  Notes Brightness Art New day │
└────────────────────────────────────────────────────────────────┘
```

- **Header**: clock, date, weather (as now, smaller), "Next up" line (existing
  `nextUp`), and the one-thing Focus row (existing).
- **Week**: 7 columns, today first; Today ≈ 2× the width of other days.
  Each column lists, sorted by time (untimed last): Google Calendar events
  for that day and board tasks for that day. Max 3 cards; more → "+N more"
  opens the **day sheet** (full list for that day, each task with ✓ and ×).
- **Card**: rounded (12–14 px), tinted with its group color (pastel by day,
  dark slate with a colored left edge by night), emoji + text + time.
  Calendar events look the same but are not checkable (lighter, no ✓).
- **Tap a task card → check it off** (simple scale/tick animation, card fades
  to "done" style, stays until cleared). Tap again to un-check.
- **Delete**: press and hold a task card ~0.6 s → card shows a red "Delete"
  button; tap it to delete (tap elsewhere cancels). The day sheet also has
  an × per task for discoverability.
- **To do strip**: tasks with no day and no time, as horizontal chips; same
  tap/hold behavior; scrolls sideways if long.
- **"+" button** (56 px+, bottom right) opens the **add sheet**:
  big text field; day chips `Today · Tomorrow · <next 5 weekday names> · No day`
  (default Today); optional time (native `<input type="time">`, empty = no
  time); "Add" button. Timed tasks behave as today (calendar event, alerts).
- **Notes** button opens a sheet with the Morning/Afternoon/Evening plan and
  Brain dump (moved off the main screen, unchanged otherwise).
- Month view is **removed**. Coming-up agenda column is replaced by the week.
- Retro removed: no pixel sprites (emoji only), no Pixelify font, no pixel
  confetti, no hopping icons. Sprite data/code stays in the repo, unused.

### Task "day"

- New optional task field **`day`** (`YYYY-MM-DD`, local Arizona date).
- A task belongs to a day column if it has `due` on that day, or `day` set to
  that day. A task with `due` gets `day` derived from it (due wins).
- Tasks from an earlier day that are not done (timed or untimed) show in
  **Today**, after today's own items, with a small note: "from Tue" or
  "missed 3 PM Tue". Nothing is lost. Their `due` is not changed and no new
  alert fires; the old calendar event stays where it was.
- Done tasks stay visible on their day until "Clear completed" (existing op).
- `addTask` / `updateTask` accept `day`. Sheet: `day` column appended to
  `TASK_COLS`. Siri is unchanged: said with a time → timed task; without
  one → To do strip. (No Shortcut changes for the owner this round.)
- **Order and the 3-card cap**: within a column, open items first (sorted by
  time, untimed after timed, carried-forward last), then done tasks and
  events that have already ended. The cap counts the first 3 in that order,
  so done/past things fall into "+N more" first. "Clear completed" stays in
  the footer.
- **Calendar events made by the board**: events for board tasks are already
  hidden when the task is on the board (existing same-minute check, which
  should match by task id instead of minute — see backend note). Recurring
  routine events (e.g. trash Tuesday 7 PM) **show** on future days, because
  that's how future routines become visible. **Stack events are hidden**
  from the week (the stack band covers them). Backend note: `listEvents`
  returns the private tags `wallBoardTaskId` / `wallBoardRoutineId` (and the
  routine's `stack`) so the client can filter by id rather than by minute.

### Transition warning (5 minutes)

- Pure function picks the soonest timed item (task with `due` not done,
  timed calendar event, routine/stack task) whose start is within 5 min, or
  started less than 10 min ago and not yet dismissed.
- Band states: `In 5 min: X. Start wrapping up.` → counts down each tick
  (`In 4 min`…) → `Now: X` at start. `OK` dismisses that item for good
  (dismissed ids kept in localStorage for 24 h). Auto-hides 10 min after
  start. One band at a time; if two overlap, the sooner one shows.
- Band is calm: solid color (accent), no flashing; at night it shows dimmed,
  following the normal night opacity.
- **Phone**: calendar events created by the board (tasks and routines) get
  two popup reminders: 5 min before and at start. Existing routine events
  are updated by re-running `setupRoutines`.
- Phone view shows the same band.

### Morning habit stack

- A **stack** is an ordered set of routine rows sharing a stack name. New
  `Routines` columns appended: `stack` (e.g. `morning`) and `step` (1, 2, 3).
  The daily 4 AM job already turns routine rows into today's tasks; stack
  tasks carry `stack` and `step` (new task fields, appended to `TASK_COLS`)
  and are not shown in the week columns or To do strip.
- Seed rows (owner's words):

  | id | text | days | time | stack | step |
  |---|---|---|---|---|---|
  | s-wk-1 | Take meds & vitamins | 1,2,3,4,5 | 08:30 | morning | 1 |
  | s-wk-2 | Review the board | 1,2,3,4,5 | 08:30 | morning | 2 |
  | s-wk-3 | Review overdraft reports | 1,2,3,4,5 | 08:30 | morning | 3 |
  | s-we-1 | Take meds & vitamins | 0,6 | 10:00 | morning | 1 |
  | s-we-2 | Review the board | 0,6 | 10:00 | morning | 2 |

  (Workdays = Mon–Fri and weekend start 10:00 AM are Claude's assumptions;
  owner can correct.)
- **Display**: a stack band appears above the week from its start time minus
  5 minutes until all steps are done or 12:00 noon, whichever comes first.
  Steps shown left→right with arrows; the first undone step is big and
  highlighted; tap it to check it off (the next lights up). Done steps show ✓.
- "Review the board" auto-checks when the board is touched anywhere after
  the step before it is done (the step text decides nothing; a routine row
  flag `auto: touch` marks it — new optional column `auto`).
- When all done: band shrinks to "Morning done ✨" for 1 minute, then hides.
  If not done by noon it simply hides (no shaming); undone steps are cleared
  by the next day's job as routine tasks are today.
- **Phone buzz**: only step 1 of a stack gets a calendar event (5-min + on
  time); other steps get none.
- Stack start counts as a timed item for the 5-minute warning
  ("In 5 min: Morning — take meds & vitamins").
- Phone view shows the stack band at the top.

### Night: midnight purple

- `SKY_DARK` deep-night stop becomes midnight purple (≈ top `#1A1433`,
  bottom `#241A3D`), late twilight blended toward purple; ink colors stay
  readable (check contrast ≥ 4.5:1 for `ink2` on the new bottom color).
- Night/sleep clock screen (Art Mode night-only clock) background uses the
  same purple instead of `#000`. The dimmer overlay keeps darkening but is
  tinted very dark purple (≈ `#0B0716`) so it never reads as pure black.
  "Sleep" (screen off) stays black.

### Phone view

Header (Next up), Focus, warning band, stack band, **Today** column (full
list, no 3-card cap), To do chips, "+" button. No other days, no notes,
no weather/art/night (as now).

## Decided by the owner

- Approach 1 (rework in place). Retro dropped for now. Week instead of month.
- On-screen add/remove. Transitions + habit stacking only from the reel.
- Morning stack: meds & vitamins → review the board → review overdraft
  reports; ~8:30 AM workdays, later on weekends. Midnight-purple night.

## Claude's calls (owner can correct)

- Week is the main screen, Today first and wider; 3-card cap per day.
- Tap = check off, hold = delete; day sheet with × as backup.
- Workdays Mon–Fri; weekend stack at 10:00 AM without overdraft step.
- Stack visible until done or noon; auto-check "Review the board" on touch.
- Plan + brain dump move behind a Notes button.
- Missed tasks (timed or not) carry forward to Today with a "missed"/"from"
  note; no new alerts.
- Siri unchanged; no new Shortcut steps.
- Open items before done/past ones; the 3-card cap counts in that order.
- Routine events show on future days; stack events don't.
- Colors: keep the current day/night ink palettes and group colors.

## Left to the builder

- Exact card sizes/spacing within the constraints above; animations.
- Module split (e.g. `js/week.js`, `js/transition.js`, `js/stack.js`) and
  pure-function boundaries; test names.
- How the add sheet's time input is styled on iOS 12.
- Long-press implementation details (touch events, cancel on move).

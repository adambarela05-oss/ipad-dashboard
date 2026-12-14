# Week Board Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the board's three-column/month layout with a modern week view (on-screen add/check/delete), a 5-minute transition warning, a morning habit stack and a midnight-purple night.

**Architecture:** Rework in place. New pure ES5 logic files (`js/week.js`, `js/transition.js`, `js/stack.js`) are unit-tested in the browser harness; `js/board.js` renders them. Data changes go through the shared `backend/Logic.js` (`applyOp`, routine generation) so the Sheet, iPad and phone stay in step. Stacks are routine rows with `stack`/`step` columns, turned into tasks by the existing 4 AM job.

**Tech Stack:** ES5 + CSS (Safari 12, `-webkit-` flexbox), Google Apps Script (V8) via clasp, Google Sheets/Calendar; tests: `tests/unit.html` harness run in headless Chromium (Playwright), acorn ES5 parse, PowerShell smoke test against the deployed backend.

**Spec:** `docs/superpowers/specs/2026-12-14-week-board-design.md`

## Global Constraints

- Strict ES5 in every browser-loaded file (`js/*.js`, `backend/Rules.js`, `backend/Logic.js`, `backend/Humor.js`): no `let/const`, arrows, template strings, `class`, default params.
- CSS for Safari 12: flexbox with `-webkit-` prefixes; no CSS grid; no flex `gap`; no `position: sticky` reliance.
- 1024×768 landscape iPad; phone view when `detectMode(...) === 'phone'` (narrow side ≤ 600 px).
- Card text ≥ 17 px; Today column text ≥ 20 px; touch targets ≥ 56 px (the "+" button ≥ 56 px).
- At most **3 cards per day column**; overflow shows `+N more`.
- Warning band: never flashes; `OK` dismisses an item for good (24 h memory); hides 10 min after start.
- Stack steps never shown in red/"overdue"; stack band hides at 12:00 noon if unfinished.
- Retro removed from the screen: emoji only (no `spriteSvg` calls), no Pixelify font, no pixel confetti, no `.wiggle` hop. `js/sprite-data.js` stays in the repo, no longer loaded by `index.html`.
- New Sheet columns are appended at the END of `TASK_COLS` / `ROUTINE_COLS` (old rows keep loading).
- All dates/day keys are local (Arizona) `YYYY-MM-DD` via existing `dateKey(d)`.
- Night colors: deep-night sky top `#1A1433`, bottom `#241A3D`; dimmer tint `#0B0716`; Sleep stays `#000`.
- Every change goes through `Sync.apply(op)`; never write `Sync.state` directly.

## Review Focus

1. **Long task text** (60+ characters) in a narrow day column — expect at most 2 lines with an ellipsis, never a card that pushes the column taller than the screen. (Task 7: screenshot check with a 90-char task.)
2. **Week crossing a month/year boundary** (e.g. Dec 29 → Jan 4) — expect correct day labels and tasks on the right day. (Task 3 test `weekColumns crosses the year`.)
3. **All-day and multi-day calendar events** — expect "All day" cards on every day they cover, sorted before timed items, never in the transition band. (Task 3 test `all-day event spans its days`; Task 4 test `all-day events never warn`.)
4. **A press-and-hold that turns into a scroll** of the To do strip or day sheet — expect no delete button. (Task 8 manual check: touchmove > 10 px cancels the hold.)
5. **Board offline while adding/checking** — expect the card to appear/check at once and sync later (existing outbox). (Task 8 verification: route the API to fail, add a task, it shows; restore, it syncs.)

---

### Task 1: Data fields for day and stacks

**Files:**
- Modify: `backend/Logic.js`, `backend/Store.js`, `backend/Routines.js`
- Create: `tests/run-unit.js` (Linux/Playwright runner for `tests/unit.html`)
- Test: `tests/logic.test.js`

**Interfaces:**
- Produces:
  - Task gains optional `day` (`'YYYY-MM-DD'|null`), `stack` (`string|null`), `step` (`number|null`), `auto` (`string|null`, e.g. `'touch'`).
  - `applyOp` `addTask` accepts `op.day`, `op.stack`, `op.step`, `op.auto`; `updateTask` accepts `fields.day` (`null` clears).
  - Routine object gains `stack`, `step` (number, 0 = none), `auto`.
  - `routineTasksForDate(...)` copies `stack`, `step`, `auto` from the routine onto the addTask op.
  - `routineWantsEvent(r) -> boolean` in `backend/Logic.js`: `r.active && (!r.stack || r.step === 1)`.
  - `STACK_SEED` rows in `backend/Routines.js` (exact rows from the spec table, `group: 'health'` for meds rows, `'routine'` otherwise; `auto` = `'touch'` for the "Review the board" rows); `ensureStackSeed_()` appends any seed row whose `id` is missing from the Routines tab.
  - `TASK_COLS` += `'day','stack','step','auto'`; `ROUTINE_COLS` += `'stack','step','auto'`.

- [x] **Step 1: Add the runner** `tests/run-unit.js`: opens `file://.../tests/unit.html` in Playwright Chromium, waits for `#results` to not read `running`, prints it, exits 0 only on `/^ALL PASS/`.
- [x] **Step 2: Write failing tests** in `tests/logic.test.js`:

```js
test('addTask keeps day', function () {
  var r = applyOp(emptyState(), { action: 'addTask', id: 'd1', text: 'groceries', day: '2026-12-16' }, '2026-12-14T15:00:00Z');
  eq(r.task.day, '2026-12-16');
});
test('addTask without day stores null', function () {
  eq(applyOp(emptyState(), { action: 'addTask', id: 'd2', text: 'x' }, '2026-12-14T15:00:00Z').task.day, null);
});
test('updateTask sets and clears day', function () {
  var s = applyOp(emptyState(), { action: 'addTask', id: 'd3', text: 'x' }, '2026-12-14T15:00:00Z').state;
  s = applyOp(s, { action: 'updateTask', id: 'd3', fields: { day: '2026-12-18' } }, '2026-12-14T15:00:00Z').state;
  eq(s.tasks[0].day, '2026-12-18');
  eq(applyOp(s, { action: 'updateTask', id: 'd3', fields: { day: null } }, '2026-12-14T15:00:00Z').task.day, null);
});
test('routine stack fields reach the task op', function () {
  var R = { id: 's-wk-2', text: 'Review the board', days: [1], time: '08:30', group: 'routine', active: true, stack: 'morning', step: 2, auto: 'touch' };
  var op = routineTasksForDate([R], [], '2026-12-14', '-07:00')[0];
  eq([op.stack, op.step, op.auto], ['morning', 2, 'touch']);
});
test('routineWantsEvent: plain routine and step 1 only', function () {
  eq(routineWantsEvent({ active: true, stack: '', step: 0 }), true);
  eq(routineWantsEvent({ active: true, stack: 'morning', step: 1 }), true);
  eq(routineWantsEvent({ active: true, stack: 'morning', step: 2 }), false);
  eq(routineWantsEvent({ active: false, stack: '', step: 0 }), false);
});
```

- [x] **Step 3: Run** `node tests/run-unit.js` → `FAILURES` naming these tests.
- [x] **Step 4: Implement** the fields in `applyOp`, `routineTasksForDate`, `routineWantsEvent`; append columns in `Store.js`/`Routines.js` (`loadState` parses `step` with `Number(...) || null`; `loadRoutines` parses `step` with `Number(...) || 0`); add `STACK_SEED` + `ensureStackSeed_()` and call it at the start of `setupRoutines_()`. In `ensureRoutineEvents()` replace the `!r.active` check with `!routineWantsEvent(r)` (deleting an existing event for rows that no longer want one).
- [x] **Step 5: Run** `node tests/run-unit.js` → `ALL PASS`. Run the ES5 parse (acorn `ecmaVersion: 5`) over `js/*.js backend/*.js` → no errors.
- [x] **Step 6: Commit** `Data: task day, stack steps, morning stack seed`.

---

### Task 2: Calendar backend — tags and the 5-minute alert

**Files:**
- Modify: `backend/Calendar.js`, `backend/Routines.js`, `tests/smoke-backend.ps1`

**Interfaces:**
- Produces: `listEvents` items gain `taskId` (`string|''`), `routineId` (`string|''`), `stack` (`string|''`) read from `extendedProperties.private` (`wallBoardTaskId`, `wallBoardRoutineId`, `wallBoardStack`).
- Routine events store `wallBoardStack: r.stack || ''` in their private properties.
- `REMINDERS = [{ method: 'popup', minutes: 5 }, { method: 'popup', minutes: 0 }]` used by both `syncTaskEvent` and `ensureRoutineEvents`.

- [x] **Step 1: Extend smoke test:** after creating `smoke-cal`, the `calendar` action's matching event has `taskId -eq 'smoke-cal'`; `routines` action lists rows `s-wk-1`..`s-we-2` after `setupRoutines`.
- [x] **Step 2: Implement** the tags, `REMINDERS`, and `wallBoardStack`.
- [ ] **Step 3: Verify** (owner's PC, see Task 9 doc): `clasp push`, `clasp deploy -i <id>`, `setupRoutines` action, smoke test → all `OK`. If no owner PC is available in this session, mark this step pending in the plan and continue.
- [x] **Step 4: Commit** `Calendar: event tags, 5-minute phone alert`.

---

### Task 3: Week logic

**Files:**
- Create: `js/week.js`
- Modify: `tests/unit.html` (load `../js/week.js`, `week.test.js`)
- Test: `tests/week.test.js`

**Interfaces:**
- Consumes: Task 1 task fields; Task 2 event fields; existing `eventStart`, `eventEnd`, `eventTitle`, `classifyTask`, `groupById`, `dateKey`, `formatTimeShort`, `DAYS`.
- Produces:
  - `taskDay(task) -> 'YYYY-MM-DD'|null` — `dateKey(new Date(task.due))` if `due`, else `task.day || null`.
  - `weekColumns(events, tasks, nowMs) -> Column[]` (7 columns, today first).
    `Column = { key, label /* 'Today' | 'Tomorrow' | weekday name */, isToday, items: Item[] }`
    `Item = { kind: 'task'|'event', id, title, emoji, hex, group, time /* 'All day' | '3:00 PM' | '' */, startMs /* number|null */, done, past, note /* '' | 'from Tue' | 'missed 3 PM Tue' */ }`
  - `todoTasks(tasks) -> Task[]` — no `due`, no `day`, no `stack`; sorted by `order`.
  - `capItems(items, max) -> { shown: Item[], more: number }`.
- Rules (from spec): stack tasks never in columns; events with a `taskId` whose task exists in `tasks` are skipped; events with a non-empty `stack` are skipped; routine events (no stack) are shown. Undone tasks with `taskDay < today` go to Today with `note` (`'from Tue'` if untimed, `'missed 3 PM Tue'` if timed). Order within a column: open items (all-day first, then by `startMs`, untimed tasks after timed, carried last), then done tasks and ended events (`past`).

- [x] **Step 1: Write failing tests** (`now = new Date(2026, 11, 14, 9, 0).getTime()`, a Monday):
  - `weekColumns returns 7 days starting today` → labels `['Today','Tomorrow','Wednesday','Thursday','Friday','Saturday','Sunday']`.
  - `day task lands on its day` → task `{day:'2026-12-16'}` in column index 2.
  - `timed task lands on its due day with time` → `time === '3:00 PM'`.
  - `stack tasks are not in columns`.
  - `event of a board task is skipped, routine event is shown` (event `taskId:'t1'` with task `t1` present → absent; event `routineId:'r-trash'`, `stack:''` → present; event `stack:'morning'` → absent).
  - `missed timed task carries to Today` → note `'missed 3 PM Sat'` for a task due Sat Dec 12 15:00, undone.
  - `missed untimed day task carries to Today` → note `'from Sat'`.
  - `done items sort after open ones` and `ended events are past`.
  - `all-day event spans its days` (Dec 15–17, end exclusive Dec 17 → columns 1 and 2, `time 'All day'`, before timed items).
  - `weekColumns crosses the year` (now Dec 29 2026 → last column key `'2027-01-04'`).
  - `todoTasks: only undated, unstacked tasks`.
  - `capItems(5 items, 3) → shown 3, more 2`; `capItems(2 items, 3) → more 0`.
- [x] **Step 2: Run** `node tests/run-unit.js` → FAIL (`weekColumns is not defined`).
- [x] **Step 3: Implement** `js/week.js` with the signatures above.
- [x] **Step 4: Run** → `ALL PASS`; ES5 parse clean.
- [x] **Step 5: Commit** `Week logic: columns, carry-forward, cap`.

---

### Task 4: Transition logic

**Files:**
- Create: `js/transition.js`
- Modify: `tests/unit.html`
- Test: `tests/transition.test.js`

**Interfaces:**
- Consumes: Task 3 `taskDay` not needed; existing `eventStart`, `eventTitle`.
- Produces:
  - `TRANSITION_LEAD_MS = 5 * 60000`, `TRANSITION_HOLD_MS = 10 * 60000`.
  - `transitionBand(events, tasks, nowMs, dismissed) -> null | { id, title, phase: 'soon'|'now', minutes }` where `dismissed` is `{ id: ms }`. Candidates: undone tasks with `due` (for stack tasks, only `step === 1`); timed events (not all-day) except those whose `taskId` matches a task in `tasks` or whose `stack` is non-empty. A candidate qualifies when `start - LEAD ≤ now < start + HOLD` and its id is not in `dismissed`. Soonest start wins. `minutes = Math.ceil((start - now) / 60000)` when `phase === 'soon'` (`now < start`), else `0`. Title: task text; for a stack task, `'Morning: ' + text` (capitalised stack name + `': '`).
  - `bandText(band) -> string`: `'In 5 min: Dentist. Start wrapping up.'`, `'In 1 min: …'`, `'Now: Dentist'`.
  - `pruneDismissed(dismissed, nowMs) -> object` — drops entries older than 24 h.

- [x] **Step 1: Write failing tests:** `nothing within 5 min → null`; `task due in 5 min → soon, minutes 5`; `due in 2.5 min → minutes 3`; `at start → now`; `9 min after start → now`; `10 min after start → null`; `dismissed id → null`; `done task never warns`; `all-day events never warn`; `event of a board task does not double the task`; `stack task title is 'Morning: Take meds & vitamins'`; `stack steps 2 and 3 never warn`; `sooner of two wins`; `bandText` for soon (5), soon (1) and now; `pruneDismissed drops 25 h old`.
- [x] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → `ALL PASS`; ES5 clean.
- [x] **Step 5: Commit** `Transition warning logic`.

---

### Task 5: Stack logic

**Files:**
- Create: `js/stack.js`
- Modify: `tests/unit.html`
- Test: `tests/stack.test.js`

**Interfaces:**
- Produces:
  - `STACK_NOON_HOUR = 12`, `STACK_DONE_SHOW_MS = 60000`.
  - `stackView(tasks, nowMs, name) -> null | { name, label, steps: [{ id, text, done, current, auto }], allDone }` — today's tasks with `stack === name` (by `taskDay` = today), sorted by `step`. Visible when `now ≥ firstStepDue - 5 min` and `now < 12:00` today, and either not all done or all done less than `STACK_DONE_SHOW_MS` ago (latest `completed`). `label` = name with a capital first letter. `current` = first undone step.
  - `stackAutoStep(view) -> id|null` — the current step's id when its `auto === 'touch'` and the step before it is done; else `null`.

- [x] **Step 1: Write failing tests:** `hidden before 8:25`; `visible at 8:25`; `current is first undone`; `allDone shows for 1 minute then hides`; `hidden at noon even if undone`; `other days' stack tasks ignored`; `stackAutoStep returns review step after meds done`; `stackAutoStep null while meds undone`; `weekend stack has two steps` (Saturday tasks s-we-1/2).
- [x] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → `ALL PASS`; ES5 clean.
- [x] **Step 5: Commit** `Morning stack logic`.

---

### Task 6: Midnight-purple night

**Files:**
- Modify: `js/sky.js`, `index.html` (`#art` night-clock background, `#night` color), `js/brightness.js` only if it sets colors
- Test: `tests/sky.test.js`

**Interfaces:**
- Produces: `SKY_DARK[0] = { e: -18, top: '#1A1433', bottom: '#241A3D' }`; `SKY_DARK[1]` blended toward purple (top `#1B1838`, bottom `#272043`); `contrastRatio(hexA, hexB) -> number` (WCAG) in `js/sky.js`.
- `#night` background `#0B0716`, except class `sleep` → `#000`. Art Mode night-only clock (`art.nightOnly`) uses background `#1A1433` instead of `#000`.

- [x] **Step 1: Failing tests:** `deep night is midnight purple` (theme at elevation −30 has `top === '#1A1433'`); `night ink2 readable` (`contrastRatio(SKY_INK.dark.ink2, '#241A3D') >= 4.5`); `contrastRatio('#000000', '#FFFFFF') === 21` (±0.01).
- [x] **Step 2: Run** → FAIL. **Step 3: Implement** (CSS: `#night { background: #0B0716 }`, `#night.sleep { background: #000 }`, `#art.nightOnly { background: #1A1433 }` and set/unset that class where `art.nightOnly` is assigned in `js/art.js`). **Step 4: Run** → `ALL PASS`.
- [x] **Step 5: Commit** `Night sky: midnight purple`.

---

### Task 7: New layout — header, week, To do, sheets

**Files:**
- Modify: `index.html` (structure + CSS; remove `#cols` three-column block, `#month`, agenda styles, Pixelify/sprite styles; load `js/week.js`, `js/transition.js`, `js/stack.js`; stop loading `js/sprite-data.js`), `js/board.js`, `js/calendar.js` (remove month view and `renderAgenda`; keep event loading, `nextUp`, `formatCountdown`), `js/clock.js` (call `Board.onTick` only), `tests/unit.html` + `tests/calendar.test.js` (drop `monthDots`/`agenda` tests and code)
- Create: `tests/shot.js` (Playwright screenshots with mocked API, 1024×768 and 390×844, prints page errors)

**Interfaces:**
- Consumes: `weekColumns`, `todoTasks`, `capItems`, `taskDay` (Task 3).
- Produces (DOM ids later tasks use): `#band` (warning), `#stackBand`, `#week` (columns container), `#todo` (chips), `#addBtn`, `#addSheet`, `#daySheet`, `#notesSheet`, `#notesBtn`. `Board.render(state)` draws header, focus, week, To do; `Board.renderWeek_()`, `Board.renderTodo_()`, `Board.openDay_(key)`, `Board.openNotes_()`. Emoji via `Board.iconHtml_(emoji)` (no sprites).

- [x] **Step 1:** Build the layout per the spec sketch: header row (Next up left; time/date/weather right), focus row, `#band` and `#stackBand` (empty, hidden), `#week` row of 7 `.col` (Today `-webkit-flex: 2`, others `1`), `#todo` strip with `#addBtn` at its right, footer (`Clear completed`, `Notes`, `Brightness`, `Art mode`, `New day`, legend, sync status). Cards: `.card` 12 px radius, group tint by day (`background` = group color at ~14% alpha via a per-group class), dark slate `rgba(255,255,255,.07)` with 4 px colored left border at night (`html.sky-dark`), title max 2 lines (`-webkit-line-clamp: 2`), time line 14 px. `.card.event` lighter and no check ring; `.card.done` struck through + 55% opacity; `.note` small line for carried items.
- [x] **Step 2:** Render week with `capItems(col.items, 3)`; `+N more` button opens `#daySheet` listing all items of that day (each task row has a ✓ button and an × button). `#notesSheet` holds the existing plan textareas + brain dump (same ids, so `BOARD_FIELDS` binding is unchanged).
- [x] **Step 3:** Phone (`html.phone`): show only header Next up, focus, bands, Today column (no cap: pass `Infinity`), To do, `#addBtn`; hide other columns, notes, weather, legend, Art/Brightness.
- [x] **Step 4: Verify:** `node tests/run-unit.js` → `ALL PASS`; ES5 clean; `node tests/shot.js` with mock data (events on 3 days incl. one all-day, 5 tasks today incl. one done, a 90-char task, one carried task, 2 To do chips) → no page errors; read both screenshots: Today shows 3 cards + `+N more`, long task clamped to 2 lines, nothing overflows 768 px height.
- [x] **Step 5: Commit** `Layout: week view, To do strip, day and notes sheets`.

---

### Task 8: Interactions — add sheet, tap, hold-to-delete

**Files:**
- Modify: `index.html` (`#addSheet` markup/CSS), `js/board.js`

**Interfaces:**
- Consumes: Task 7 DOM; `Sync.apply`.
- Produces: `Board.openAdd_()`, `Board.addFromSheet_()`; `addDayChips(nowMs) -> [{ key /* 'YYYY-MM-DD'|'' */, label }]` in `js/week.js` (Today, Tomorrow, next 5 weekday names, `No day` with key `''`) — add test `addDayChips gives 8 chips ending in No day` to `tests/week.test.js`.
- Add rules: text required; chosen day + time → `due` = local ISO of that day at that time (`new Date(y, m, d, hh, mm).toISOString()`), `day` = key; day only → `day` = key, no `due`; `No day` + time → treat as Today + time; `No day` no time → neither. Op: `{ action: 'addTask', id: 't' + Date.now().toString(36) + randInt(100, 999), text, day, due, source: 'ipad' }`.
- Tap on a task card / chip / step → `completeTask` toggle with a CSS check animation (`.card.pop`, 400 ms scale). Event cards ignore taps.
- Hold 600 ms on a task card/chip (cancel if `touchmove` > 10 px or `touchend` first) → card shows `.delBtn` "Delete"; tap it → `deleteTask`; tap anywhere else → hide. Mouse: `mousedown`/`mouseup` equivalents for desktop testing.

- [x] **Step 1: Write failing test** `addDayChips gives 8 chips ending in No day` (labels for Mon Dec 14: `Today, Tomorrow, Wednesday, Thursday, Friday, Saturday, Sunday, No day`). **Run** → FAIL. **Implement.** **Run** → PASS.
- [x] **Step 2: Implement** the add sheet and gestures in `js/board.js`.
- [x] **Step 3: Verify** with a Playwright script (extend `tests/shot.js` with an `--interact` flag): open add sheet, type "dentist", pick Wednesday + 10:00 → card appears in Wednesday column with `10:00 AM`; tap a Today task → gets `.done`; hold a To do chip 700 ms → Delete shows; click it → chip gone; with API routed to fail, add "offline test" → card shows, sync status reads offline; un-route → next sync sends it (outbox empty).
- [x] **Step 4: Commit** `Add sheet, tap to check, hold to delete`.

---

### Task 9: Bands wired in; docs; release

**Files:**
- Modify: `js/board.js` (render bands each tick), `js/main.js` (touch → stack auto-step), `docs/FINISH-SETUP.md`, `docs/superpowers/plans/2026-12-14-week-board.md` (tick boxes), `version.json`

**Interfaces:**
- Consumes: `transitionBand`, `bandText`, `pruneDismissed` (Task 4); `stackView`, `stackAutoStep` (Task 5).
- Produces: dismissed map stored as `store.set('bandDismissed', {...})`; `Board.renderBands_(now)` called from `Board.onTick` and `Board.render`.

- [x] **Step 1:** `#band`: shows `bandText(band)` + `OK` (56 px) when `transitionBand(...)` is non-null; `OK` adds `{ id: now }` to dismissed and hides. `#stackBand`: renders `stackView(Sync.state.tasks, now, 'morning')`; steps with arrows; current step big; tap current → `completeTask`; all done → `Morning done ✨`.
- [x] **Step 2:** In `initIdle` (and phone boot), a `touchstart`/`mousedown` anywhere outside `#stackBand` calls `stackAutoStep(view)` and, if it returns an id, `Sync.apply({ action: 'completeTask', id, done: true })`.
- [x] **Step 3: Verify:** unit `ALL PASS`; ES5 clean; `tests/shot.js` with now = Mon 8:27 and stack tasks + a task due 8:31 → screenshot shows the stack band with "Take meds & vitamins" current and the warning band "In 4 min: …"; click `OK` → band gone after re-render; phone screenshot shows both bands.
- [x] **Step 4:** Update `docs/FINISH-SETUP.md`: after `clasp deploy`, run the `setupRoutines` action once (adds the morning stack rows and updates phone alerts to 5 min + on time); describe the new screen in two lines (tap = done, hold = delete, + = add). Bump `version.json` (`{"v":"<UTC yyyymmddHHMM>"}`), tick this plan's boxes.
- [x] **Step 5: Commit** `Warning and morning bands; setup notes; version bump` and push the branch.

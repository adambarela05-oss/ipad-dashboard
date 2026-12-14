# Synced Wall Board Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the v1 iPad dashboard into a synced, ADHD-friendly wall board whose tasks/focus/notes sync with the owner's iPhone (incl. Siri) and Claude through a Google Apps Script + Google Sheet backend, with color-coded Google Calendar reminders, routines, and retro animated sprites.

**Architecture:** A Google Apps Script web app (owner's account) stores board state in a Google Sheet and reads/writes Google Calendar. Pure ES5 logic files (`backend/Rules.js`, `backend/Logic.js`) are shared: Apps Script runs them server-side and the dashboard loads the same files for local-first edits. The dashboard (static files on GitHub Pages) keeps an outbox, polls by `rev`, and auto-reloads when `version.json` changes.

**Tech Stack:** ES5 JavaScript + CSS (Safari 12), Google Apps Script (V8) via `clasp`, Google Sheets, Google Calendar (`CalendarApp` + Advanced Calendar service for colors), GitHub Pages, iOS Shortcuts. Tests: plain-ES5 browser harness run in headless Edge; JScript parse for ES5; PowerShell `curl.exe` smoke tests against the deployed backend.

**Spec:** `docs/2026-12-12-synced-board-design.md`

> **Status (2026-12-14):** all code is done and unit-tested. Open boxes are the
> owner's steps (Pages, iPad/iPhone install, Siri acceptance): see
> `docs/FINISH-SETUP.md`. Changes from the plan: sprites live in
> `js/sprite-data.js` (motion = hop + confetti in `js/board.js`); humor and Siri
> wording live in shared `backend/Humor.js`; Siri uses a plain-field `add`
> action and a `summary` action instead of building op JSON in Shortcuts.

## Global Constraints

- iPad mini 2, iOS 12.5.8, Safari 12, 1 GB RAM: every file the browser loads is strict ES5 (no `let`/`const`/arrows/template strings/`fetch`/Promise/`Array.prototype.find`/`includes`/`Object.assign`), XHR only, `-webkit-` prefixed flex, no flex `gap`, no `inset`.
- Keep v1 behavior: clock tick 15 s aligned to :00/:15/:30/:45; NWS weather every 30 min (retry 5 min) for LAT 31.8543, LON -110.9937 "Green Valley, AZ"; night dimming 22:00–06:30 at opacity 0.6; Art Mode after 3 min idle, 30 s slides, museum + NASA sources; pixel shift; palette bg `#121417`.
- Secret key: never in page source, repo, or Claude memory. Devices store it in localStorage after one-time setup; Claude reads `C:\Users\adamb\ipad-dashboard\.board-key` (git-ignored).
- Poll intervals: 60 s active, 5 min idle/Art Mode, 15 min night; calendar 15 min; `version.json` check 30 min.
- Script time zone: `America/Phoenix`.
- Color groups (id → Google colorId → wall hex): urgent → `11` Tomato → `#D9776B`; important → `6` Tangerine → `#E39B5B`; routine → `5` Banana → `#D9C26A`; health → `2` Sage → `#7FB8A4`; normal → `7` Peacock → `#6FA3C7`.
- Timed task → calendar event 15 min long, popup alert at due time, title = emoji + " " + text.
- Routine v1: "Take out the trash", Tuesdays, 19:00, group routine, sprite trash.
- Animation: `ANIMATE: 'due-only'` default — idle loops only for tasks due within 30 min or overdue + the Next-up card, max 3 at once, none at night/Art Mode/phone; celebrate one-shot ~0.8 s on check-off; ~4 fps `steps()`.
- Ben: dog sprite is black with dark-gray highlight; keywords `dog`, `walk`, `ben`.
- Only Emoji ≤ 11.0 (iOS 12 renders them).
- Jokes on by default, `JOKES: true` switch.
- Owner is non-technical: every owner action is a numbered plain-English checklist step.

## Review Focus

1. **Network drops mid-edit / iPad reload while offline** → no task or note is lost; outbox resends on reconnect. (Task 6 test `outbox survives reload and resends in order`.)
2. **Retry after a timeout that actually succeeded server-side** → no duplicate task. (Task 2 test `addTask with existing id is a no-op`.)
3. **Siri time already past today** ("at 3pm" said at 4pm) → scheduled for 3 PM tomorrow and Siri says "tomorrow". (Task 4 test `normalizeDue rolls past times to tomorrow`.)
4. **Owner deletes a board-made event directly in Google Calendar** → later edit/delete of that task doesn't error; event is recreated only if the time changes. (Task 4 test `missing event id is tolerated`.)
5. **Two devices edit the same note at once** → last write wins per field, and the task list never loses a task added on either device. (Task 6 test `merge keeps tasks added on both sides`.)

---

## File Structure

```
ipad-dashboard/
  index.html            markup + CSS only; loads js/*.js and backend/Rules.js, backend/Logic.js
  version.json          {"version": "<n>"} — bump on every deploy
  .gitignore            .board-key, spike/, *.png previews
  serve.ps1             existing local LAN server (dev only)
  js/
    config.js           CONFIG (v1 values + SYNC/ANIMATE/JOKES)
    util.js             $, pad2, store, getJSON, postText, time/date formatting
    api.js              Api (setup, request), Outbox, Sync
    board.js            focus, time blocks, tasks, brain dump UI on top of Logic.js
    calendar.js         agenda, month grid dots, legend, Next-up card
    sprites.js          pixel sprite data, renderer, animation rules, celebrate
    humor.js            rotating friendly lines
    weather.js clock.js art.js   v1 code moved out of index.html unchanged in behavior
    main.js             boot, idle, visibility, update check
  backend/              Apps Script project (clasp root)
    appsscript.json     timeZone America/Phoenix, webapp access ANYONE_ANONYMOUS, Calendar advanced service
    Rules.js            pure: groups, icons, classifyTask, decorateTitle
    Logic.js            pure: state transitions, normalizeDue, routine materialization
    Store.js            Sheet I/O
    Calendar.js         CalendarApp / Advanced Calendar calls
    Routines.js         daily trigger
    Code.js             doGet/doPost router, key check
  tests/
    harness.js          test(), eq(), ok(); prints "ALL PASS <n>" or failures into #results
    unit.html           loads harness + backend/Rules.js + backend/Logic.js + js/*.js + *.test.js
    rules.test.js logic.test.js sync.test.js calendar.test.js sprites.test.js
    run-unit.ps1        headless Edge --dump-dom tests/unit.html; exit 1 unless "ALL PASS"
    es5-check.ps1       JScript parse of every browser-loaded .js; exit 1 on error
    smoke-backend.ps1   curl.exe against deployed /exec using .board-key
  docs/
    SETUP-CHECKLIST.md  owner steps (accounts, iPad, iPhone)
    SIRI-SHORTCUTS.md   owner steps to build the two Shortcuts
```

---

### Task 1: Tooling + Safari 12 ↔ Apps Script spike (throwaway, gate for everything else)

**Files:**
- Create: `.gitignore`, `spike/Code.js`, `spike/appsscript.json`, `spike/cors.html`
- Owner checklist: `docs/SETUP-CHECKLIST.md` (sections "Accounts" and "Spike test")

**Interfaces:**
- Produces: decision recorded in `docs/2026-12-12-synced-board-design.md` § Risks: `WRITE_TRANSPORT = 'post' | 'get'`, used by Task 6 `Api.request`.

- [x] **Step 1:** `git init` in `ipad-dashboard`; `.gitignore` = `.board-key`, `spike/`, `preview.png`, `node_modules/`. Commit v1 as baseline.
- [x] **Step 2:** Install tooling: `winget install OpenJS.NodeJS.LTS GitHub.cli`, then `npm i -g @google/clasp`. Verify `node -v`, `clasp -v`, `gh --version` print versions.
- [x] **Step 3:** Owner steps (write them in SETUP-CHECKLIST.md, walk owner through): create free GitHub account; run `gh auth login` (browser); enable https://script.google.com/home/usersettings "Google Apps Script API: On"; run `clasp login` (browser, owner's Google account).
- [x] **Step 4:** `spike/Code.js`: `doGet(e)` returns `ContentService` JSON `{ok:true, method:'GET', echo:e.parameter}`; `doPost(e)` returns `{ok:true, method:'POST', body:e.postData.contents}`. `clasp create --type webapp --rootDir spike`, `clasp push`, `clasp deploy`; record `/exec` URL.
- [x] **Step 5:** `spike/cors.html` (ES5): three XHR checks shown as huge PASS/FAIL rows: (a) GET `?a=1`, (b) GET with 1.5 KB `text` param, (c) POST `Content-Type: text/plain;charset=utf-8` body `{"x":1}`. Each reads JSON back and verifies echo.
- [x] **Step 6:** Verify on desktop: `serve.ps1` serves spike; headless Edge with iPad UA shows 3× PASS.
- [x] **Step 7:** Owner opens `http://192.168.0.75:8000/spike/cors.html` on the iPad and reads the three results to Claude. Expected: (a) and (b) PASS. If (c) PASS → `WRITE_TRANSPORT='post'`, else `'get'` (writes as GET params; payloads < 1.5 KB; brain dump/blocks chunked by field). If (a) FAILS → stop and revisit design with owner.
- [x] **Step 8:** Record decision in the design doc § Risks; commit `.gitignore`, docs.

---

### Task 2: Shared pure logic + backend store and API

**Files:**
- Create: `tests/harness.js`, `tests/unit.html`, `tests/run-unit.ps1`, `tests/es5-check.ps1`, `backend/Logic.js`, `backend/Store.js`, `backend/Code.js`, `backend/appsscript.json`, `tests/logic.test.js`, `tests/smoke-backend.ps1`

**Interfaces:**
- Consumes: `classifyTask` from Task 3 (stub returning `{group:'normal', emoji:'', sprite:''}` until Task 3 lands — Task 3 is ordered next; implement Task 3 first if executing out of order).
- Produces:
  - State: `{rev:number, board:{focus:'',focusDone:false,morning:'',afternoon:'',evening:'',brainDump:''}, tasks:Task[]}`
  - Task: `{id, text, done, created, completed, due, group, emoji, sprite, eventId, source, order, routineId, routineDate}` (ISO strings or `null`).
  - `applyOp(state, op, nowIso) -> {state, changed:boolean, task:Task|null}` where `op = {action, ...}`; actions: `addTask{id,text,due,source}`, `updateTask{id,fields}`, `completeTask{id,done}`, `deleteTask{id}`, `clearCompleted{}`, `setBoard{key,value}`. Pure, does not mutate input, bumps `rev` only when `changed`.
  - Backend HTTP: `GET/POST /exec?key=K&action=state|calendar|op|ping` ; `op` carries `op=<JSON>`; response `{ok:true, rev, state?, result?}` or `{ok:false, error}`.
  - `loadState() -> State`, `saveState(State)` in Store.js (Sheet "Wall Board Data", tabs `Tasks`, `Board`, `Routines`; created on first run).

- [x] **Step 1: Harness + failing tests** in `tests/logic.test.js`:
  - `addTask appends with group/emoji from classifyTask and rev+1`
  - `addTask with existing id is a no-op` → `changed===false`, rev unchanged, one task.
  - `completeTask sets done and completed timestamp; undo clears completed`
  - `deleteTask removes; unknown id is no-op`
  - `clearCompleted removes only done tasks`
  - `setBoard rejects unknown key` → `changed===false`
  - `applyOp does not mutate input state`
- [x] **Step 2:** Run `powershell -File tests/run-unit.ps1` → FAIL (`applyOp is not defined`).
- [x] **Step 3:** Implement `applyOp` in `backend/Logic.js` (ES5, top-level functions so Apps Script and the browser share it).
- [x] **Step 4:** Run `tests/run-unit.ps1` → `ALL PASS`; run `tests/es5-check.ps1` → no errors.
- [x] **Step 5:** Implement Store.js (whole-tab rewrite on save; `LockService.getScriptLock().waitLock(10000)` around load→apply→save) and Code.js router; key = Script Property `BOARD_KEY`, compared on every request; JSON via `ContentService.MimeType.JSON`. `appsscript.json`: `timeZone: "America/Phoenix"`, `webapp: {executeAs: "USER_DEPLOYING", access: "ANYONE_ANONYMOUS"}`.
- [x] **Step 6:** Generate a 40-char random key into `.board-key`; set it as Script Property via a one-off `setupKey()` run from the editor (owner clicks Run once; Claude gives exact clicks). `clasp push && clasp deploy`.
- [x] **Step 7:** `tests/smoke-backend.ps1`: ping; wrong key → `ok:false`; addTask id `smoke-1` twice → one task; completeTask; deleteTask; state rev increases. Run → all lines "OK".
- [x] **Step 8:** Commit.

---

### Task 3: Rules — color groups, emoji, sprites

**Files:**
- Create: `backend/Rules.js`, `tests/rules.test.js`

**Interfaces:**
- Produces:
  - `RULE_GROUPS`: array of `{id, label, colorId, hex, keywords:string[]}` in priority order urgent, important, health, routine, normal (values from Global Constraints; important keywords: `important, appointment, appt, bill, pay, due, rent`; health: `meds, med, pill, pills, doctor, dr, dentist, workout, gym, exercise, therapy`; urgent: `urgent, asap`).
  - `RULE_ICONS`: array of `{keywords, emoji, sprite}`: pill 💊 (`meds, med, pill, pills, vitamin`), trash 🗑️ (`trash, garbage, bins, recycling`), tooth 🦷 (`dentist, teeth, tooth, floss`), phone 📞 (`call, phone`), coin 💸 (`bill, pay, rent, bank`), dumbbell 💪 (`workout, gym, exercise`), cart 🛒 (`groceries, grocery, shop, store`), basket 🧺 (`laundry`), dog 🐕 (`dog, walk, ben`), heart ❤️ (`doctor, dr, therapy, health`; not 🩺, which is Emoji 12 and shows as a box on iOS 12), cake 🎂 (`birthday`), drop 💧 (`water`). Sprite names: `pill, trash, tooth, phone, coin, dumbbell, cart, basket, dog, heart`; cake/drop have no sprite.
  - `classifyTask(text) -> {group, emoji, sprite, cleanText}` — whole-word, case-insensitive; first matching group wins by priority; `cleanText` strips a leading `urgent`/`important` word.
  - `decorateTitle(text, emoji) -> string` — prefixes once, never doubles.

- [x] **Step 1: Failing tests:**
  - `"urgent call the pharmacy" -> group urgent, emoji 📞, cleanText "call the pharmacy"`
  - `"take meds" -> health, 💊, sprite pill`
  - `"pay electric bill" -> important, 💸, coin`
  - `"walk Ben" -> normal, 🐕, dog`
  - `"take out the trash" -> normal group unless routine-sourced, 🗑️` (routine group comes from the routine record)
  - `"medal ceremony" does not match "med"` (whole words)
  - `"buy milk" -> normal, '' , ''`
  - `decorateTitle("💊 take meds","💊") === "💊 take meds"`
  - `every RULE_ICONS emoji is in IOS12_EMOJI allow-list` (allow-list constant in the test with the 12 emoji above, all Emoji ≤ 11).
- [x] **Step 2:** Run unit tests → FAIL.
- [x] **Step 3:** Implement `backend/Rules.js`; remove the Task 2 stub.
- [x] **Step 4:** Unit tests `ALL PASS`; ES5 check clean.
- [x] **Step 5:** Commit.

---

### Task 4: Calendar — read events, timed tasks → colored alerts

**Files:**
- Create: `backend/Calendar.js`
- Modify: `backend/Logic.js` (add `normalizeDue`), `backend/Code.js` (call calendar sync after ops; `calendar` action), `backend/appsscript.json` (enable Advanced Calendar service v3)
- Test: `tests/logic.test.js`, `tests/smoke-backend.ps1`

**Interfaces:**
- Produces:
  - `normalizeDue(dueIso, nowIso) -> {due:string|null, rolled:boolean}` — null/invalid → `{due:null}`; due more than 1 min in the past → same clock time tomorrow, `rolled:true`.
  - `syncTaskEvent(task) -> eventId|null` (create/move; color via Advanced Calendar `colorId`; reminders `{useDefault:false, overrides:[{method:'popup', minutes:0}]}`; title `decorateTitle(text, emoji)`; 15 min).
  - `deleteTaskEvent(eventId)` — tolerates missing event.
  - `listEvents(days) -> [{id, title, start, end, allDay, hex}]` for primary calendar, today 00:00 → +days; `hex` mapped from event `colorId` via `RULE_GROUPS`, else calendar color.
  - HTTP: `action=calendar&days=7`; `op` results for addTask include `{dueSpoken: "3:00 PM" | "3:00 PM tomorrow"}` for Siri.

- [x] **Step 1: Failing tests:** `normalizeDue rolls past times to tomorrow` (now 16:00, due 15:00 same day → next day 15:00, rolled true); `normalizeDue keeps future times`; `normalizeDue null-safe`.
- [x] **Step 2:** Run → FAIL. **Step 3:** Implement `normalizeDue`; wire into `applyOp` addTask/updateTask. **Step 4:** Run → PASS.
- [x] **Step 5:** Implement Calendar.js; in Code.js after a changed op: addTask/updateTask with due → `syncTaskEvent` and store `eventId`; deleteTask → `deleteTaskEvent`; due cleared → delete event, `eventId=null`.
- [x] **Step 6:** Extend smoke test: add `smoke-cal "important test appointment"` due now+2h → response has `eventId`; `calendar` action lists it with hex `#E39B5B`; delete task → event gone; **`missing event id is tolerated`**: delete the event via a debug-only action `debugDeleteEvent` (enabled only when Script Property `DEBUG=1`), then deleteTask → `ok:true`.
- [x] **Step 7:** `clasp push && clasp deploy`; run smoke → all OK; owner confirms phone buzzed (Google Calendar app) for a test 2 min out.
- [x] **Step 8:** Commit.

---

### Task 5: Routines (trash Tuesday night)

**Files:**
- Create: `backend/Routines.js`
- Modify: `backend/Logic.js` (`routineTasksForDate`), `backend/Store.js` (Routines tab I/O), `tests/logic.test.js`

**Interfaces:**
- Produces:
  - Routine: `{id, text, days:number[] (0=Sun), time:"HH:MM", group, active}`; seed `{id:'r-trash', text:'Take out the trash', days:[2], time:'19:00', group:'routine', active:true}`.
  - `routineTasksForDate(routines, tasks, dateIso) -> Task[]` — new tasks for active routines on that weekday, id `routineId + '-' + YYYY-MM-DD`, due that date at `time`, `source:'routine'`, group from routine; skips if that id exists.
  - `dailyRoutineJob()` (time trigger 04:00) applies them; `ensureRoutineEvents()` creates one weekly recurring event per routine (colorId from group, popup at start), storing its id in Script Properties `routineEvent_<id>`; routine tasks therefore do **not** get individual events.
  - `installTriggers()` idempotent.

- [x] **Step 1: Failing tests:** `Tuesday produces trash task due 19:00`; `Wednesday produces none`; `running twice does not duplicate`; `inactive routine ignored`.
- [x] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS.
- [x] **Step 5:** Implement Routines.js; skip `syncTaskEvent` when `source==='routine'`. Push, run `installTriggers` + `ensureRoutineEvents` once (owner clicks Run in editor, Claude gives clicks). Verify in Google Calendar app: yellow "🗑️ Take out the trash" every Tuesday 7 PM.
- [x] **Step 6:** Commit.

---

### Task 6: Dashboard restructure + sync layer

**Files:**
- Create: `js/config.js`, `js/util.js`, `js/api.js`, `js/board.js`, `js/weather.js`, `js/clock.js`, `js/art.js`, `js/main.js`, `tests/sync.test.js`
- Modify: `index.html` (strip inline script; add `<script src>` tags in order: config, util, backend/Rules, backend/Logic, api, humor, sprites, calendar, weather, clock, art, board, main; add setup screen markup)

**Interfaces:**
- Consumes: `applyOp`, State/Task shapes (Task 2); `WRITE_TRANSPORT` (Task 1).
- Produces:
  - `Api.isConfigured() -> boolean`, `Api.configure(url, key)`, `Api.request(action, params, cb(err, data))`.
  - `Outbox.enqueue(op)` (persists to localStorage `dash.outbox`), `Outbox.flush(cb)` — sends in order, removes each only on `ok:true`, stops at first network error.
  - `Sync.pollIntervalMs(mode) -> number` where mode ∈ `'active'|'idle'|'art'|'night'` → 60000 / 300000 / 300000 / 900000.
  - `Sync.merge(localState, remoteState, pendingOps) -> State` — returns remote with pending ops re-applied via `applyOp` (so local unsent edits win, server wins otherwise).
  - `Board.render(state)`, `Board.onChange(fn)`; every UI action = `applyOp` locally + `Outbox.enqueue(op)` + render. Client generates task ids `'t' + Date.now().toString(36) + random`.
  - Status line text: `"Synced just now" | "Synced N min ago" | "Offline — saved on this iPad"`.

- [x] **Step 1: Failing tests:**
  - `outbox survives reload and resends in order` (enqueue 3, re-read from storage, flush against fake transport → calls in order; failing 2nd call leaves ops 2–3).
  - `merge keeps tasks added on both sides` (remote has task A, pending addTask B → both present).
  - `merge: pending setBoard overrides remote focus`.
  - `pollIntervalMs per mode` exact values above.
- [x] **Step 2:** Run → FAIL. **Step 3:** Implement api.js (inject transport for tests). **Step 4:** Run → PASS.
- [x] **Step 5:** Move v1 code into weather/clock/art/main/board unchanged in behavior; board reads/writes through `applyOp` + Outbox; v1 localStorage data (`dash.tasks`, `dash.focus`, `dash.plan*`, `dash.brainDump`) migrated once into the first sync as ops.
- [x] **Step 6:** Setup screen: two big fields (URL, key) + "Connect" → `ping`; on success hide forever; on failure friendly message.
- [x] **Step 7:** Verify: unit `ALL PASS`; ES5 check clean; headless Edge (iPad UA) against deployed backend: add task on page → appears in Sheet; add via smoke script → appears on page within one poll; v1 features still visible (clock, weather, art).
- [x] **Step 8:** Commit.

---

### Task 6b: Design direction (frontend-design guidance) — owner picks a look

**Files:**
- Create: `docs/design-direction.md`, `mockups/a.html`, `mockups/b.html`, `mockups/c.html`, `mockups/*.png`
- Modify (after owner picks): `index.html` CSS tokens

Follow `frontend-design` (C:\Users\adamb\.claude\plugins\cache\claude-plugins-official\frontend-design\1.1.1\skills\frontend-design\SKILL.md). Owner's brief wins where it pins things: charcoal `#121417` base, rounded corners, calm/low clutter, big targets, color groups, retro animated sprites, Ben.

- [x] **Step 1:** Write `docs/design-direction.md`: subject ("an ADHD-friendly home wall board with a retro-game soul"), 4–6 named hex palette (keeping `#121417` and the five group colors), type (one self-hosted pixel display face used sparingly — e.g. OFL "Press Start 2P" or "Silkscreen" as woff — plus one highly legible text face; Safari 12 supports woff), layout wireframes in ASCII, principles. Remove v1 generic tells: all-caps tracked eyebrows, identical cards everywhere, "A · B · C" meta strings. One memorable element (proposed: Focus box + star sprite); everything else quiet.
- [x] **Step 2:** Review the plan against the brief; note what was revised and why.
- [x] **Step 3:** Build 3 static mockups (same real content: focus "Call the pharmacy", tasks incl. 💊 meds due in 20 min, 🗑️ trash, 🐕 walk Ben, Next up "Dentist in 45 min") at 1024×768; screenshot each ×2; check all fonts ≤ 60 KB total and render in ES5/Safari-12-safe CSS.
- [x] **Step 4:** Owner picks one (or mixes); record choice in `docs/design-direction.md`; apply tokens to `index.html`; Tasks 7–9 use these tokens.
- [x] **Step 5:** Commit.

---

### Task 7: Calendar panel, Next up, legend

**Files:**
- Create: `js/calendar.js`, `tests/calendar.test.js`
- Modify: `index.html` (Next-up card under Focus; calendar panel agenda + grid + legend), `js/art.js` (art clock shows next event)

**Interfaces:**
- Consumes: `Api.request('calendar', {days:7})`, `RULE_GROUPS`.
- Produces:
  - `nextUp(events, tasks, nowMs) -> {title, startMs, hex, sprite}|null` — earliest of today's not-ended timed events and undone due tasks today; ignores all-day.
  - `formatCountdown(ms) -> string` — `"now"` (<1 min or started), `"in 12 min"`, `"in 1 hr 5 min"`, `"at 7:00 PM"` (> 3 h).
  - `monthDots(events, year, month) -> {dayNumber: hex[]}` (max 3 per day).

- [x] **Step 1: Failing tests:** `nextUp picks earliest upcoming`; `nextUp ignores all-day and finished`; `formatCountdown` cases above; `monthDots caps at 3`.
- [x] **Step 2–4:** FAIL → implement → PASS.
- [x] **Step 5:** UI: agenda (today + next 6 days, each row colored bar + emoji/sprite + time), grid dots, legend row (5 colored dots with labels), Next-up card hidden when null; calendar fetched every 15 min.
- [x] **Step 6:** Verify in headless Edge with real calendar; screenshot `preview.png` at 1024×768 ×2; commit.

---

### Task 8: Retro animated sprites + humor

**Files:**
- Create: `js/sprites.js`, `js/humor.js`, `tests/sprites.test.js`
- Modify: `js/board.js`, `js/calendar.js`, `index.html` (CSS for sprite strip, celebrate burst)

**Interfaces:**
- Produces:
  - `SPRITES[name] = {w:16, h:16, palette:{char:'#hex'}, frames:[string[] /*16 rows of 16 chars, '.'=transparent*/]}` for `pill, trash, tooth, phone, coin, dumbbell, cart, basket, dog, heart, star`; 2–4 frames each per spec (pill wobble/sparkle, trash lid flap, tooth gleam, phone ring, coin spin, dumbbell lift, cart wheels, dog wag, heart beat, star twinkle). Limited NES-like palette. **dog = Ben: body `#1B1B1F`, highlight `#4A4A55`, eye/nose readable on `#1A1D22`.**
  - `renderSprite(name, px) -> HTMLElement` — inline SVG horizontal strip of frames (`<rect>` per pixel, `shape-rendering="crispEdges"`) inside an overflow-hidden box; animated via CSS keyframes with `steps(framesCount)` at ~4 fps when class `anim` is set.
  - `shouldAnimate(task, nowMs, mode, animSetting) -> boolean` — `'off'` → false; mode `night|art|phone` → false; `'always'` → true; `'due-only'` → due within 30 min or overdue and not done.
  - `Sprites.apply(listOfEls)` enforces max 3 animated (soonest due first).
  - `celebrate(el)` — one-shot jump + 8-bit pixel burst, removed after 800 ms.
  - `Humor.pick(kind) -> string`, kinds `added, allDone, empty` (lines incl. "Added. Future you says thanks.", "Got it — it's on the wall.", "Everything's done. Suspiciously productive. 😎"); returns neutral line when `CONFIG.JOKES === false`.

- [x] **Step 1: Failing tests:** every sprite has 16×16 frames and only palette chars; `shouldAnimate` table (due in 20 min → true; 45 min → false; overdue → true; done → false; night → false; off → false; always → true); `max 3 animated`; `Humor.pick respects JOKES=false`.
- [x] **Step 2–4:** FAIL → implement → PASS.
- [x] **Step 5:** Wire: task rows show sprite (fallback emoji, else none); Focus box star; Next-up sprite; check-off → `celebrate`. Re-evaluate `shouldAnimate` on each 15 s tick.
- [x] **Step 6:** Verify: render a sprite gallery page `tests/sprites.html` in headless Edge, screenshot, inspect (Ben black, crisp edges); ES5 check; commit.

---

### Task 9: Phone view

**Files:**
- Modify: `index.html` (CSS `@media (max-width: 600px)`), `js/main.js` (mode `'phone'` when `window.innerWidth <= 600`: no weather fetch, no Art Mode, no night overlay, no idle timer)

- [x] **Step 1:** Test in `tests/sync.test.js`: `detectMode(width=390) === 'phone'`, `detectMode(1024) === 'active'`.
- [x] **Step 2–4:** FAIL → implement `detectMode(widthPx) -> 'phone'|'active'` → PASS.
- [x] **Step 5:** Layout: Focus, Next up, Tasks (add + check), Brain dump; 56 px targets.
- [x] **Step 6:** Verify headless Edge at 390×844 screenshot; commit.

---

### Task 10: Hosting + self-update

**Files:**
- Create: `version.json`
- Modify: `js/main.js` (`checkForUpdate()`), `docs/SETUP-CHECKLIST.md`

**Interfaces:**
- Produces: `checkForUpdate()` every 30 min: GET `version.json?ts=<now>`; if differs from the version loaded at boot and Art Mode/night or idle ≥ 3 min → flush outbox, then `location.reload()`.

- [ ] **Step 1:** `gh repo create ipad-dashboard --public --source . --push`; enable Pages (`gh api -X POST repos/{owner}/ipad-dashboard/pages -f source[branch]=main -f source[path]=/`). Verify `https://<user>.github.io/ipad-dashboard/` returns 200 and contains no key (grep for the `.board-key` value in the deployed HTML/JS → none).
- [x] **Step 2:** Implement `checkForUpdate`; bump `version.json`, push; verify headless page reloads after forced check.
- [ ] **Step 3:** Owner checklist: on iPad open the GitHub Pages URL in Safari → setup screen (URL + key, Claude reads both aloud/copies) → Add to Home Screen → delete old home-screen icon → Auto-Lock Never, brightness 30–40%, Guided Access optional.
- [x] **Step 4:** Stop `serve.ps1` background server; commit.

---

### Task 11: Siri Shortcuts + end-to-end acceptance

**Files:**
- Create: `docs/SIRI-SHORTCUTS.md`

- [x] **Step 1:** Write owner steps for **"Add to my board"**: Dictate Text → Get Dates from Input → If has date: format ISO 8601 → Get Contents of URL (`WRITE_TRANSPORT` method, `action=op`, `op={"action":"addTask","id":"s<timestamp>","text":<dictated>,"due":<iso or empty>,"source":"siri"}`, `key`) → Get Dictionary Value `result.message` → Speak Text. Backend `result.message` = humor "added" line + (due ? " I'll remind you at " + dueSpoken : "").
- [x] **Step 2:** Write owner steps for **"What's on my board"**: Get Contents of URL `action=state` → speak `result.spoken` (backend adds `spoken`: focus + open count + first three task texts).
- [x] **Step 3:** Add `message` / `spoken` to Code.js; smoke test asserts both present.
- [ ] **Step 4:** Owner also installs Google Calendar app on iPhone, signs in, notifications on.
- [ ] **Step 5: Acceptance with owner** (each observed, not assumed): "Hey Siri, add to my board — urgent call the pharmacy at 3pm" → red row with phone sprite on wall within ~1 min, red event in Google Calendar, phone buzzes at 3; check off on iPad → celebrate burst, done on phone view; Claude adds "walk Ben" via smoke script → Ben sprite appears; Tuesday trash routine visible; night dim and Art Mode unchanged.
- [ ] **Step 6:** Commit, push, bump version.

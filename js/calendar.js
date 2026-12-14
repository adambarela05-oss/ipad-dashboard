/* ==========================================================================
   CALENDAR — Google Calendar events on the board:
   "Coming up" list, colored dots on the month grid, and the big "Next up".
   Events come from the Google script (action "calendar"), refreshed every few
   minutes and saved on the device so the board still shows them offline.
   ========================================================================== */
var cal = { timer: null };
var CAL_DAYS = 7;
var CAL_REFRESH_MS = 5 * 60 * 1000;
var TASK_GRACE_MS = 60 * 60 * 1000;   // an undone task stays "next" for an hour after its time

/* ---------- pure helpers (tested in tests/calendar.test.js) ---------- */

/* Start of an event as a Date. All-day dates ("2026-12-16") are local days, not UTC. */
function eventStart(e) { return calParse_(e.start); }
function eventEnd(e) { return calParse_(e.end); }
function calParse_(s) {
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(s);
}

/* Calendar titles for tasks start with their emoji ("💊 Take meds"); drop it for display. */
function eventTitle(e) { return String(e.title || '').replace(/^[^A-Za-z0-9(]+/, '') || String(e.title || ''); }

/* "now", "in 12 min", "in 1 hr 5 min", "in 2 hr", or "at 7:00 PM" when more than 3 hours away. */
function formatCountdown(startMs, nowMs) {
  var mins = Math.round((startMs - nowMs) / 60000);
  if (mins < 1) { return 'now'; }
  if (mins < 60) { return 'in ' + mins + ' min'; }
  if (mins <= 180) {
    var h = Math.floor(mins / 60), m = mins % 60;
    return 'in ' + h + ' hr' + (m ? ' ' + m + ' min' : '');
  }
  return 'at ' + formatTimeShort(new Date(startMs));
}

/* Minutes (ms / 60000) at which tasks are due: an event at one of these is that task's reminder. */
function taskMinutes_(tasks) {
  var out = {}, i, s;
  for (i = 0; i < (tasks || []).length; i++) {
    s = tasks[i].due ? new Date(tasks[i].due).getTime() : NaN;
    if (!isNaN(s)) { out[Math.floor(s / 60000)] = true; }
  }
  return out;
}

/* Earliest of today's not-finished timed events and undone tasks due today.
   An event at the same minute as a task is that task's own reminder, so the
   task decides (done task = nothing next). -> {title, startMs, hex, sprite, emoji} or null */
function nextUp(events, tasks, nowMs) {
  var today = dateKey(new Date(nowMs)), best = null, taskMins = taskMinutes_(tasks), i, s, e, t, c;
  function consider(item) { if (!best || item.startMs < best.startMs) { best = item; } }
  for (i = 0; i < (tasks || []).length; i++) {
    t = tasks[i];
    s = t.due ? new Date(t.due).getTime() : NaN;
    if (isNaN(s) || t.done || dateKey(new Date(s)) !== today || s + TASK_GRACE_MS <= nowMs) { continue; }
    if (t.stack && Number(t.step) !== 1) { continue; }   // a stack is named by its first step
    consider({ title: t.text, startMs: s, hex: groupById(t.group).hex, sprite: t.sprite || '', emoji: t.emoji || '' });
  }
  for (i = 0; i < (events || []).length; i++) {
    e = events[i];
    if (e.allDay) { continue; }
    s = eventStart(e).getTime();
    if (isNaN(s) || taskMins[Math.floor(s / 60000)]) { continue; }
    if (dateKey(new Date(s)) !== today || eventEnd(e).getTime() <= nowMs) { continue; }
    c = classifyTask(e.title || '');
    consider({ title: eventTitle(e), startMs: s, hex: e.hex || groupById(c.group).hex, sprite: c.sprite, emoji: c.emoji });
  }
  return best;
}

/* ---------- loading events from Google ---------- */

function setEvents(events) {
  Board.events = events || [];
  Board.heroSig = null;
  Board.render(Sync.state);
}

function loadEvents() {
  clearTimeout(cal.timer);
  if (!Api.isConfigured()) { return; }
  Api.request('calendar', { days: CAL_DAYS }, function (err, data) {
    if (!err && data && data.events) {
      store.set('calEvents', { ts: Date.now(), events: data.events });
      setEvents(data.events);
    }
    cal.timer = setTimeout(loadEvents, Math.max(CAL_REFRESH_MS, Sync.pollIntervalMs(currentMode())));
  });
}

function initCalendar() {
  var cached = store.get('calEvents', null);
  setEvents(cached && cached.events ? cached.events : []);
  loadEvents();
}

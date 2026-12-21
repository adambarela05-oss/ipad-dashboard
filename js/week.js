/* ==========================================================================
   WEEK — pure logic for the week view (tested in tests/week.test.js).
   Seven day columns starting today. Each column holds calendar events and
   board tasks for that day; undone tasks from earlier days carry to Today.
   Strict ES5.
   ========================================================================== */

/* The local day a task belongs to: its due day, else its chosen day. */
function taskDay(task) {
  if (task && task.due) {
    var d = new Date(task.due);
    if (!isNaN(d.getTime())) { return dateKey(d); }
  }
  return (task && task.day) || null;
}

/* True when a calendar event is only the board's own copy of a task:
   tagged with that task's id; a routine's weekly event on a day its routine
   task exists; or (events from an older backend, no tags) same minute and
   same title as a timed task. */
function eventIsTaskCopy(e, tasks) {
  var i, t, s = eventStart(e).getTime(), day, title;
  if (isNaN(s)) { return false; }
  day = dateKey(new Date(s));
  title = eventTitle(e).toLowerCase();
  for (i = 0; i < (tasks || []).length; i++) {
    t = tasks[i];
    if (e.taskId) { if (t.id === e.taskId) { return true; } continue; }
    if (e.routineId) { if (t.routineId === e.routineId && t.routineDate === day) { return true; } continue; }
    if (t.due && Math.floor(new Date(t.due).getTime() / 60000) === Math.floor(s / 60000) &&
        String(t.text || '').toLowerCase() === title) { return true; }
  }
  return false;
}

/* "3 PM" / "3:30 PM" — short time for notes. */
function weekShortTime_(d) {
  var h = d.getHours(), m = d.getMinutes(), ap = h < 12 ? 'AM' : 'PM';
  h = h % 12 || 12;
  return h + (m ? ':' + pad2(m) : '') + ' ' + ap;
}

function weekTaskItem_(t, note) {
  var s = t.due ? new Date(t.due).getTime() : NaN;
  return {
    kind: 'task', id: t.id, title: t.text, emoji: t.emoji || '',
    hex: groupById(t.group).hex, group: groupById(t.group).id,
    time: isNaN(s) ? '' : formatTimeShort(new Date(s)), startMs: isNaN(s) ? null : s, endMs: isNaN(s) ? null : s + 30 * 60000,
    done: !!t.done, past: false, note: note || '', allDay: false
  };
}

function weekEventItem_(e, nowMs) {
  var title = eventTitle(e), c = classifyTask(title), s = eventStart(e);
  var group = e.group || c.group;
  return {
    kind: 'event', id: e.id, title: title, emoji: c.emoji || '',
    hex: e.hex || groupById(group).hex, group: groupById(group).id,
    time: e.allDay ? 'All day' : formatTimeShort(s), startMs: e.allDay ? null : s.getTime(), endMs: e.allDay ? null : eventEnd(e).getTime(),
    done: false, past: eventEnd(e).getTime() <= nowMs, note: '', allDay: !!e.allDay
  };
}

/* Sort rank: all-day, timed, untimed tasks, carried; then done/past. */
function weekRank_(it) {
  if (it.done || it.past) { return 4; }
  if (it.note) { return 3; }
  if (it.allDay) { return 0; }
  return it.startMs === null ? 2 : 1;
}

/* -> [{ key, label, isToday, items: [Item] }] — 7 columns, today first. */
function weekColumns(events, tasks, nowMs) {
  var now = new Date(nowMs);
  return dayColumns_(events, tasks, nowMs, new Date(now.getFullYear(), now.getMonth(), now.getDate()), 7, true);
}

/* n day columns from the local day `start`. With carry, undone tasks from
   before today move to the first column (the week view); without it every
   task stays on its own day (the month view). */
function dayColumns_(events, tasks, nowMs, start, n, carry) {
  var now = new Date(nowMs), cols = [], byKey = {}, i, d, e, t, k, col, off;
  var todayK = dateKey(now);
  for (i = 0; i < n; i++) {
    d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    k = dateKey(d);
    off = Math.round((d.getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86400000);
    col = { key: k, label: off === 0 ? 'Today' : (off === 1 ? 'Tomorrow' : DAYS[d.getDay()]), isToday: k === todayK, items: [] };
    if (!carry) { col.title = DAYS[d.getDay()] + ', ' + MONTHS[d.getMonth()] + ' ' + d.getDate(); }
    cols.push(col); byKey[k] = col;
  }
  tasks = tasks || [];

  for (i = 0; i < tasks.length; i++) {
    t = tasks[i];
    if (t.stack) { continue; }
    k = taskDay(t);
    if (!k) { continue; }
    if (carry && k < todayK) {
      if (t.done) { continue; }
      var when = t.due ? new Date(t.due) : null;
      var dayName = DAYS[(when || calParse_(k)).getDay()].substr(0, 3);
      cols[0].items.push(weekTaskItem_(t, when ? 'missed ' + weekShortTime_(when) + ' ' + dayName : 'from ' + dayName));
    } else if (byKey[k]) {
      byKey[k].items.push(weekTaskItem_(t, ''));
    }
  }

  for (i = 0; i < (events || []).length; i++) {
    e = events[i];
    if (e.stack || eventIsTaskCopy(e, tasks)) { continue; }
    var s = eventStart(e);
    if (isNaN(s.getTime())) { continue; }
    var eEnd = eventEnd(e);
    if (!e.allDay && dateKey(new Date(eEnd.getTime() - 1)) !== dateKey(s)) {
      // a timed event over several days: first day at its time, middle days
      // "All day", last day "until <time>"
      var lastK = dateKey(new Date(eEnd.getTime() - 1)), guard2 = 0, it;
      d = new Date(s.getFullYear(), s.getMonth(), s.getDate());
      do {
        k = dateKey(d);
        if (byKey[k]) {
          it = weekEventItem_(e, nowMs);
          if (k !== dateKey(s)) {
            it.startMs = null;
            if (k === lastK) { it.time = 'until ' + formatTimeShort(eEnd); } else { it.time = 'All day'; it.allDay = true; }
          }
          byKey[k].items.push(it);
        }
        d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
      } while (k < lastK && ++guard2 < 40);
      continue;
    }
    if (e.allDay) {
      var end = eventEnd(e), guard = 0;
      d = s;
      do {
        if (byKey[dateKey(d)]) { byKey[dateKey(d)].items.push(weekEventItem_(e, nowMs)); }
        d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
      } while (d < end && ++guard < 40);
    } else if (byKey[dateKey(s)]) {
      byKey[dateKey(s)].items.push(weekEventItem_(e, nowMs));
    }
  }

  for (i = 0; i < cols.length; i++) {
    cols[i].items.sort(function (a, b) {
      var ra = weekRank_(a), rb = weekRank_(b);
      if (ra !== rb) { return ra - rb; }
      return (a.startMs === null ? Infinity : a.startMs) - (b.startMs === null ? Infinity : b.startMs);
    });
  }
  return cols;
}

/* Tasks with no day, no time and no stack: the "To do" strip. */
function todoTasks(tasks) {
  var out = [], i;
  for (i = 0; i < (tasks || []).length; i++) {
    if (!tasks[i].due && !tasks[i].day && !tasks[i].stack) { out.push(tasks[i]); }
  }
  return out.sort(function (a, b) { return a.order - b.order; });
}

/* -> { shown: first max items, more: how many are left } */
function capItems(items, max) {
  return { shown: items.slice(0, max), more: Math.max(0, items.length - max) };
}

/* Day choices in the add sheet: Today, Tomorrow, the next 5 weekdays, No day.
   -> [{ key: 'YYYY-MM-DD' | '', label }] */
function addDayChips(nowMs) {
  var now = new Date(nowMs), out = [], i, d;
  for (i = 0; i < 7; i++) {
    d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    out.push({ key: dateKey(d), label: i === 0 ? 'Today' : (i === 1 ? 'Tomorrow' : DAYS[d.getDay()]) });
  }
  out.push({ key: '', label: 'No day' });
  return out;
}

/* The addTask op for what was entered in the add sheet, or null without text.
   dayKey '' + a time means today at that time. time is 'HH:MM' or ''. */
function addTaskOp(text, dayKey, time, id, nowMs) {
  var t = String(text || '').replace(/^\s+|\s+$/g, '');
  if (!t) { return null; }
  var day = dayKey || null, due = null, m = /^(\d{1,2}):(\d{2})/.exec(time || '');
  if (m) {
    if (!day) { day = dateKey(new Date(nowMs === undefined ? Date.now() : nowMs)); }
    var p = calParse_(day);
    due = new Date(p.getFullYear(), p.getMonth(), p.getDate(), +m[1], +m[2]).toISOString();
  }
  return { action: 'addTask', id: id, text: t, day: day, due: due, source: 'ipad' };
}

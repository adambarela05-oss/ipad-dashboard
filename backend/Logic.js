/* ==========================================================================
   Board logic: pure state transitions. No storage, no network.
   Shared by the Google Apps Script backend AND the iPad (strict ES5).

   State: { rev, board: {focus, focusDone, morning, afternoon, evening, brainDump}, tasks: [Task] }
   Task:  { id, text, done, created, completed, due, group, emoji, sprite,
            eventId, source, order, routineId, routineDate,
            day ('YYYY-MM-DD' or null), stack, step, auto }
   ========================================================================== */

var BOARD_KEYS = ['focus', 'focusDone', 'morning', 'afternoon', 'evening', 'brainDump'];
var TEXT_LIMIT = 5000;   // max characters for any one text field

function emptyState() {
  return {
    rev: 0,
    board: { focus: '', focusDone: false, morning: '', afternoon: '', evening: '', brainDump: '' },
    tasks: []
  };
}

function cloneState_(s) { return JSON.parse(JSON.stringify(s)); }

function findTaskIndex(tasks, id) {
  for (var i = 0; i < tasks.length; i++) { if (tasks[i].id === id) { return i; } }
  return -1;
}

function trim_(s) { return String(s === undefined || s === null ? '' : s).replace(/^\s+|\s+$/g, ''); }

/* Due times: anything more than 1 minute in the past moves to the same clock
   time tomorrow (Siri "at 3pm" said at 4pm means 3pm tomorrow).
   -> { due: ISO string | null, rolled: boolean } */
function normalizeDue(dueIso, nowIso) {
  if (!dueIso) { return { due: null, rolled: false }; }
  var due = new Date(dueIso).getTime();
  var now = new Date(nowIso).getTime();
  if (isNaN(due)) { return { due: null, rolled: false }; }
  var rolled = false, guard = 0;
  while (due < now - 60000 && guard < 8) { due += 24 * 60 * 60 * 1000; rolled = true; guard++; }
  return { due: new Date(due).toISOString(), rolled: rolled };
}

function result_(state, changed, task, extra) {
  var r = { state: state, changed: changed, task: task || null };
  if (extra) { for (var k in extra) { r[k] = extra[k]; } }
  if (changed) { state.rev = (state.rev || 0) + 1; }
  return r;
}

/* Routines: which tasks should appear on `dateStr` (YYYY-MM-DD, local).
   routine = { id, text, days:[0..6, 0=Sun], time:'HH:MM', group, active }
   offset = local UTC offset like '-07:00' (Arizona). -> [addTask op] */
function routineTasksForDate(routines, tasks, dateStr, offset) {
  var ops = [];
  var weekday = new Date(dateStr + 'T12:00:00Z').getUTCDay();
  for (var i = 0; i < routines.length; i++) {
    var r = routines[i];
    if (!r.active || r.days.indexOf(weekday) < 0) { continue; }
    var id = r.id + '-' + dateStr;
    if (findTaskIndex(tasks, id) > -1) { continue; }
    var op = {
      action: 'addTask', id: id, text: r.text,
      due: new Date(dateStr + 'T' + r.time + ':00' + offset).toISOString(),
      group: r.group || 'routine', source: 'routine',
      routineId: r.id, routineDate: dateStr
    };
    if (r.stack) { op.stack = r.stack; op.step = Number(r.step) || null; op.auto = r.auto || null; }
    ops.push(op);
  }
  return ops;
}

/* Only plain routines and the first step of a stack get a calendar event
   (so the phone buzzes once per stack, not once per step). */
function routineWantsEvent(r) { return !!r.active && (!r.stack || Number(r.step) === 1); }

/* Seed rows not yet in the Routines tab — only on the very first setup, so
   rows the owner deletes later stay deleted. */
function missingSeedRows(seedRows, existingIds, alreadySeeded) {
  if (alreadySeeded) { return []; }
  var out = [];
  for (var i = 0; i < seedRows.length; i++) { if (existingIds.indexOf(String(seedRows[i][0])) < 0) { out.push(seedRows[i]); } }
  return out;
}

/* The days the "calendar" action lists: `days` (1-42, default 7) local days
   from fromKey ('YYYY-MM-DD'), or from today when fromKey is missing.
   -> { from: Date, to: Date, fromKey } */
function calendarWindow(days, fromKey, nowMs) {
  var n = (days === undefined || days === null || days === '' || isNaN(Number(days))) ? 7 : Number(days), m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(fromKey || '')), now = new Date(nowMs), from, to;
  n = Math.max(1, Math.min(42, Math.floor(n)));
  from = m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(now.getFullYear(), now.getMonth(), now.getDate());
  to = new Date(from.getFullYear(), from.getMonth(), from.getDate() + n);
  var p2 = function (x) { return x < 10 ? '0' + x : '' + x; };
  return { from: from, to: to, fromKey: from.getFullYear() + '-' + p2(from.getMonth() + 1) + '-' + p2(from.getDate()) };
}

function dayOrNull_(v) { return /^\d{4}-\d\d-\d\d$/.test(String(v || '')) ? String(v) : null; }

/* Routine tasks from earlier days quietly disappear (no pile-up of old chores).
   -> [deleteTask op] */
function routineCleanupOps(tasks, dateStr) {
  var ops = [];
  for (var i = 0; i < tasks.length; i++) {
    var t = tasks[i];
    if (t.source === 'routine' && t.routineDate && t.routineDate < dateStr) {
      ops.push({ action: 'deleteTask', id: t.id });
    }
  }
  return ops;
}

/* Apply one operation. Never mutates the input.
   -> { state, changed, task, [rolled] } */
function applyOp(state, op, nowIso) {
  var s = cloneState_(state || emptyState());
  var tasks = s.tasks, i, t;
  op = op || {};

  switch (op.action) {

    case 'addTask': {
      var text = trim_(op.text);
      if (!op.id || !text) { return result_(s, false); }
      i = findTaskIndex(tasks, op.id);
      if (i > -1) { return result_(s, false, tasks[i]); }           // retry of a saved add
      var c = classifyTask(text);
      var d = normalizeDue(op.due, nowIso);
      var maxOrder = 0;
      for (var k = 0; k < tasks.length; k++) { if (tasks[k].order > maxOrder) { maxOrder = tasks[k].order; } }
      t = {
        id: String(op.id), text: c.cleanText.substr(0, TEXT_LIMIT), done: false,
        created: nowIso, completed: null, due: d.due,
        group: op.group || c.group, emoji: c.emoji, sprite: c.sprite,
        eventId: null, source: op.source || 'ipad', order: maxOrder + 1,
        routineId: op.routineId || null, routineDate: op.routineDate || null,
        day: dayOrNull_(op.day), stack: op.stack || null,
        step: Number(op.step) || null, auto: op.auto || null
      };
      tasks.push(t);
      return result_(s, true, t, { rolled: d.rolled });
    }

    case 'updateTask': {
      i = findTaskIndex(tasks, op.id);
      if (i < 0) { return result_(s, false); }
      t = tasks[i];
      var f = op.fields || {}, changed = false;
      if (f.text !== undefined && trim_(f.text) && trim_(f.text) !== t.text) {
        var c2 = classifyTask(trim_(f.text));
        t.text = c2.cleanText.substr(0, TEXT_LIMIT); t.emoji = c2.emoji; t.sprite = c2.sprite;
        if (f.group === undefined && t.source !== 'routine') { t.group = c2.group; }
        changed = true;
      }
      if (f.due !== undefined) {
        var d2 = normalizeDue(f.due, nowIso);
        if (d2.due !== t.due) { t.due = d2.due; changed = true; }
      }
      if (f.day !== undefined) {
        var dy = dayOrNull_(f.day);
        if (dy !== (t.day || null)) { t.day = dy; changed = true; }
      }
      if (f.group !== undefined && f.group !== t.group) { t.group = groupById(f.group).id; changed = true; }
      // eventId is set only by the server (Calendar.js), never by devices.
      return result_(s, changed, t);
    }

    case 'completeTask': {
      i = findTaskIndex(tasks, op.id);
      if (i < 0) { return result_(s, false); }
      t = tasks[i];
      var done = op.done === true || op.done === 'true';
      if (t.done === done) { return result_(s, false, t); }
      t.done = done; t.completed = done ? nowIso : null;
      return result_(s, true, t);
    }

    case 'deleteTask': {
      i = findTaskIndex(tasks, op.id);
      if (i < 0) { return result_(s, false); }
      t = tasks.splice(i, 1)[0];
      return result_(s, true, t);
    }

    case 'clearCompleted': {
      var keep = [];
      for (i = 0; i < tasks.length; i++) { if (!tasks[i].done) { keep.push(tasks[i]); } }
      var removed = tasks.length - keep.length;
      s.tasks = keep;
      return result_(s, removed > 0, null, { removed: removed });
    }

    case 'setBoard': {
      if (BOARD_KEYS.indexOf(op.key) < 0) { return result_(s, false); }
      var v = op.key === 'focusDone' ? (op.value === true || op.value === 'true')
                                     : String(op.value === undefined || op.value === null ? '' : op.value).substr(0, TEXT_LIMIT);
      if (s.board[op.key] === v) { return result_(s, false); }
      s.board[op.key] = v;
      return result_(s, true);
    }

    default:
      return result_(s, false);
  }
}

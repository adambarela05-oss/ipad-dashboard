/* ==========================================================================
   Routines: chores that repeat (v1: trash on Tuesday night).
   - Stored in the Sheet's "Routines" tab (owner can add rows there).
     days = weekday numbers, comma separated (0=Sun 1=Mon 2=Tue ... 6=Sat)
   - A daily 4 AM job puts today's routine tasks on the board and clears
     yesterday's ones.
   - Each routine has ONE weekly repeating calendar event with an alert, so
     the phone buzzes even if the board is off.
   ========================================================================== */

var ROUTINE_COLS = ['id', 'text', 'days', 'time', 'group', 'active', 'stack', 'step', 'auto'];
var ROUTINE_SEED = [['r-trash', 'Take out the trash', '2', '19:00', 'routine', 'true', '', '', '']];
/* Morning habit stack: steps shown in order at the top of the board.
   Workdays 8:30 AM with overdraft reports; weekends 10:00 AM without. */
var STACK_SEED = [
  ['s-wk-1', 'Take meds & vitamins',     '1,2,3,4,5', '08:30', 'health',  'true', 'morning', '1', ''],
  ['s-wk-2', 'Review the board',         '1,2,3,4,5', '08:30', 'routine', 'true', 'morning', '2', 'touch'],
  ['s-wk-3', 'Review overdraft reports', '1,2,3,4,5', '08:30', 'routine', 'true', 'morning', '3', ''],
  ['s-we-1', 'Take meds & vitamins',     '0,6',       '10:00', 'health',  'true', 'morning', '1', ''],
  ['s-we-2', 'Review the board',         '0,6',       '10:00', 'routine', 'true', 'morning', '2', 'touch']
];
var DAY_CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

function loadRoutines() {
  var sh = tab_('Routines');
  var rows = sh.getDataRange().getValues();
  if (rows.length < 2 || !rows[0][0]) {
    sh.clearContents();
    sh.getRange(1, 1, 1 + ROUTINE_SEED.length, ROUTINE_COLS.length)
      .setNumberFormat('@').setValues([ROUTINE_COLS].concat(ROUTINE_SEED));
    sh.getRange(1, 1, 1, ROUTINE_COLS.length).setFontWeight('bold');
    sh.setFrozenRows(1);
    rows = sh.getDataRange().getValues();
  }
  var out = [];
  for (var i = 1; i < rows.length; i++) {
    if (!rows[i][0]) { continue; }
    var days = String(rows[i][2]).split(',');
    var nums = [];
    for (var d = 0; d < days.length; d++) { if (days[d] !== '') { nums.push(Number(days[d])); } }
    out.push({
      id: String(rows[i][0]), text: String(rows[i][1]), days: nums,
      time: String(rows[i][3]), group: String(rows[i][4] || 'routine'),
      active: rows[i][5] === true || String(rows[i][5]).toLowerCase() === 'true',
      stack: String(rows[i][6] || ''), step: Number(rows[i][7]) || 0, auto: String(rows[i][8] || '')
    });
  }
  return out;
}

/* Adds the stack columns (if the tab predates them) and any missing seed rows. */
function ensureStackSeed_() {
  loadRoutines();   // creates the tab with headers if empty
  var sh = tab_('Routines');
  sh.getRange(1, 1, 1, ROUTINE_COLS.length).setNumberFormat('@').setValues([ROUTINE_COLS]).setFontWeight('bold');
  var rows = sh.getDataRange().getValues(), ids = [], i;
  for (i = 1; i < rows.length; i++) { ids.push(String(rows[i][0])); }
  var add = missingSeedRows(STACK_SEED, ids, props_().getProperty('STACK_SEEDED') === '1');
  props_().setProperty('STACK_SEEDED', '1');
  if (add.length) {
    sh.getRange(rows.length + 1, 1, add.length, ROUTINE_COLS.length).setNumberFormat('@').setValues(add);
  }
  return add.length;
}

function localToday_() { return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd'); }
function localOffset_() {   // e.g. '-07:00'
  var z = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'Z');   // -0700
  return z.substr(0, 3) + ':' + z.substr(3, 2);
}

/* Runs every day at ~4 AM (and on demand). */
function dailyRoutineJob() {
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var state = loadState(), today = localToday_();
    var ops = routineCleanupOps(state.tasks, today)
      .concat(routineTasksForDate(loadRoutines(), state.tasks, today, localOffset_()));
    var changed = false, now = new Date().toISOString();
    for (var i = 0; i < ops.length; i++) {
      var r = applyOp(state, ops[i], now);
      if (r.changed) { changed = true; state = r.state; }
    }
    if (changed) { saveState(state); }
    return ops.length;
  } finally { lock.releaseLock(); }
}

/* One weekly repeating event per active routine (created once, kept in sync). */
function ensureRoutineEvents() {
  var routines = loadRoutines(), tz = Session.getScriptTimeZone(), made = 0;
  for (var i = 0; i < routines.length; i++) {
    var r = routines[i], propKey = 'routineEvent_' + r.id;
    var existing = props_().getProperty(propKey);
    if (!routineWantsEvent(r)) {
      if (existing) { deleteTaskEvent(existing); props_().deleteProperty(propKey); }
      continue;
    }
    // first occurrence: next matching weekday from today (today counts)
    var first = null;
    for (var k = 0; k < 7 && !first; k++) {
      var day = new Date(Date.now() + k * 86400000);
      var wd = Number(Utilities.formatDate(day, tz, 'u')) % 7;   // u: 1=Mon..7=Sun
      if (r.days.indexOf(wd) > -1) { first = Utilities.formatDate(day, tz, 'yyyy-MM-dd'); }
    }
    if (!first) { continue; }
    var byday = [];
    for (var d = 0; d < r.days.length; d++) { byday.push(DAY_CODES[r.days[d]]); }
    var hm = r.time.split(':');
    var endMin = Number(hm[0]) * 60 + Number(hm[1]) + EVENT_MINUTES;
    var end = ('0' + Math.floor(endMin / 60)).slice(-2) + ':' + ('0' + (endMin % 60)).slice(-2);
    var c = classifyTask(r.text);
    var resource = {
      summary: decorateTitle(r.text, c.emoji),
      description: 'Routine from your Wall Board',
      start: { dateTime: first + 'T' + r.time + ':00', timeZone: tz },
      end: { dateTime: first + 'T' + end + ':00', timeZone: tz },
      recurrence: ['RRULE:FREQ=WEEKLY;BYDAY=' + byday.join(',')],
      colorId: groupById(r.group).colorId,
      status: 'confirmed',
      reminders: { useDefault: false, overrides: REMINDERS },
      extendedProperties: { 'private': { wallBoardRoutineId: r.id, wallBoardStack: r.stack || '' } }
    };
    var id = null;
    if (existing) { try { id = Calendar.Events.patch(resource, CAL_ID, existing).id; } catch (e) { id = null; } }
    if (!id) { id = Calendar.Events.insert(resource, CAL_ID).id; made++; }
    props_().setProperty(propKey, id);
  }
  return made;
}

/* Installs the daily 4 AM trigger once. */
function installTriggers() {
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === 'dailyRoutineJob') { return false; }
  }
  ScriptApp.newTrigger('dailyRoutineJob').timeBased().everyDays(1).atHour(4).create();
  return true;
}

/* One call sets everything up; safe to repeat. */
function setupRoutines_() {
  var stackRowsAdded = ensureStackSeed_();
  return {
    ok: true,
    stackRowsAdded: stackRowsAdded,
    triggerInstalled: installTriggers(),
    eventsCreated: ensureRoutineEvents(),
    tasksTouched: dailyRoutineJob()
  };
}

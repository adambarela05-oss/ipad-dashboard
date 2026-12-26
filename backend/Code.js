/* ==========================================================================
   Wall Board backend — web app entry point.
   Every request needs ?key=<secret>. Actions:
     ping                       -> { ok, version }
     state                      -> { ok, rev, state, spoken }      (spoken: for Siri)
     op   (op=<JSON op>)        -> { ok, rev, changed, result }   (result.message: for Siri)
     ops  (ops=<JSON [op,...]>) -> { ok, rev, results: [...] }   (outbox batches)
     add  (text=..., due=ISO?)  -> { ok, message }      (Siri: "Add to my board")
     summary                    -> { ok, spoken }       (Siri: "What's on my board")
     calendar (days=1-42, from=YYYY-MM-DD?) -> { ok, events, from }  (from: first day listed)
     claimKey (newKey=...)      -> one-time: sets the secret if none is set yet
   Reads use GET; writes may use GET params or a text/plain POST JSON body.
   ========================================================================== */

var BACKEND_VERSION = '3';

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) { return json_(handle_(e && e.parameter ? e.parameter : {})); }

function doPost(e) {
  var p = {}, k;
  if (e && e.parameter) { for (k in e.parameter) { p[k] = e.parameter[k]; } }
  if (e && e.postData && e.postData.contents) {
    try {
      var body = JSON.parse(e.postData.contents);
      for (k in body) { p[k] = body[k]; }
    } catch (err) { /* not JSON: ignore */ }
  }
  return json_(handle_(p));
}

function parseMaybe_(v) { return typeof v === 'string' ? JSON.parse(v) : v; }

function handle_(p) {
  try {
    if (p.action === 'claimKey') { return claimKey_(p.newKey); }
    if (!checkKey_(p.key)) { return { ok: false, error: 'bad key' }; }
    switch (p.action) {
      case 'ping':  return { ok: true, version: BACKEND_VERSION };
      case 'state': { var s = loadState(); return { ok: true, rev: s.rev, state: s, spoken: spokenSummary(s) }; }
      case 'add':   return siriAdd_(p);
      case 'summary': return { ok: true, spoken: spokenSummary(loadState()) };
      case 'calendar': return { ok: true, events: listEvents(p.days, p.from), from: calendarWindow(p.days, p.from, Date.now()).fromKey };
      case 'setupRoutines': return setupRoutines_();
      case 'routines': return { ok: true, routines: loadRoutines() };
      case 'debugDeleteEvent': return debugDeleteEvent_(p.id);
      case 'op':    return runOps_([parseMaybe_(p.op)], false);
      case 'ops':   return runOps_(parseMaybe_(p.ops), true);
      default:      return { ok: false, error: 'unknown action' };
    }
  } catch (err) {
    return { ok: false, error: String(err && err.message ? err.message : err) };
  }
}

function checkKey_(key) {
  var real = props_().getProperty('BOARD_KEY');
  return !!real && !!key && String(key) === real;
}

/* Lets Claude set the secret once, right after the first deploy. */
function claimKey_(newKey) {
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    if (props_().getProperty('BOARD_KEY')) { return { ok: false, error: 'key already set' }; }
    if (!newKey || String(newKey).length < 32) { return { ok: false, error: 'key too short' }; }
    props_().setProperty('BOARD_KEY', String(newKey));
    return { ok: true };
  } finally { lock.releaseLock(); }
}

/* Applies ops in order under one lock, saves once. */
function runOps_(ops, many) {
  if (!ops || !ops.length) { return { ok: false, error: 'no ops' }; }
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var state = loadState(), results = [], anyChange = false;
    for (var i = 0; i < ops.length; i++) {
      var before = state;
      var r = applyOp(state, ops[i], new Date().toISOString());
      if (r.changed) { afterOp_(ops[i], r, before); anyChange = true; }
      state = r.state;
      results.push({ changed: r.changed, task: r.task, rolled: !!r.rolled, dueSpoken: r.dueSpoken || '',
                     message: replyFor_(ops[i], r) });
    }
    if (anyChange) { saveState(state); }
    if (many) { return { ok: true, rev: state.rev, results: results }; }
    return { ok: true, rev: state.rev, changed: results[0].changed, result: results[0] };
  } finally { lock.releaseLock(); }
}

function siriAdd_(p) {
  var op = siriAddOp(p.text, p.due, new Date().getTime());
  if (!op) { return { ok: false, message: 'I didn\'t catch anything to add.' }; }
  var r = runOps_([op], false);
  return { ok: r.ok, id: op.id, message: r.result ? r.result.message : 'Something went wrong.' };
}

/* A short sentence Siri can speak back after a change. */
function replyFor_(op, r) {
  var jokes = props_().getProperty('JOKES') !== '0';
  if (op.action === 'addTask') {
    if (!r.changed) { return 'That one is already on your board.'; }
    return addedMessage(r.task && r.task.due ? (r.dueSpoken || spokenDue(r.task.due)) : '', jokes);
  }
  return r.changed ? 'Done.' : 'Nothing changed.';
}

/* Side effects after a successful change: keep Google Calendar in step with
   timed tasks. Routine tasks use their own recurring event (Routines.js). */
function afterOp_(op, r, before) {
  var t;
  if (op.action === 'addTask' || op.action === 'updateTask') {
    t = r.task;
    if (!t || t.source === 'routine') { return; }
    if (t.due && !t.done) {
      try { t.eventId = syncTaskEvent(t); }
      catch (err) { console.error('Calendar: ' + err); }   // still save the task; a retry would make double events
    } else if (!t.due && t.eventId) {
      deleteTaskEvent(t.eventId); t.eventId = null;
    }
    if (t.due) { r.dueSpoken = spokenDue(t.due); }
  } else if (op.action === 'deleteTask') {
    t = r.task;
    if (t && t.eventId && t.source !== 'routine') { deleteTaskEvent(t.eventId); }
  }
}

/* Smoke-test helper: removes the calendar event of a smoke-test task only,
   to prove the board copes when an event was deleted by hand. */
function debugDeleteEvent_(taskId) {
  if (String(taskId).indexOf('smoke-') !== 0) { return { ok: false, error: 'smoke tasks only' }; }
  var s = loadState(), i = findTaskIndex(s.tasks, taskId);
  if (i < 0 || !s.tasks[i].eventId) { return { ok: false, error: 'no event' }; }
  deleteTaskEvent(s.tasks[i].eventId);
  return { ok: true };
}

/* Owner runs this ONCE from the script editor so Google asks for permission
   (Sheets, Calendar, triggers) in one go. It also creates the Sheet. */
function authorize() {
  spreadsheet_();
  CalendarApp.getDefaultCalendar().getName();
  ScriptApp.getProjectTriggers();
  Logger.log('All set! You can close this tab.');
}

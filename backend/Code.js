/* ==========================================================================
   Wall Board backend — web app entry point.
   Every request needs ?key=<secret>. Actions:
     ping                       -> { ok, version }
     state                      -> { ok, rev, state }
     op   (op=<JSON op>)        -> { ok, rev, changed, result }
     ops  (ops=<JSON [op,...]>) -> { ok, rev, results: [...] }   (outbox batches)
     claimKey (newKey=...)      -> one-time: sets the secret if none is set yet
   Reads use GET; writes may use GET params or a text/plain POST JSON body.
   ========================================================================== */

var BACKEND_VERSION = '1';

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
      case 'state': { var s = loadState(); return { ok: true, rev: s.rev, state: s }; }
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
      results.push({ changed: r.changed, task: r.task, rolled: !!r.rolled });
    }
    if (anyChange) { saveState(state); }
    if (many) { return { ok: true, rev: state.rev, results: results }; }
    return { ok: true, rev: state.rev, changed: results[0].changed, result: results[0] };
  } finally { lock.releaseLock(); }
}

/* Hook for side effects after a successful change (calendar sync lands here in step 4). */
function afterOp_(op, r, before) { }

/* Owner runs this ONCE from the script editor so Google asks for permission
   (Sheets, Calendar, triggers) in one go. It also creates the Sheet. */
function authorize() {
  spreadsheet_();
  CalendarApp.getDefaultCalendar().getName();
  ScriptApp.getProjectTriggers();
  Logger.log('All set! You can close this tab.');
}

/* ==========================================================================
   TRANSITION — the 5-minute "start wrapping up" warning (pure logic,
   tested in tests/transition.test.js). Strict ES5.
   ========================================================================== */

var TRANSITION_LEAD_MS = 5 * 60000;    // show this long before the start
var TRANSITION_HOLD_MS = 10 * 60000;   // keep "Now: ..." this long after the start

/* The one item to warn about right now, or null.
   dismissed: { id: msWhenDismissed }.
   -> null | { id, title, phase: 'soon'|'now', minutes } */
function transitionBand(events, tasks, nowMs, dismissed) {
  var best = null, taskIds = {}, i, t, e, s;
  dismissed = dismissed || {};
  tasks = tasks || [];
  function consider(id, title, start) {
    if (dismissed[id] || nowMs < start - TRANSITION_LEAD_MS || nowMs >= start + TRANSITION_HOLD_MS) { return; }
    if (!best || start < best.start) { best = { id: id, title: title, start: start }; }
  }
  for (i = 0; i < tasks.length; i++) {
    t = tasks[i];
    taskIds[t.id] = true;
    if (t.done || !t.due) { continue; }
    if (t.stack && Number(t.step) !== 1) { continue; }
    s = new Date(t.due).getTime();
    if (isNaN(s)) { continue; }
    consider(t.id, t.stack ? t.stack.charAt(0).toUpperCase() + t.stack.substr(1) + ': ' + t.text : t.text, s);
  }
  for (i = 0; i < (events || []).length; i++) {
    e = events[i];
    if (e.allDay || e.stack || (e.taskId && taskIds[e.taskId])) { continue; }
    s = eventStart(e).getTime();
    if (isNaN(s)) { continue; }
    consider(e.id, eventTitle(e), s);
  }
  if (!best) { return null; }
  var soon = nowMs < best.start;
  return { id: best.id, title: best.title, phase: soon ? 'soon' : 'now',
           minutes: soon ? Math.ceil((best.start - nowMs) / 60000) : 0 };
}

function bandText(band) {
  return band.phase === 'soon'
    ? 'In ' + band.minutes + ' min: ' + band.title + '. Start wrapping up.'
    : 'Now: ' + band.title;
}

/* Forget dismissals older than a day. */
function pruneDismissed(dismissed, nowMs) {
  var out = {}, k;
  for (k in dismissed) {
    if (dismissed.hasOwnProperty(k) && nowMs - dismissed[k] < 24 * 3600000) { out[k] = dismissed[k]; }
  }
  return out;
}

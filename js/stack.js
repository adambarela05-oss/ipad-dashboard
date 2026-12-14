/* ==========================================================================
   STACK — habit stacks (e.g. the morning routine) shown as steps at the top
   of the board (pure logic, tested in tests/stack.test.js). Strict ES5.
   ========================================================================== */

var STACK_NOON_HOUR = 12;          // an unfinished stack quietly hides at noon
var STACK_DONE_SHOW_MS = 60000;    // "Morning done" shows this long
var STACK_LEAD_MS = 5 * 60000;     // appears 5 minutes before its first step

/* Today's stack, or null when it should not be on screen.
   -> null | { name, label, steps: [{ id, text, done, current, auto }], allDone } */
function stackView(tasks, nowMs, name) {
  var now = new Date(nowMs), today = dateKey(now), mine = [], i, t;
  for (i = 0; i < (tasks || []).length; i++) {
    t = tasks[i];
    if (t.stack === name && taskDay(t) === today) { mine.push(t); }
  }
  if (!mine.length) { return null; }
  mine.sort(function (a, b) { return (Number(a.step) || 0) - (Number(b.step) || 0); });

  var firstDue = mine[0].due ? new Date(mine[0].due).getTime() : new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  var noon = new Date(now.getFullYear(), now.getMonth(), now.getDate(), STACK_NOON_HOUR).getTime();
  if (nowMs < firstDue - STACK_LEAD_MS || nowMs >= noon) { return null; }

  var steps = [], allDone = true, lastDone = 0, currentSet = false, c;
  for (i = 0; i < mine.length; i++) {
    t = mine[i];
    if (!t.done) { allDone = false; }
    c = t.completed ? new Date(t.completed).getTime() : 0;
    if (c > lastDone) { lastDone = c; }
    steps.push({ id: t.id, text: t.text, done: !!t.done, current: !t.done && !currentSet, auto: t.auto || '' });
    if (!t.done) { currentSet = true; }
  }
  if (allDone && nowMs - lastDone >= STACK_DONE_SHOW_MS) { return null; }
  return { name: name, label: name.charAt(0).toUpperCase() + name.substr(1), steps: steps, allDone: allDone };
}

/* The step to check off when the board is touched: the current step, if it
   is marked auto 'touch' and the step before it is done. -> id | null */
function stackAutoStep(view) {
  if (!view) { return null; }
  for (var i = 0; i < view.steps.length; i++) {
    if (view.steps[i].current) {
      return view.steps[i].auto === 'touch' && i > 0 && view.steps[i - 1].done ? view.steps[i].id : null;
    }
  }
  return null;
}

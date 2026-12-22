/* Sleep and wake sent from the phone (js/padsleep.js). */
function padT(mode, y, m, d, h, mi) { return { mode: mode, at: new Date(y, m - 1, d, h, mi || 0).getTime() }; }
function padAt(d, h, mi) { return new Date(2026, 11, d, h, mi || 0).getTime(); }
test('a sleep lasts until the next morning', function () {
  var c = padT('sleep', 2026, 12, 22, 20);
  eq(padSent(c, padAt(22, 21)), true); eq(padSent(c, padAt(23, 6)), true); eq(padSent(c, padAt(23, 6, 31)), false);
  eq(padSent(padT('sleep', 2026, 12, 22, 2), padAt(22, 7)), false);
});
test('the iPad sleeps by itself at night and a wake lasts an hour', function () {
  eq(padAsleep(null, padAt(22, 21)), false); eq(padAsleep(null, padAt(22, 23)), true);
  var w = padT('wake', 2026, 12, 22, 23);
  eq(padAsleep(w, padAt(22, 23, 30)), false); eq(padAsleep(w, padAt(23, 0, 5)), true); eq(padAsleep(w, padAt(23, 9)), false);
});
test('the command survives the trip and shows up nowhere', function () {
  var s = applyOp(emptyState(), { action: 'addTask', id: PAD_ID, text: 'sleep 1797900000000', stack: 'screen' }, nowIso()).state;
  s = applyOp(s, { action: 'completeTask', id: PAD_ID, done: true }, nowIso()).state;
  eq(padCommand(s.tasks), { mode: 'sleep', at: 1797900000000 });
  s = applyOp(s, { action: 'updateTask', id: PAD_ID, fields: { text: 'wake 1797900000001' } }, nowIso()).state;
  eq(padCommand(s.tasks), { mode: 'wake', at: 1797900000001 }); eq(s.tasks.length, 1);
  eq(todoTasks(s.tasks).length, 0); eq(spokenSummary(s), 'Your board is clear.');
});

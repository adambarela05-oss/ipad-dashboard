/* Sleep and wake sent from the phone (js/padsleep.js). */
function padT(mode, y, m, d, h, mi) { return { mode: mode, at: new Date(y, m - 1, d, h, mi || 0).getTime() }; }
function padAt(d, h, mi) { return new Date(2026, 11, d, h, mi || 0).getTime(); }
test('a sleep lasts until the next morning', function () {
  var c = padT('sleep', 2026, 12, 22, 20);
  eq(padSent(c, padAt(22, 21)), true); eq(padSent(c, padAt(23, 6)), true); eq(padSent(c, padAt(23, 7, 1)), false);
  eq(padSent(padT('sleep', 2026, 12, 22, 2), padAt(22, 7, 1)), false);
});
test('the iPad sleeps by itself at night and a wake lasts an hour', function () {
  eq(padAsleep(null, padAt(22, 22, 59)), false); eq(padAsleep(null, padAt(22, 23)), true);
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
test('weekdays 11 PM to 7 AM, weekend mornings until 10', function () {   // Dec 25, 2026 is a Friday
  function n(d, h, m) { return isNight(new Date(2026, 11, d, h, m || 0)); }
  eq([n(25, 6, 59), n(25, 7), n(25, 22, 59), n(25, 23)], [true, false, false, true]);
  eq([n(26, 9, 59), n(26, 10), n(27, 9, 59), n(27, 10), n(27, 23), n(28, 6, 59), n(28, 7)], [true, false, true, false, true, true, false]);
});
test('times changed on the phone are used, also after midnight', function () {
  eq(padTimes([{ id: PAD_TIMES_ID, text: 'times 00:30 08:00 22:00 09:00' }]), { bed: '00:30', up: '08:00', bedWe: '22:00', upWe: '09:00' });
  eq(padTimes([]), null);
  nightTimes = { bed: '00:30', up: '08:00', bedWe: '22:00', upWe: '09:00' };
  function n(d, h, m) { return isNight(new Date(2026, 11, d, h, m || 0)); }
  try { eq([n(25, 23, 59), n(26, 0, 29), n(26, 0, 30), n(26, 8, 59), n(26, 9), n(26, 22), n(28, 7, 59), n(28, 8), n(29, 0, 10)], [false, false, true, true, false, true, true, false, false]); }
  finally { nightTimes = null; }
  eq(sayTimes(CONFIG.SLEEP_TIMES), ['Mon\u2013Fri: 11 PM to 7 AM', 'Sat & Sun: 11 PM to 10 AM']);
});

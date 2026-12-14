/* 5-minute transition warning (js/transition.js). Monday Dec 14 2026. */
function tAt(h, m, s) { return new Date(2026, 11, 14, h, m || 0, s || 0).getTime(); }
function tIso(h, m) { return new Date(tAt(h, m)).toISOString(); }
function tTask(id, h, m, extra) {
  var t = { id: id, text: id, done: false, due: tIso(h, m) };
  for (var k in extra) { t[k] = extra[k]; }
  return t;
}
function tEv(id, h, m, extra) {
  var e = { id: id, title: id, start: tIso(h, m), end: tIso(h, m + 30), allDay: false, taskId: '', stack: '' };
  for (var k in extra) { e[k] = extra[k]; }
  return e;
}

test('nothing within 5 min -> null', function () {
  eq(transitionBand([tEv('Dentist', 10, 0)], [], tAt(9, 54), {}), null);
});
test('task due in 5 min -> soon, minutes 5', function () {
  eq(transitionBand([], [tTask('Dentist', 10, 0)], tAt(9, 55), {}), { id: 'Dentist', title: 'Dentist', phase: 'soon', minutes: 5 });
});
test('due in 2.5 min -> minutes 3', function () {
  eq(transitionBand([], [tTask('a', 10, 0)], tAt(9, 57, 30), {}).minutes, 3);
});
test('at start -> now', function () {
  eq(transitionBand([], [tTask('a', 10, 0)], tAt(10, 0), {}).phase, 'now');
});
test('9 min after start -> now', function () {
  eq(transitionBand([tEv('e', 10, 0)], [], tAt(10, 9), {}).phase, 'now');
});
test('10 min after start -> null', function () {
  eq(transitionBand([tEv('e', 10, 0)], [], tAt(10, 10), {}), null);
});
test('dismissed id -> null', function () {
  eq(transitionBand([tEv('e', 10, 0)], [], tAt(9, 57), { e: tAt(9, 56) }), null);
});
test('done task never warns', function () {
  eq(transitionBand([], [tTask('a', 10, 0, { done: true })], tAt(9, 57), {}), null);
});
test('all-day events never warn', function () {
  eq(transitionBand([{ id: 'x', title: 'Trip', start: '2026-12-14', end: '2026-12-15', allDay: true }], [], tAt(0, 2), {}), null);
});
test('event of a board task does not double the task', function () {
  var b = transitionBand([tEv('ev', 10, 0, { taskId: 't1' })], [tTask('t1', 10, 0)], tAt(9, 58), {});
  eq(b.id, 't1');
  eq(transitionBand([tEv('ev', 10, 0, { taskId: 't1' })], [tTask('t1', 10, 0)], tAt(9, 58), { t1: 1 }), null);
});
test("stack task title is 'Morning: Take meds & vitamins'", function () {
  var b = transitionBand([], [tTask('s1', 8, 30, { text: 'Take meds & vitamins', stack: 'morning', step: 1 })], tAt(8, 26), {});
  eq(b.title, 'Morning: Take meds & vitamins');
});
test('stack steps 2 and 3 never warn', function () {
  eq(transitionBand([], [tTask('s2', 8, 30, { stack: 'morning', step: 2 }), tTask('s3', 8, 30, { stack: 'morning', step: 3 })], tAt(8, 28), {}), null);
});
test('stack events never warn (the stack task does)', function () {
  eq(transitionBand([tEv('se', 8, 30, { stack: 'morning' })], [], tAt(8, 28), {}), null);
});
test('sooner of two wins', function () {
  eq(transitionBand([tEv('later', 10, 3)], [tTask('sooner', 10, 1)], tAt(9, 59), {}).id, 'sooner');
});
test('bandText for soon and now', function () {
  eq(bandText({ title: 'Dentist', phase: 'soon', minutes: 5 }), 'In 5 min: Dentist. Start wrapping up.');
  eq(bandText({ title: 'Dentist', phase: 'soon', minutes: 1 }), 'In 1 min: Dentist. Start wrapping up.');
  eq(bandText({ title: 'Dentist', phase: 'now', minutes: 0 }), 'Now: Dentist');
});
test('pruneDismissed drops entries older than 24 h', function () {
  var now = tAt(12, 0);
  eq(pruneDismissed({ old: now - 25 * 3600000, fresh: now - 3600000 }, now), { fresh: now - 3600000 });
});

test('routine event does not repeat the warning of its routine task', function () {
  var task = tTask('r-trash-2026-12-14', 19, 0, { text: 'Take out the trash', routineId: 'r-trash', routineDate: '2026-12-14' });
  var ev = tEv('evRec', 19, 0, { title: 'Take out the trash', routineId: 'r-trash' });
  eq(transitionBand([ev], [task], tAt(18, 57), { 'r-trash-2026-12-14': 1 }), null);
  task.done = true;
  eq(transitionBand([ev], [task], tAt(18, 57), {}), null);
});

test('untagged event of a task (old backend) does not double the warning', function () {
  var ev = tEv('old', 10, 0, { title: '🦷 Dentist' });
  eq(transitionBand([ev], [tTask('t1', 10, 0, { text: 'Dentist' })], tAt(9, 58), { t1: 1 }), null);
});

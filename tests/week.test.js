/* Week view logic (js/week.js). Monday Dec 14 2026, 9:00 AM local. */
function wAt(d, h, m) { return new Date(2026, 11, d, h || 0, m || 0); }
var W_NOW = wAt(14, 9).getTime();
function wTask(id, extra) {
  var t = { id: id, text: id, done: false, due: null, day: null, group: 'normal', emoji: '', order: 1 };
  for (var k in extra) { t[k] = extra[k]; }
  return t;
}
function colOf(cols, id) {
  for (var c = 0; c < cols.length; c++) {
    for (var i = 0; i < cols[c].items.length; i++) { if (cols[c].items[i].id === id) { return c; } }
  }
  return -1;
}
function itemOf(cols, id) { var c = colOf(cols, id), i; for (i = 0; c > -1 && i < cols[c].items.length; i++) { if (cols[c].items[i].id === id) { return cols[c].items[i]; } } return null; }
function ids(col) { var out = []; for (var i = 0; i < col.items.length; i++) { out.push(col.items[i].id); } return out; }

test('weekColumns returns 7 days starting today', function () {
  var cols = weekColumns([], [], W_NOW), labels = [];
  for (var i = 0; i < cols.length; i++) { labels.push(cols[i].label); }
  eq(labels, ['Today', 'Tomorrow', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']);
  eq([cols[0].isToday, cols[1].isToday, cols[0].key], [true, false, '2026-12-14']);
});

test('day task lands on its day', function () {
  eq(colOf(weekColumns([], [wTask('a', { day: '2026-12-16' })], W_NOW), 'a'), 2);
});

test('timed task lands on its due day with time', function () {
  var cols = weekColumns([], [wTask('a', { due: wAt(15, 15).toISOString() })], W_NOW);
  eq(colOf(cols, 'a'), 1);
  eq(itemOf(cols, 'a').time, '3:00 PM');
});

test('stack tasks are not in columns', function () {
  eq(colOf(weekColumns([], [wTask('s', { due: wAt(14, 8, 30).toISOString(), stack: 'morning', step: 1 })], W_NOW), 's'), -1);
});

test('event of a board task is skipped, routine event is shown, stack event is skipped', function () {
  var evs = [
    { id: 'e1', title: 'Pharmacy', start: wAt(14, 15).toISOString(), end: wAt(14, 15, 15).toISOString(), allDay: false, taskId: 't1', routineId: '', stack: '' },
    { id: 'e2', title: '🗑️ Take out the trash', start: wAt(15, 19).toISOString(), end: wAt(15, 19, 15).toISOString(), allDay: false, taskId: '', routineId: 'r-trash', stack: '' },
    { id: 'e3', title: 'Take meds', start: wAt(16, 8, 30).toISOString(), end: wAt(16, 8, 45).toISOString(), allDay: false, taskId: '', routineId: 's-wk-1', stack: 'morning' }
  ];
  var cols = weekColumns(evs, [wTask('t1', { due: wAt(14, 15).toISOString() })], W_NOW);
  eq([colOf(cols, 'e1'), colOf(cols, 'e2'), colOf(cols, 'e3'), colOf(cols, 't1')], [-1, 1, -1, 0]);
  eq(itemOf(cols, 'e2').title, 'Take out the trash');
});

test('missed timed task carries to Today', function () {
  var cols = weekColumns([], [wTask('m', { due: wAt(12, 15).toISOString() })], W_NOW);
  eq(colOf(cols, 'm'), 0);
  eq(itemOf(cols, 'm').note, 'missed 3 PM Sat');
});

test('missed untimed day task carries to Today', function () {
  var cols = weekColumns([], [wTask('f', { day: '2026-12-12' })], W_NOW);
  eq([colOf(cols, 'f'), itemOf(cols, 'f').note], [0, 'from Sat']);
});

test('done task from an earlier day is not carried', function () {
  eq(colOf(weekColumns([], [wTask('d', { day: '2026-12-12', done: true })], W_NOW), 'd'), -1);
});

test('done items sort after open ones; carried last among open', function () {
  var tasks = [
    wTask('done1', { day: '2026-12-14', done: true }),
    wTask('late', { due: wAt(14, 17).toISOString() }),
    wTask('early', { due: wAt(14, 10).toISOString() }),
    wTask('untimed', { day: '2026-12-14' }),
    wTask('carried', { day: '2026-12-13' })
  ];
  eq(ids(weekColumns([], tasks, W_NOW)[0]), ['early', 'late', 'untimed', 'carried', 'done1']);
});

test('ended events are past and sort after open items', function () {
  var evs = [{ id: 'old', title: 'Standup', start: wAt(14, 7).toISOString(), end: wAt(14, 7, 30).toISOString(), allDay: false }];
  var cols = weekColumns(evs, [wTask('a', { day: '2026-12-14' })], W_NOW);
  eq(ids(cols[0]), ['a', 'old']);
  eq(itemOf(cols, 'old').past, true);
  eq(itemOf(cols, 'a').past, false);
});

test('all-day event spans its days and sorts before timed items', function () {
  var evs = [{ id: 'trip', title: 'Trip', start: '2026-12-15', end: '2026-12-17', allDay: true }];
  var cols = weekColumns(evs, [wTask('a', { due: wAt(15, 8).toISOString() })], W_NOW);
  eq([ids(cols[1]), ids(cols[2]), ids(cols[3])], [['trip', 'a'], ['trip'], []]);
  eq(cols[1].items[0].time, 'All day');
});

test('weekColumns crosses the year', function () {
  var cols = weekColumns([], [wTask('ny', { day: '2027-01-01' })], new Date(2026, 11, 29, 9).getTime());
  eq([cols[6].key, colOf(cols, 'ny')], ['2027-01-04', 3]);
});

test('task items carry emoji, group color and kind', function () {
  var it = itemOf(weekColumns([], [wTask('a', { day: '2026-12-14', emoji: '💊', group: 'health' })], W_NOW), 'a');
  eq([it.kind, it.emoji, it.group, it.hex, it.done], ['task', '💊', 'health', groupById('health').hex, false]);
});

test('taskDay: due wins over day', function () {
  eq(taskDay({ due: wAt(16, 9).toISOString(), day: '2026-12-20' }), '2026-12-16');
  eq(taskDay({ day: '2026-12-20' }), '2026-12-20');
  eq(taskDay({}), null);
});

test('todoTasks: only undated, unstacked tasks, by order', function () {
  var tasks = [wTask('b', { order: 2 }), wTask('a', { order: 1 }), wTask('c', { day: '2026-12-15' }),
               wTask('d', { due: wAt(15, 9).toISOString() }), wTask('s', { stack: 'morning' })];
  var out = todoTasks(tasks), got = [];
  for (var i = 0; i < out.length; i++) { got.push(out[i].id); }
  eq(got, ['a', 'b']);
});

test('capItems shows up to max and counts the rest', function () {
  var r = capItems([1, 2, 3, 4, 5], 3);
  eq([r.shown, r.more], [[1, 2, 3], 2]);
  eq(capItems([1, 2], 3).more, 0);
});

test('addDayChips gives 8 chips ending in No day', function () {
  var chips = addDayChips(W_NOW), labels = [];
  for (var i = 0; i < chips.length; i++) { labels.push(chips[i].label); }
  eq(labels, ['Today', 'Tomorrow', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday', 'No day']);
  eq([chips[0].key, chips[7].key], ['2026-12-14', '']);
});

test('addTaskOp: day only, day + time, no day + time, nothing', function () {
  var o = addTaskOp('dentist', '2026-12-16', '10:00', 'x1');
  eq([o.day, o.due], ['2026-12-16', new Date(2026, 11, 16, 10, 0).toISOString()]);
  o = addTaskOp('groceries', '2026-12-16', '', 'x2');
  eq([o.day, o.due], ['2026-12-16', null]);
  o = addTaskOp('call', '', '15:30', 'x3', W_NOW);
  eq([o.day, o.due], ['2026-12-14', new Date(2026, 11, 14, 15, 30).toISOString()]);
  o = addTaskOp('bike', '', '', 'x4');
  eq([o.day, o.due, o.text, o.source, o.action, o.id], [null, null, 'bike', 'ipad', 'addTask', 'x4']);
  eq(addTaskOp('   ', '', '', 'x5'), null);
});

/* ---- final review fixes ---- */
test('routine event is hidden on the day its routine task exists', function () {
  var ev = { id: 'evRec', title: '🗑️ Take out the trash', start: wAt(14, 19).toISOString(), end: wAt(14, 19, 15).toISOString(), allDay: false, taskId: '', routineId: 'r-trash', stack: '' };
  var task = wTask('r-trash-2026-12-14', { text: 'Take out the trash', due: wAt(14, 19).toISOString(), routineId: 'r-trash', routineDate: '2026-12-14', source: 'routine' });
  eq(ids(weekColumns([ev], [task], W_NOW)[0]), ['r-trash-2026-12-14']);
});

test('untagged event of a timed task (old backend) is hidden by time + title', function () {
  var ev = { id: 'old', title: '🦷 Dentist', start: wAt(14, 15).toISOString(), end: wAt(14, 15, 15).toISOString(), allDay: false };
  var other = { id: 'other', title: 'Team call', start: wAt(14, 15).toISOString(), end: wAt(14, 16).toISOString(), allDay: false };
  var cols = weekColumns([ev, other], [wTask('t1', { text: 'Dentist', due: wAt(14, 15).toISOString() })], W_NOW);
  eq(ids(cols[0]), ['t1', 'other']);
});

test('timed event over several days shows on each day it covers', function () {
  var ev = { id: 'hotel', title: 'Hotel stay', start: wAt(13, 15).toISOString(), end: wAt(16, 11).toISOString(), allDay: false };
  var cols = weekColumns([ev], [], W_NOW);
  eq([ids(cols[0]), ids(cols[1]), ids(cols[2]), ids(cols[3])], [['hotel'], ['hotel'], ['hotel'], []]);
  eq([cols[0].items[0].time, cols[2].items[0].time], ['All day', 'until 11:00 AM']);
});

test('stack seed rows are added only once', function () {
  var seed = [['s1'], ['s2']];
  eq(missingSeedRows(seed, ['r-trash'], false), [['s1'], ['s2']]);
  eq(missingSeedRows(seed, ['s1'], false), [['s2']]);
  eq(missingSeedRows(seed, [], true), []);
});

/* Next up + countdown (js/calendar.js). Times are built in local time. */
function at(h, m) { return new Date(2026, 11, 15, h, m || 0).getTime(); }
function iso(h, m) { return new Date(2026, 11, 15, h, m || 0).toISOString(); }

test('formatCountdown: under a minute or already started is "now"', function () {
  eq(formatCountdown(at(14, 15), at(14, 15)), 'now');
  eq(formatCountdown(at(14, 0), at(14, 15)), 'now');
});

test('formatCountdown: minutes, hours and far-off times', function () {
  eq(formatCountdown(at(14, 27), at(14, 15)), 'in 12 min');
  eq(formatCountdown(at(15, 20), at(14, 15)), 'in 1 hr 5 min');
  eq(formatCountdown(at(16, 15), at(14, 15)), 'in 2 hr');
  eq(formatCountdown(at(19, 0), at(14, 15)), 'at 7:00 PM');
});

test('nextUp picks the earliest upcoming event or due task', function () {
  var events = [{ title: 'Dentist', start: iso(15), end: iso(16), allDay: false, hex: '#E39B5B' }];
  var tasks = [{ id: 'a', text: 'Take meds', done: false, due: iso(14, 30), group: 'health', sprite: 'pill', emoji: '💊' },
               { id: 'b', text: 'Trash', done: false, due: iso(19), group: 'routine' }];
  var n = nextUp(events, tasks, at(14, 15));
  eq(n.title, 'Take meds'); eq(n.sprite, 'pill'); eq(n.startMs, at(14, 30));
  tasks[0].done = true;
  n = nextUp(events, tasks, at(14, 15));
  eq(n.title, 'Dentist'); eq(n.sprite, 'tooth');
});

test('nextUp ignores all-day, finished, other days and undated items', function () {
  var events = [{ title: 'Holiday', start: iso(0), end: iso(23, 59), allDay: true },
                { title: 'Done meeting', start: iso(9), end: iso(10), allDay: false },
                { title: 'Tomorrow thing', start: new Date(2026, 11, 16, 9).toISOString(), end: new Date(2026, 11, 16, 10).toISOString(), allDay: false }];
  var tasks = [{ id: 'x', text: 'No time', done: false, due: '' }];
  eq(nextUp(events, tasks, at(14, 15)), null);
});

test('nextUp keeps an undone task on screen for an hour after it was due', function () {
  var tasks = [{ id: 'a', text: 'Take meds', done: false, due: iso(14), group: 'health' }];
  eq(nextUp([], tasks, at(14, 30)).title, 'Take meds');
  eq(nextUp([], tasks, at(15, 30)), null);
});

test('nextUp skips a calendar event that is just a task\'s own reminder', function () {
  var events = [{ id: 'ev1', title: '💊 Take meds', start: iso(14, 30), end: iso(14, 45), allDay: false }];
  var tasks = [{ id: 'a', text: 'Take meds', done: true, due: iso(14, 30), group: 'health' }];
  eq(nextUp(events, tasks, at(14, 15)), null);
});

test('eventStart reads all-day dates as local days, not UTC', function () {
  var d = eventStart({ start: '2026-12-16', allDay: true });
  eq([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()], [2026, 11, 16, 0]);
});

test('nextUp names only the first step of a stack', function () {
  var tasks = [{ id: 's3', text: 'Review overdraft reports', done: false, due: iso(8, 30), stack: 'morning', step: 3, group: 'routine' },
               { id: 's1', text: 'Take meds & vitamins', done: false, due: iso(8, 30), stack: 'morning', step: 1, group: 'health' }];
  eq(nextUp([], tasks, at(8, 20)).title, 'Take meds & vitamins');
});

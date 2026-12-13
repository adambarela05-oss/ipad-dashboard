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

test('monthDots: one dot per event per day, at most 3, all-day spans every day', function () {
  var ev = function (h, hex) { return { title: 'x', start: iso(h), end: iso(h + 1), allDay: false, hex: hex }; };
  var events = [ev(9, '#111111'), ev(10, '#222222'), ev(11, '#333333'), ev(12, '#444444'),
                { title: 'Trip', start: '2026-12-20', end: '2026-12-22', allDay: true, hex: '#555555' },
                { title: 'Jan', start: '2027-01-02', end: '2027-01-03', allDay: true, hex: '#666666' }];
  var dots = monthDots(events, 2026, 11);
  eq(dots[15], ['#111111', '#222222', '#333333']);
  eq(dots[20], ['#555555']); eq(dots[21], ['#555555']); eq(dots[22], undefined);
  eq(dots[2], undefined);
});

test('agenda groups by day, drops finished events, labels Today/Tomorrow, caps items', function () {
  var events = [{ title: 'Done', start: iso(9), end: iso(10), allDay: false, hex: '#1' },
                { title: 'Dentist', start: iso(15), end: iso(16), allDay: false, hex: '#2' },
                { title: 'Vet', start: new Date(2026, 11, 16, 10).toISOString(), end: new Date(2026, 11, 16, 11).toISOString(), allDay: false, hex: '#3' },
                { title: 'Party', start: '2026-12-17', end: '2026-12-18', allDay: true, hex: '#4' }];
  var a = agenda(events, at(14, 15), 10);
  eq(a.length, 3);
  eq(a[0].label, 'Today'); eq(a[0].items[0].title, 'Dentist'); eq(a[0].items[0].time, '3:00 PM');
  eq(a[1].label, 'Tomorrow'); eq(a[1].items[0].title, 'Vet');
  eq(a[2].label, 'Thursday'); eq(a[2].items[0].time, 'All day');
  eq(agenda(events, at(14, 15), 2).length, 2);
});

test('agenda skips events that are a task\'s own reminder', function () {
  var events = [{ title: '💊 Take meds', start: iso(15), end: iso(15, 15), allDay: false, hex: '#1' },
                { title: 'Dentist', start: iso(16), end: iso(17), allDay: false, hex: '#2' }];
  var tasks = [{ id: 'a', text: 'Take meds', done: false, due: iso(15) }];
  var a = agenda(events, at(14, 15), 10, tasks);
  eq(a[0].items.length, 1); eq(a[0].items[0].title, 'Dentist');
});

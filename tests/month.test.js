/* Month view (js/month.js) and the backend's calendar window (Logic.js). Now = Tue Dec 15 2026, noon. */
var M_NOW = new Date(2026, 11, 15, 12, 0).getTime();
function mIso(y, mo, d, h, mi) { return new Date(y, mo, d, h, mi || 0).toISOString(); }

test('monthGrid: January 2027 starts on its Sunday-row, 6 weeks', function () {
  var g = monthGrid(2027, 0, M_NOW);
  eq(g.title, 'January 2027');
  eq(g.startKey, '2026-12-27');
  eq(g.weeks.length, 6);
  eq(g.days, 42);
  eq(g.weeks[0][5], { key: '2027-01-01', day: 1, inMonth: true, isToday: false, isPast: false });
  eq(g.weeks[0][0].inMonth, false);
});
test('monthGrid: February 2026 fits in 4 weeks', function () {
  var g = monthGrid(2026, 1, M_NOW);
  eq(g.weeks.length, 4);
  eq(g.days, 28);
  eq(g.startKey, '2026-02-01');
});
test('monthGrid: marks today and past days', function () {
  var g = monthGrid(2026, 11, M_NOW), w, d, today = null, past = 0;
  for (w = 0; w < g.weeks.length; w++) { for (d = 0; d < 7; d++) {
    if (g.weeks[w][d].isToday) { today = g.weeks[w][d].key; }
    if (g.weeks[w][d].isPast && g.weeks[w][d].inMonth) { past++; }
  } }
  eq(today, '2026-12-15');
  eq(past, 14);
});
test('monthShift wraps years both ways', function () {
  eq(monthShift(2026, 11, 1), { year: 2027, m: 0 });
  eq(monthShift(2027, 0, -1), { year: 2026, m: 11 });
  eq(monthShift(2026, 5, 0), { year: 2026, m: 5 });
});

test('monthColumns: events and tasks land on their own days, no carry-over', function () {
  var g = monthGrid(2026, 11, M_NOW);
  var tasks = [
    { id: 'a', text: 'Dentist', due: mIso(2026, 11, 22, 15), done: false, group: 'normal' },
    { id: 'b', text: 'Old thing', day: '2026-12-02', done: false, group: 'normal' },
    { id: 's', text: 'Meds', due: mIso(2026, 11, 15, 8, 30), stack: 'morning', step: 1, done: false }
  ];
  var events = [
    { id: 'e1', title: 'Party', start: mIso(2026, 11, 31, 19), end: mIso(2026, 11, 31, 22), allDay: false },
    { id: 'e2', title: 'Dentist', start: mIso(2026, 11, 22, 15), end: mIso(2026, 11, 22, 16), allDay: false, taskId: 'a' },
    { id: 'e3', title: 'Trip', start: '2026-12-24', end: '2026-12-27', allDay: true }
  ];
  var cols = monthColumns(events, tasks, M_NOW, g), by = {}, i;
  for (i = 0; i < cols.length; i++) { by[cols[i].key] = cols[i]; }
  eq(cols.length, g.days);
  eq(by['2026-12-22'].items.length, 1, 'task copy event dropped');
  eq(by['2026-12-22'].items[0].kind, 'task');
  eq(by['2026-12-02'].items[0].title, 'Old thing');
  eq(by['2026-12-15'].items.length, 0, 'missed task not carried, stack hidden');
  eq(by['2026-12-31'].items[0].time, '7:00 PM');
  eq([by['2026-12-24'].items.length, by['2026-12-25'].items.length, by['2026-12-26'].items.length, by['2026-12-27'].items.length], [1, 1, 1, 0]);
  eq(by['2026-12-22'].title, 'Tuesday, December 22');
});
test('weekColumns still carries missed tasks to Today', function () {
  var cols = weekColumns([], [{ id: 'b', text: 'Old thing', day: '2026-12-02', done: false, group: 'normal' }], M_NOW);
  eq(cols[0].items[0].note, 'from Wed');
});

test('monthReply: a reply for this window is full', function () {
  eq(monthReply({ ok: true, from: '2026-12-27', events: [1] }, '2026-12-27'), { events: [1], full: true });
});
test('monthReply: an older script (no from) is partial', function () {
  eq(monthReply({ ok: true, events: [1, 2] }, '2026-12-27'), { events: [1, 2], full: false });
});

test('calendarWindow: from a given day, 42 days', function () {
  var w = calendarWindow(42, '2026-12-27', M_NOW);
  eq(w.from.getTime(), new Date(2026, 11, 27).getTime());
  eq(w.to.getTime(), new Date(2027, 1, 7).getTime());
  eq(w.fromKey, '2026-12-27');
});
test('calendarWindow: no from means today; days capped at 42, at least 1', function () {
  var w = calendarWindow(500, '', M_NOW);
  eq(w.from.getTime(), new Date(2026, 11, 15).getTime());
  eq(w.to.getTime(), new Date(2027, 0, 26).getTime());
  eq(calendarWindow(0, 'junk', M_NOW).to.getTime(), new Date(2026, 11, 16).getTime());
  eq(calendarWindow(undefined, null, M_NOW).to.getTime(), new Date(2026, 11, 22).getTime());
});

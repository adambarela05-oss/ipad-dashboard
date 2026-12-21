/* Calendar Week and Day logic (js/agenda.js). */
function agItem(h, m, len) { var s = new Date(2026, 11, 21, h, m).getTime(); return { title: h + ':' + m, startMs: s, endMs: s + len * 60000, allDay: false }; }
test('week runs Sunday to Saturday, across months too', function () {
  eq(weekKeys('2026-12-23'), ['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26']);
  eq(weekKeys('2027-01-01')[0], '2026-12-27');
});
test('arrows move by the view', function () {
  eq(calendarMove('2027-01-31', 'month', 1), '2027-02-28'); eq(calendarMove('2027-01-15', 'month', -1), '2026-12-15');
  eq(calendarMove('2026-12-28', 'week', 1), '2027-01-04'); eq(calendarMove('2027-01-01', 'day', -1), '2026-12-31');
});
test('titles', function () {
  eq(calendarTitle('2026-12-21', 'month'), 'December 2026'); eq(calendarTitle('2026-12-21', 'day'), 'Monday, December 21');
  eq(calendarTitle('2026-12-21', 'week'), 'Dec 20 \u2013 26'); eq(calendarTitle('2026-12-28', 'week'), 'Dec 27 \u2013 Jan 2');
});
test('overlapping items sit side by side, separate ones get the full width', function () {
  var b = agendaDay([agItem(9, 0, 60), agItem(9, 30, 60), agItem(10, 0, 30), agItem(14, 0, 60)], '2026-12-21').blocks;
  eq(b.map(function (x) { return [x.lane, x.lanes]; }), [[0, 2], [1, 2], [0, 2], [0, 1]]);
});
test('short items stay tappable, late ones end at midnight, untimed go on top', function () {
  var r = agendaDay([agItem(23, 50, 5), agItem(22, 0, 300), { title: 'x', startMs: null, endMs: null }], '2026-12-21');
  eq(r.top.length, 1);
  eq(r.blocks.map(function (x) { return [x.start, x.end]; }), [[1320, 1440], [1410, 1440]]);
});
test('a tapped spot becomes a half-hour time', function () { eq(slotTime(13 * 60 + 12), '13:00'); eq(slotTime(13 * 60 + 44), '13:30'); eq(slotTime(1500), '23:30'); });

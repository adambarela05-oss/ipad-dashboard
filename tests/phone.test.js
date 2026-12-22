/* Phone view logic (js/phone.js). */
test('the add sheet starts with three day chips', function () {
  var chips = addDayChips(new Date(2026, 11, 22, 9).getTime()), l = function (c) { return c.map(function (x) { return x.label; }).join(); };
  eq(l(phoneDayChips(chips, '2026-12-22', false)), 'Today,Tomorrow,Pick day');
  eq(l(phoneDayChips(chips, '2026-12-25', false)), 'Today,Tomorrow,Friday,More');
  eq(phoneDayChips(chips, '2026-12-22', true).length, 8);
});
test('the list skips what the Top 3 shows, but keeps finished things', function () {
  eq(withoutTop([{ id: 'a' }, { id: 'b' }, { id: 'c', done: true }], [{ id: 'a' }, { id: 'c' }]).map(function (x) { return x.id; }).join(''), 'bc');
});

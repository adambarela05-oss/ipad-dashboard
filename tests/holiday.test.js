/* Which decorations are up on which days (js/holiday.js). */
test('holidays come and go on their own dates', function () {
  function on(y, m, d) { return holidayFor(new Date(y, m - 1, d, 12)); }
  eq(on(2026, 11, 30), null); eq(on(2026, 12, 1), 'xmas'); eq(on(2026, 12, 26), 'xmas'); eq(on(2026, 12, 27), null);
  eq(on(2026, 12, 30), 'newyear'); eq(on(2027, 1, 1), 'newyear'); eq(on(2027, 1, 2), null); eq(on(2027, 7, 1), null);
});

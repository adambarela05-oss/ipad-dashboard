/* ==========================================================================
   MONTH — pure logic for the Month page (tested in tests/month.test.js).
   The week stays the main screen; this is for "am I free on the 22nd?".
   Weeks start on Sunday. Strict ES5.
   ========================================================================== */

/* {year, m} moved by delta months (m is 0-11). */
function monthShift(year, m, delta) {
  var d = new Date(year, m + delta, 1);
  return { year: d.getFullYear(), m: d.getMonth() };
}

/* The grid for a month: whole Sunday-to-Saturday weeks covering it.
   -> { title, year, m, startKey, days, weeks: [[{ key, day, inMonth, isToday, isPast }]] } */
function monthGrid(year, m, nowMs) {
  var first = new Date(year, m, 1), inMonth = new Date(year, m + 1, 0).getDate();
  var lead = first.getDay(), nWeeks = Math.ceil((lead + inMonth) / 7);
  var now = new Date(nowMs), todayK = dateKey(now), weeks = [], w, i, d, k;
  for (w = 0; w < nWeeks; w++) {
    weeks.push([]);
    for (i = 0; i < 7; i++) {
      d = new Date(year, m, 1 - lead + w * 7 + i);
      k = dateKey(d);
      weeks[w].push({ key: k, day: d.getDate(), inMonth: d.getMonth() === m, isToday: k === todayK, isPast: k < todayK });
    }
  }
  return { title: MONTHS[m] + ' ' + year, year: year, m: m, startKey: weeks[0][0].key, days: nWeeks * 7, weeks: weeks };
}

/* One column per grid day (same items as the week view, no carry-over). */
function monthColumns(events, tasks, nowMs, grid) {
  return dayColumns_(events, tasks, nowMs, calParse_(grid.startKey), grid.days, false);
}

/* What the Google script sent for a month window. An older script ignores
   "from" and sends only the days from today: usable, but not the whole month. */
function monthReply(data, fromKey) {
  return { events: (data && data.events) || [], full: !!(data && data.from === fromKey) };
}

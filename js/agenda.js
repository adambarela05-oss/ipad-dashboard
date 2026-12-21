/* ==========================================================================
   AGENDA — pure logic for the calendar's Week and Day views (tested in
   tests/agenda.test.js): which days to show, and where each timed item sits
   on the hour grid. Strict ES5.
   ========================================================================== */
var AGENDA_MIN_BLOCK = 30;   // minutes: the shortest block still has room for its title

/* The Sunday-to-Saturday week holding a day: 7 'YYYY-MM-DD' keys. */
function weekKeys(key) {
  var d = calParse_(key), out = [], i;
  for (i = 0; i < 7; i++) { out.push(dateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay() + i))); }
  return out;
}
/* Move a day by one month, week or day. A month move keeps the date where it can (Jan 31 -> Feb 28). */
function calendarMove(key, view, delta) {
  var d = calParse_(key), last;
  if (view === 'month') {
    last = new Date(d.getFullYear(), d.getMonth() + delta + 1, 0);
    return dateKey(new Date(last.getFullYear(), last.getMonth(), Math.min(d.getDate(), last.getDate())));
  }
  return dateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + delta * (view === 'week' ? 7 : 1)));
}
function calendarTitle(key, view) {
  var d = calParse_(key), w, a, b;
  if (view === 'month') { return MONTHS[d.getMonth()] + ' ' + d.getFullYear(); }
  if (view === 'day') { return DAYS[d.getDay()] + ', ' + MONTHS[d.getMonth()] + ' ' + d.getDate(); }
  w = weekKeys(key); a = calParse_(w[0]); b = calParse_(w[6]);
  return MONTHS[a.getMonth()].substr(0, 3) + ' ' + a.getDate() + ' \u2013 ' +
         (a.getMonth() === b.getMonth() ? '' : MONTHS[b.getMonth()].substr(0, 3) + ' ') + b.getDate();
}
/* Splits a day's items into { top: [no time], blocks: [{ it, start, end, lane, lanes }] }.
   start/end are minutes after midnight; overlapping blocks share the width side by side. */
function agendaDay(items, key) {
  var day = calParse_(key), base = day.getTime(), top = [], blocks = [], i, j, b, group = [], groupEnd = -1;
  for (i = 0; i < items.length; i++) {
    if (items[i].startMs === null || items[i].allDay || dateKey(new Date(items[i].startMs)) !== key) { top.push(items[i]); continue; }
    b = { it: items[i], start: Math.floor((items[i].startMs - base) / 60000) };
    b.end = Math.min(1440, Math.max(b.start + AGENDA_MIN_BLOCK, Math.ceil(((items[i].endMs || 0) - base) / 60000)));
    b.start = Math.min(b.start, 1440 - AGENDA_MIN_BLOCK);
    blocks.push(b);
  }
  blocks.sort(function (x, y) { return x.start - y.start || y.end - x.end; });
  function close() {
    var n = 0, k;
    for (k = 0; k < group.length; k++) { n = Math.max(n, group[k].lane + 1); }
    for (k = 0; k < group.length; k++) { group[k].lanes = n; }
    group = [];
  }
  for (i = 0; i < blocks.length; i++) {
    b = blocks[i];
    if (b.start >= groupEnd) { close(); groupEnd = -1; }
    var used = {};
    for (j = 0; j < group.length; j++) { if (group[j].end > b.start) { used[group[j].lane] = 1; } }
    b.lane = 0; while (used[b.lane]) { b.lane++; }
    group.push(b); groupEnd = Math.max(groupEnd, b.end);
  }
  close();
  return { top: top, blocks: blocks };
}
/* Minutes after midnight -> 'HH:MM', rounded down to the half hour (a tapped spot on the grid). */
function slotTime(min) {
  var m = Math.max(0, Math.min(1410, Math.floor(min / 30) * 30));
  return pad2(Math.floor(m / 60)) + ':' + pad2(m % 60);
}
function hourLabel(h) { return (h % 12 || 12) + (h < 12 ? ' AM' : ' PM'); }

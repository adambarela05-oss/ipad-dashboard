/* Top 3 picks (js/top3.js). */
var TOP_NOW = new Date(2026, 11, 21, 10, 0).getTime();
function topAt(h) { return new Date(2026, 11, 21, h, 0).toISOString(); }
test('top 3: your #1, then due soon, then urgent and important, then the rest of today', function () {
  var t = [{ id: 'milk', text: 'Milk', day: '2026-12-21', group: 'normal' }, { id: 'bill', text: 'Bill', day: '2026-12-21', group: 'important' },
    { id: 'gym', text: 'Gym', due: topAt(18), group: 'normal' }, { id: 'call', text: 'Call', due: topAt(10), group: 'normal' }, { id: 'tax', text: 'Tax', group: 'urgent' }];
  function ids(b) { return topThings(t, b, TOP_NOW).map(function (x) { return x.id; }); }
  eq(ids({ focus: 'Pharmacy' }), ['focus', 'call', 'tax']);
  eq(ids({ focus: 'Pharmacy', focusDone: true }), ['call', 'tax', 'bill']);
  t = t.slice(0, 1).concat(t.slice(2, 3)); eq(ids({}), ['gym', 'milk']);
});
test('top 3 leaves out done things, tomorrow, morning steps and someday things', function () {
  eq(topThings([{ id: 'a', text: 'a', day: '2026-12-22' }, { id: 'b', text: 'b', day: '2026-12-21', done: true },
    { id: 'c', text: 'c', group: 'normal' }, { id: 'd', text: 'd', stack: 'morning', due: topAt(8) }], {}, TOP_NOW), []);
});

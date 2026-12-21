/* Just one thing: what shows first (js/onething.js). */
var ONE_NOW = new Date(2026, 11, 21, 10, 0).getTime();
function oneAt(h, m) { return new Date(2026, 11, 21, h, m).toISOString(); }
var ONE_T = [
  { id: 'later', text: 'Meds', due: oneAt(15, 0) }, { id: 'bill', text: 'Water bill', day: '2026-12-21' },
  { id: 'soon', text: 'Call', due: oneAt(10, 10) }, { id: 'old', text: 'Landlord', day: '2026-12-19' },
  { id: 'someday', text: 'Bike tire' }, { id: 'tmrw', text: 'Trash', day: '2026-12-22' }, { id: 'ok', text: 'Done', day: '2026-12-21', done: true }
];
function without(id) { return ONE_T.filter(function (t) { return t.id !== id; }); }
test('one thing: something starting soon wins, then the chosen one, then today', function () {
  var b = { focus: 'Pharmacy' };
  eq(oneThing(ONE_T, b, ONE_NOW).id, 'soon'); eq(oneThing(ONE_T, b, ONE_NOW).when, 'in 10 min');
  eq(oneThing(without('soon'), b, ONE_NOW).id, 'focus');
  eq(oneThing(without('soon'), { focus: 'Pharmacy', focusDone: true }, ONE_NOW).id, 'bill');
});
test('one thing: later, tomorrow and someday things stay out of sight', function () {
  eq(oneThing([ONE_T[0], ONE_T[4], ONE_T[5], ONE_T[6]], {}, ONE_NOW), null);
});
test('one thing: Not now goes to the back, and comes round again', function () {
  var l = without('soon');
  eq(oneThing(l, {}, ONE_NOW, ['bill']).id, 'old'); eq(oneThing(l, {}, ONE_NOW, ['bill', 'old']).id, 'bill');
});
test('one thing: morning steps come one at a time', function () {
  var s = [{ id: 'b', text: 'Board', stack: 'morning', step: 2, due: oneAt(8, 30) }, { id: 'a', text: 'Meds', stack: 'morning', step: 1, due: oneAt(8, 30) }];
  eq(oneThing(s, {}, ONE_NOW).id, 'a'); s[1].done = true; eq(oneThing(s, {}, ONE_NOW).id, 'b');
});

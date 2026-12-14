/* Morning habit stack (js/stack.js). Monday Dec 14 2026 (workday), Sat Dec 19 (weekend). */
function sAt(d, h, m) { return new Date(2026, 11, d, h, m || 0).getTime(); }
function sTask(id, d, h, m, step, extra) {
  var t = { id: id, text: id, done: false, completed: null, due: new Date(sAt(d, h, m)).toISOString(),
            stack: 'morning', step: step, auto: null, source: 'routine' };
  for (var k in extra) { t[k] = extra[k]; }
  return t;
}
function workday(doneMask, completedAt) {
  var names = ['Take meds & vitamins', 'Review the board', 'Review overdraft reports'];
  var out = [];
  for (var i = 0; i < 3; i++) {
    out.push(sTask('s-wk-' + (i + 1) + '-2026-12-14', 14, 8, 30, i + 1, {
      text: names[i], auto: i === 1 ? 'touch' : null,
      done: !!(doneMask && doneMask[i]), completed: doneMask && doneMask[i] ? new Date(completedAt || sAt(14, 8, 40)).toISOString() : null
    }));
  }
  return out;
}

test('stack hidden before 8:25', function () {
  eq(stackView(workday(), sAt(14, 8, 24), 'morning'), null);
});
test('stack visible at 8:25 with label and steps in order', function () {
  var v = stackView(workday(), sAt(14, 8, 25), 'morning');
  eq(v.label, 'Morning');
  eq([v.steps[0].text, v.steps[1].text, v.steps[2].text], ['Take meds & vitamins', 'Review the board', 'Review overdraft reports']);
});
test('current is the first undone step', function () {
  var v = stackView(workday([true, false, false]), sAt(14, 8, 45), 'morning');
  eq([v.steps[0].current, v.steps[1].current, v.steps[2].current], [false, true, false]);
  eq(v.allDone, false);
});
test('allDone shows for 1 minute then hides', function () {
  var tasks = workday([true, true, true], sAt(14, 9, 0));
  eq(stackView(tasks, sAt(14, 9, 0) + 30000, 'morning').allDone, true);
  eq(stackView(tasks, sAt(14, 9, 1) + 1000, 'morning'), null);
});
test('hidden at noon even if undone', function () {
  eq(stackView(workday(), sAt(14, 12, 0), 'morning'), null);
  ok(stackView(workday(), sAt(14, 11, 59), 'morning'));
});
test("other days' stack tasks ignored", function () {
  var old = [sTask('s-wk-1-2026-12-11', 11, 8, 30, 1)];
  eq(stackView(old, sAt(14, 9, 0), 'morning'), null);
});
test('stackAutoStep returns the review step once meds are done', function () {
  eq(stackAutoStep(stackView(workday([true, false, false]), sAt(14, 8, 45), 'morning')), 's-wk-2-2026-12-14');
});
test('stackAutoStep null while meds undone, or with no view', function () {
  eq(stackAutoStep(stackView(workday(), sAt(14, 8, 45), 'morning')), null);
  eq(stackAutoStep(null), null);
});
test('weekend stack has two steps at 10:00', function () {
  var tasks = [sTask('s-we-1-2026-12-19', 19, 10, 0, 1, { text: 'Take meds & vitamins' }),
               sTask('s-we-2-2026-12-19', 19, 10, 0, 2, { text: 'Review the board', auto: 'touch' })];
  eq(stackView(tasks, sAt(19, 9, 50), 'morning'), null);
  eq(stackView(tasks, sAt(19, 9, 56), 'morning').steps.length, 2);
});

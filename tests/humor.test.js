/* Friendly lines (backend/Humor.js), shared by the board and Siri replies */

test('Humor.pick gives a line for each kind', function () {
  var kinds = ['added', 'allDone', 'empty'];
  for (var i = 0; i < kinds.length; i++) {
    ok(typeof humorPick(kinds[i], true) === 'string' && humorPick(kinds[i], true).length > 0, kinds[i]);
  }
});

test('Humor.pick uses the random source to choose', function () {
  eq(humorPick('added', true, function () { return 0; }), HUMOR_LINES.added[0]);
  eq(humorPick('added', true, function () { return 0.999; }), HUMOR_LINES.added[HUMOR_LINES.added.length - 1]);
});

test('Humor.pick respects JOKES=false', function () {
  eq(humorPick('added', false), HUMOR_PLAIN.added);
  eq(humorPick('allDone', false), HUMOR_PLAIN.allDone);
  eq(humorPick('empty', false), HUMOR_PLAIN.empty);
});

test('Humor.pick unknown kind is empty', function () {
  eq(humorPick('nope', true), '');
});

test('addedMessage adds the reminder time when there is one', function () {
  var zero = function () { return 0; };
  eq(addedMessage('', true, zero), HUMOR_LINES.added[0]);
  eq(addedMessage('3:00 PM', false, zero), 'Added. I\'ll remind you at 3:00 PM.');
});

test('spokenSummary: focus, open count, first three tasks', function () {
  var s = { board: { focus: 'Call the pharmacy', focusDone: false }, tasks: [
    { text: 'walk Ben', done: false, order: 2 },
    { text: 'take meds', done: false, order: 1 },
    { text: 'old thing', done: true, order: 0 },
    { text: 'trash', done: false, order: 3 },
    { text: 'groceries', done: false, order: 4 }
  ] };
  eq(spokenSummary(s), 'Your one thing today is Call the pharmacy. You have 4 tasks left: take meds, walk Ben, trash, and 1 more.');
});

test('spokenSummary: one task, no focus', function () {
  eq(spokenSummary({ board: {}, tasks: [{ text: 'trash', done: false, order: 1 }] }), 'You have 1 task left: trash.');
});

test('spokenSummary: two tasks joined with and', function () {
  eq(spokenSummary({ board: {}, tasks: [{ text: 'a', order: 1 }, { text: 'b', order: 2 }] }), 'You have 2 tasks left: a and b.');
});

test('spokenSummary: nothing left, focus done', function () {
  eq(spokenSummary({ board: { focus: 'x', focusDone: true }, tasks: [] }), 'Your one thing today is done. Your board is clear.');
});

test('siriAddOp builds an addTask from plain Shortcut fields', function () {
  eq(siriAddOp('  call the pharmacy ', '2026-12-14T15:00:00-07:00', 1000),
     { action: 'addTask', id: 's1000', text: 'call the pharmacy', due: '2026-12-14T22:00:00.000Z', source: 'siri' });
  eq(siriAddOp('walk Ben', '', 5), { action: 'addTask', id: 's5', text: 'walk Ben', due: null, source: 'siri' });
  eq(siriAddOp('x', 'not a date', 5).due, null);
  eq(siriAddOp('   ', '', 5), null);
});

/* Board state transitions (backend/Logic.js) */

var NOW = '2026-12-15T23:00:00.000Z';   // Tue 4:00 PM in Arizona (UTC-7)

function stateWith(tasks) { var s = emptyState(); s.tasks = tasks || []; return s; }
function add(state, id, text, extra) {
  var op = { action: 'addTask', id: id, text: text, source: 'ipad' };
  if (extra) { for (var k in extra) { op[k] = extra[k]; } }
  return applyOp(state, op, NOW);
}

test('addTask appends with group/emoji from rules and bumps rev', function () {
  var r = add(emptyState(), 't1', 'take meds');
  eq(r.changed, true); eq(r.state.rev, 1); eq(r.state.tasks.length, 1);
  var t = r.state.tasks[0];
  eq([t.id, t.text, t.done, t.group, t.emoji, t.sprite, t.source, t.created],
     ['t1', 'take meds', false, 'health', '💊', 'pill', 'ipad', NOW]);
  eq(r.task.id, 't1');
});

test('addTask with existing id is a no-op (safe retries)', function () {
  var s = add(emptyState(), 't1', 'take meds').state;
  var r = add(s, 't1', 'take meds');
  eq(r.changed, false); eq(r.state.rev, 1); eq(r.state.tasks.length, 1);
});

test('addTask ignores blank text', function () {
  var r = add(emptyState(), 't1', '   ');
  eq(r.changed, false); eq(r.state.tasks.length, 0);
});

test('addTask keeps an explicit group (routines)', function () {
  var r = add(emptyState(), 'r-trash-2026-12-15', 'Take out the trash', { group: 'routine', source: 'routine' });
  eq(r.task.group, 'routine'); eq(r.task.sprite, 'trash');
});

test('addTask orders new tasks after existing ones', function () {
  var s = add(emptyState(), 'a', 'one').state;
  s = add(s, 'b', 'two').state;
  eq(s.tasks[1].order > s.tasks[0].order, true);
});

test('completeTask sets done + completed; undo clears completed', function () {
  var s = add(emptyState(), 't1', 'buy milk').state;
  var r = applyOp(s, { action: 'completeTask', id: 't1', done: true }, NOW);
  eq([r.changed, r.state.tasks[0].done, r.state.tasks[0].completed, r.state.rev], [true, true, NOW, 2]);
  r = applyOp(r.state, { action: 'completeTask', id: 't1', done: false }, NOW);
  eq([r.state.tasks[0].done, r.state.tasks[0].completed], [false, null]);
});

test('completeTask with same value is a no-op', function () {
  var s = add(emptyState(), 't1', 'buy milk').state;
  var r = applyOp(s, { action: 'completeTask', id: 't1', done: false }, NOW);
  eq(r.changed, false);
});

test('deleteTask removes; unknown id is a no-op', function () {
  var s = add(emptyState(), 't1', 'buy milk').state;
  var r = applyOp(s, { action: 'deleteTask', id: 'nope' }, NOW);
  eq(r.changed, false);
  r = applyOp(s, { action: 'deleteTask', id: 't1' }, NOW);
  eq([r.changed, r.state.tasks.length], [true, 0]);
  eq(r.task.id, 't1');
});

test('clearCompleted removes only done tasks', function () {
  var s = add(emptyState(), 'a', 'one').state;
  s = add(s, 'b', 'two').state;
  s = applyOp(s, { action: 'completeTask', id: 'a', done: true }, NOW).state;
  var r = applyOp(s, { action: 'clearCompleted' }, NOW);
  eq(r.state.tasks.length, 1); eq(r.state.tasks[0].id, 'b');
});

test('updateTask changes text and re-picks icon', function () {
  var s = add(emptyState(), 't1', 'buy milk').state;
  var r = applyOp(s, { action: 'updateTask', id: 't1', fields: { text: 'walk Ben' } }, NOW);
  eq([r.changed, r.task.text, r.task.sprite], [true, 'walk Ben', 'dog']);
});

test('setBoard stores allowed keys, rejects unknown key', function () {
  var r = applyOp(emptyState(), { action: 'setBoard', key: 'focus', value: 'Call the pharmacy' }, NOW);
  eq([r.changed, r.state.board.focus], [true, 'Call the pharmacy']);
  r = applyOp(r.state, { action: 'setBoard', key: 'focusDone', value: 'true' }, NOW);
  eq(r.state.board.focusDone, true);
  r = applyOp(r.state, { action: 'setBoard', key: 'hacker', value: 'x' }, NOW);
  eq(r.changed, false);
});

test('unknown action is a no-op', function () {
  eq(applyOp(emptyState(), { action: 'explode' }, NOW).changed, false);
});

test('applyOp does not mutate the input state', function () {
  var s = add(emptyState(), 't1', 'buy milk').state;
  var before = JSON.stringify(s);
  applyOp(s, { action: 'completeTask', id: 't1', done: true }, NOW);
  applyOp(s, { action: 'deleteTask', id: 't1' }, NOW);
  applyOp(s, { action: 'setBoard', key: 'focus', value: 'x' }, NOW);
  eq(JSON.stringify(s), before);
});

/* Routines (trash night) */

var TRASH = { id: 'r-trash', text: 'Take out the trash', days: [2], time: '19:00', group: 'routine', active: true };

test('Tuesday produces the trash task due 7:00 PM Arizona', function () {
  var ops = routineTasksForDate([TRASH], [], '2026-12-15', '-07:00');
  eq(ops.length, 1);
  eq(ops[0], { action: 'addTask', id: 'r-trash-2026-12-15', text: 'Take out the trash',
               due: '2026-12-16T02:00:00.000Z', group: 'routine', source: 'routine',
               routineId: 'r-trash', routineDate: '2026-12-15' });
});

test('Wednesday produces no routine tasks', function () {
  eq(routineTasksForDate([TRASH], [], '2026-12-16', '-07:00').length, 0);
});

test('routine already on the board is not added twice', function () {
  var s = applyOp(emptyState(), routineTasksForDate([TRASH], [], '2026-12-15', '-07:00')[0], NOW).state;
  eq(routineTasksForDate([TRASH], s.tasks, '2026-12-15', '-07:00').length, 0);
});

test('inactive routine is ignored', function () {
  var off = JSON.parse(JSON.stringify(TRASH)); off.active = false;
  eq(routineTasksForDate([off], [], '2026-12-15', '-07:00').length, 0);
});

test('routine task from an earlier day is cleared (done or not)', function () {
  var s = applyOp(emptyState(), routineTasksForDate([TRASH], [], '2026-12-15', '-07:00')[0], NOW).state;
  s = add(s, 'keep-me', 'buy milk').state;
  eq(routineCleanupOps(s.tasks, '2026-12-16'), [{ action: 'deleteTask', id: 'r-trash-2026-12-15' }]);
  eq(routineCleanupOps(s.tasks, '2026-12-15'), []);
});

/* Due times (Siri: "at 3pm") */

test('normalizeDue keeps future times', function () {
  eq(normalizeDue('2026-12-16T00:30:00.000Z', NOW), { due: '2026-12-16T00:30:00.000Z', rolled: false });
});

test('normalizeDue rolls past times to tomorrow', function () {
  // 3:00 PM Arizona said at 4:00 PM -> 3:00 PM tomorrow
  eq(normalizeDue('2026-12-15T22:00:00.000Z', NOW), { due: '2026-12-16T22:00:00.000Z', rolled: true });
});

test('normalizeDue allows a 1 minute grace period', function () {
  eq(normalizeDue('2026-12-15T22:59:30.000Z', NOW).rolled, false);
});

test('normalizeDue is null-safe', function () {
  eq(normalizeDue('', NOW), { due: null, rolled: false });
  eq(normalizeDue(null, NOW), { due: null, rolled: false });
  eq(normalizeDue('not a date', NOW), { due: null, rolled: false });
});

test('addTask with past due rolls to tomorrow', function () {
  var r = add(emptyState(), 't1', 'call the pharmacy', { due: '2026-12-15T22:00:00.000Z' });
  eq(r.task.due, '2026-12-16T22:00:00.000Z'); eq(r.rolled, true);
});

/* ---- week board: task day, stack steps ---- */
test('addTask keeps day', function () {
  var r = applyOp(emptyState(), { action: 'addTask', id: 'd1', text: 'groceries', day: '2026-12-16' }, '2026-12-14T15:00:00Z');
  eq(r.task.day, '2026-12-16');
});
test('addTask without day stores null', function () {
  eq(applyOp(emptyState(), { action: 'addTask', id: 'd2', text: 'x' }, '2026-12-14T15:00:00Z').task.day, null);
});
test('updateTask sets and clears day', function () {
  var s = applyOp(emptyState(), { action: 'addTask', id: 'd3', text: 'x' }, '2026-12-14T15:00:00Z').state;
  s = applyOp(s, { action: 'updateTask', id: 'd3', fields: { day: '2026-12-18' } }, '2026-12-14T15:00:00Z').state;
  eq(s.tasks[0].day, '2026-12-18');
  eq(applyOp(s, { action: 'updateTask', id: 'd3', fields: { day: null } }, '2026-12-14T15:00:00Z').task.day, null);
});
test('routine stack fields reach the task op', function () {
  var R = { id: 's-wk-2', text: 'Review the board', days: [1], time: '08:30', group: 'routine', active: true, stack: 'morning', step: 2, auto: 'touch' };
  var op = routineTasksForDate([R], [], '2026-12-14', '-07:00')[0];
  eq([op.stack, op.step, op.auto], ['morning', 2, 'touch']);
});
test('addTask keeps stack fields', function () {
  var t = applyOp(emptyState(), { action: 'addTask', id: 's1', text: 'Take meds & vitamins', stack: 'morning', step: 1, auto: '' }, '2026-12-14T15:00:00Z').task;
  eq([t.stack, t.step, t.auto], ['morning', 1, null]);
});
test('routineWantsEvent: plain routine and step 1 only', function () {
  eq(routineWantsEvent({ active: true, stack: '', step: 0 }), true);
  eq(routineWantsEvent({ active: true, stack: 'morning', step: 1 }), true);
  eq(routineWantsEvent({ active: true, stack: 'morning', step: 2 }), false);
  eq(routineWantsEvent({ active: false, stack: '', step: 0 }), false);
});

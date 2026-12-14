/* ==========================================================================
   HUMOR + SPOKEN LINES — shared by the board (browser) and the Google script
   (Siri replies). Friendly, never naggy. Turn jokes off with CONFIG.JOKES
   (board) or Script Property JOKES=0 (Siri). Strict ES5.
   ========================================================================== */

var HUMOR_LINES = {
  added: [
    'Added. Future you says thanks.',
    'Got it. It\'s on the wall.',
    'Done. One less thing to hold in your head.',
    'On the board. You can let that one go now.'
  ],
  allDone: [
    'Everything\'s done. Suspiciously productive. 😎',
    'All done. Nice work ✨',
    'Board cleared. Go do something fun.'
  ],
  empty: [
    'Nothing here yet. Add one small thing.',
    'Empty board. Enjoy it, or add one small thing.'
  ]
};

var HUMOR_PLAIN = {
  added: 'Added.',
  allDone: 'All done.',
  empty: 'Nothing here yet. Add one small thing.'
};

/* kind: 'added' | 'allDone' | 'empty'. rnd() defaults to Math.random. */
function humorPick(kind, jokes, rnd) {
  if (!jokes) { return HUMOR_PLAIN[kind] || ''; }
  var list = HUMOR_LINES[kind];
  if (!list || !list.length) { return ''; }
  var r = (rnd || Math.random)();
  return list[Math.min(list.length - 1, Math.floor(r * list.length))];
}

/* What Siri says after "add to my board". dueSpoken like "3:00 PM tomorrow". */
function addedMessage(dueSpoken, jokes, rnd) {
  var line = humorPick('added', jokes, rnd);
  if (!dueSpoken) { return line; }
  return line + ' I\'ll remind you at ' + dueSpoken + '.';
}

/* What Siri says for "what's on my board": focus, open count, first three tasks. */
function spokenSummary(state) {
  var board = (state && state.board) || {}, out = [];
  var open = [], tasks = (state && state.tasks) || [], i;
  for (i = 0; i < tasks.length; i++) { if (!tasks[i].done) { open.push(tasks[i]); } }
  open.sort(function (a, b) { return (a.order || 0) - (b.order || 0); });

  if (board.focus) {
    out.push(board.focusDone ? 'Your one thing today is done.' : 'Your one thing today is ' + board.focus + '.');
  }
  if (!open.length) {
    out.push('Your board is clear.');
    return out.join(' ');
  }
  var names = [];
  for (i = 0; i < open.length && i < 3; i++) { names.push(open[i].text); }
  if (open.length > 3) { names.push((open.length - 3) + ' more'); }
  var list = names.length === 1 ? names[0]
    : names.length === 2 ? names[0] + ' and ' + names[1]
    : names.slice(0, -1).join(', ') + ', and ' + names[names.length - 1];
  out.push('You have ' + open.length + (open.length === 1 ? ' task' : ' tasks') + ' left: ' + list + '.');
  return out.join(' ');
}

/* Siri "Add to my board" sends plain fields (text, optional due); this turns
   them into an addTask op. Returns null when nothing was said. */
function siriAddOp(text, due, nowMs) {
  var t = String(text || '').replace(/^\s+|\s+$/g, '');
  if (!t) { return null; }
  var d = due ? new Date(due) : null;
  return { action: 'addTask', id: 's' + nowMs, text: t,
           due: d && !isNaN(d.getTime()) ? d.toISOString() : null, source: 'siri' };
}

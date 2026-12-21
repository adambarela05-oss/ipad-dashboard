/* ==========================================================================
   JUST ONE THING — hides the week and shows a single thing to do, with Ben.
   Done, Just start (5 minutes) or Not now; nothing else on the screen.
   Strict ES5.
   ========================================================================== */
var ONE_SOON_MS = 15 * 60000;      // something with a time takes over this long before it starts
var ONE_START_MIN = 5;

/* The one thing for right now, or null when there is nothing left.
   Order: due now or soon, the morning steps, the one thing you chose, today's
   other tasks. "Not now" (skipped) sends a thing to the back of the line.
   -> { kind: 'task'|'focus', id, title, emoji, when } */
function oneThing(tasks, board, nowMs, skipped) {
  var list = [], today = dateKey(new Date(nowMs)), i, t, s, d, rank, step = null;
  skipped = skipped || [];
  function add(kind, id, title, emoji, when, r) {
    var k = skipped.indexOf(id);
    list.push({ kind: kind, id: id, title: title, emoji: emoji || '', when: when, r: k > -1 ? 1000 + k : r, n: list.length });
  }
  for (i = 0; i < (tasks || []).length; i++) {
    t = tasks[i];
    if (t.done) { continue; }
    s = t.due ? new Date(t.due).getTime() : NaN;
    if (t.stack) {                                        // only the first unfinished step
      if (!isNaN(s) && dateKey(new Date(s)) === today && nowMs >= s && (!step || Number(t.step) < Number(step.step))) { step = t; }
      continue;
    }
    d = taskDay(t);
    if (!d || d > today) { continue; }
    if (!isNaN(s) && s > nowMs + ONE_SOON_MS) { continue; }   // later today: it will show up by itself
    rank = isNaN(s) || d < today ? 30 : 0;
    add('task', t.id, t.text, t.emoji, !isNaN(s) && d === today ? (s > nowMs ? formatCountdown(s, nowMs) : 'now') : '', rank);
  }
  if (step) { add('task', step.id, step.text, step.emoji, '', 10); }
  if (board && board.focus && !board.focusDone) { add('focus', 'focus', board.focus, '\u2b50', '', 20); }
  list.sort(function (a, b) { return a.r - b.r || a.n - b.n; });
  if (!list.length) { return null; }
  return { kind: list[0].kind, id: list[0].id, title: list[0].title, emoji: list[0].emoji, when: list[0].when, more: list.length > 1 };
}
/* When nothing is left: what's next today, in plain words. */
function oneNext(events, tasks, nowMs) {
  var n = nextUp(events, tasks, nowMs);
  return n ? 'Next: ' + n.title + ' ' + formatCountdown(n.startMs, nowMs) : 'Nothing else today. Go enjoy it.';
}

var One = {
  on: false, skipped: [], now: null, sig: '',
  init: function () {
    One.on = store.get('oneThing', false) === true;
    $('oneBtn').addEventListener('click', function () { One.set(true); }, false);
    $('oneWeek').addEventListener('click', function () { One.set(false); }, false);
    $('oneAdd').addEventListener('click', Board.openAdd_, false);
    $('oneDone').addEventListener('click', function () {
      var it = One.now;
      if (!it) { return; }
      if (Buddy.timer && Buddy.timer.small) { Buddy.stop(); }
      if (it.kind === 'focus') { Sync.apply({ action: 'setBoard', key: 'focusDone', value: true }); Buddy.cheer_('Nice.'); Buddy.update(new Date()); }
      else { Sync.apply({ action: 'completeTask', id: it.id, done: true }); }
      One.update(new Date());
    }, false);
    $('oneSkip').addEventListener('click', function () {
      if (!One.now) { return; }
      var i = One.skipped.indexOf(One.now.id);
      if (i > -1) { One.skipped.splice(i, 1); }
      One.skipped.push(One.now.id);
      One.update(new Date());
    }, false);
    $('oneStart').addEventListener('click', function () {
      if (Buddy.timer) { Buddy.stop(); } else { Buddy.start('focus', ONE_START_MIN, true); }
      One.update(new Date());
    }, false);
    Sync.onChange(function () { One.update(new Date()); });
    One.show_();
  },
  set: function (on) { One.on = on; One.skipped = []; store.set('oneThing', on); One.show_(); },
  show_: function () {
    document.body.className = One.on ? 'one' : '';
    One.sig = ''; One.update(new Date());
  },
  update: function (now) {
    if (!One.on) { return; }
    var ms = now.getTime(), it = oneThing(Sync.state.tasks, Sync.state.board, ms, One.skipped), t = Buddy.timer;
    var next = it ? '' : oneNext(Board.events, Sync.state.tasks, ms), left = t ? timerText(t.end - ms) : '';
    var sig = JSON.stringify([it, next, left]);
    One.now = it;
    if (sig === One.sig) { return; }
    One.sig = sig;
    $('oneLabel').textContent = it ? (it.when && it.when !== 'now' ? 'Coming up ' + it.when : 'Right now, just this:') : 'You\u2019re all caught up';
    $('oneIcon').textContent = it ? it.emoji : '\ud83c\udf89';
    $('oneTitle').textContent = it ? it.title : next;
    $('oneTitle').className = it && it.title.length < 34 ? '' : 'long';
    $('oneStart').textContent = left ? left + '  Stop' : 'Just start (5 min)';
    $('oneStart').className = 'oneB' + (left ? ' going' : '');
    $('oneBtns').style.display = it ? '' : 'none';
    $('oneSkip').style.display = it && it.more ? '' : 'none';
  }
};

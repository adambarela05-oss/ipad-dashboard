/* ==========================================================================
   TOP 3 — the three things that matter most right now, above the week.
   Picked automatically; "Make it my #1" in the add sheet puts something
   first (it is the board's "one thing today"). Strict ES5.
   ========================================================================== */
var TOP_SOON_MS = 60 * 60000;

/* -> up to 3 of { kind: 'focus'|'task', id, title, emoji, time, group }, most important first:
   your #1, due now or within the hour, urgent, important and health, later today, any time today. */
function topThings(tasks, board, nowMs) {
  var list = [], today = dateKey(new Date(nowMs)), i, t, s, d, r, timed;
  if (board && board.focus && !board.focusDone) {
    list.push({ kind: 'focus', id: 'focus', title: board.focus, emoji: '\u2b50', time: '', group: 'normal', r: 0, s: 0, n: -1 });
  }
  for (i = 0; i < (tasks || []).length; i++) {
    t = tasks[i];
    if (t.done || t.stack) { continue; }                    // the morning steps have their own row
    s = t.due ? new Date(t.due).getTime() : NaN; timed = !isNaN(s);
    d = taskDay(t);
    if (d ? d > today : t.group !== 'urgent') { continue; } // nothing from tomorrow; no-day things only when urgent
    r = timed && d === today && s <= nowMs + TOP_SOON_MS ? 1 : t.group === 'urgent' ? 2 :
        t.group === 'important' || t.group === 'health' ? 3 : timed && d === today ? 4 : 5;
    list.push({ kind: 'task', id: t.id, title: t.text, emoji: t.emoji || '', group: groupById(t.group).id,
      time: timed && d === today ? formatTimeShort(new Date(s)) : (d && d < today ? 'from ' + DAYS[calParse_(d).getDay()].substr(0, 3) : ''),
      r: r, s: timed && d === today ? s : Infinity, n: i });
  }
  list.sort(function (a, b) { return a.r - b.r || (a.s === b.s ? 0 : a.s < b.s ? -1 : 1) || a.n - b.n; });
  return list.slice(0, 3);
}

var Top3 = {
  sig: '',
  render: function (now) {
    var items = topThings(Sync.state.tasks, Sync.state.board, now.getTime()), box = $('top3'), sig = JSON.stringify(items), i;
    if (sig === Top3.sig) { return; }
    Top3.sig = sig;
    box.innerHTML = '<div id="topLabel">Top 3</div>';
    if (!items.length) {
      var e = document.createElement('div');
      e.className = 'topFree';
      e.textContent = 'Nothing you have to do right now. Tap + to add something.';
      box.appendChild(e);
    }
    for (i = 0; i < items.length; i++) { box.appendChild(Top3.card_(items[i], i + 1)); }
  },
  card_: function (it, n) {
    var c = document.createElement('div');
    c.className = 'topCard g-' + it.group;
    c.setAttribute('data-id', it.id);
    c.innerHTML = '<div class="topN">' + n + '</div><div class="topT"><div class="tt">' + (it.emoji && it.kind === 'task' ? Board.esc_(it.emoji) + ' ' : '') +
      Board.esc_(it.title) + '</div>' + (it.time ? '<div class="tm">' + Board.esc_(it.time) + '</div>' : '') + '</div><span class="topCk"></span>';
    c.addEventListener('click', function () {
      if (/ gone/.test(c.className)) { return; }
      c.className += ' gone';                                // check it, let it be seen, then bring in the next one
      setTimeout(function () {
        if (it.kind === 'focus') { Sync.apply({ action: 'setBoard', key: 'focusDone', value: true }); Buddy.cheer_('Nice. One less thing.'); Buddy.update(new Date()); }
        else { Sync.apply({ action: 'completeTask', id: it.id, done: true }); }
      }, 600);
    }, false);
    return c;
  }
};

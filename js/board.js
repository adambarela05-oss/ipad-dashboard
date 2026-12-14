/* ==========================================================================
   BOARD — Focus, time blocks, tasks and brain dump.
   Every change goes through Sync.apply(op): shown instantly, saved on the
   device, then sent to Google. Remote changes arrive via Sync.onChange.
   ========================================================================== */

var BOARD_FIELDS = { focusInput: 'focus', planMorning: 'morning', planAfternoon: 'afternoon',
                     planEvening: 'evening', brainDump: 'brainDump' };

var Board = {
  lastSig: null,   // null = never drawn (so an empty list still shows its message)
  heroSig: null,
  events: [],      // Google Calendar events (filled in by the calendar panel, step 7)
  fieldTimers: {},
  lines: {},       // one friendly line per kind, picked once so it doesn't flicker

  line_: function (kind) {
    if (!Board.lines[kind]) { Board.lines[kind] = humorPick(kind, CONFIG.JOKES); }
    return Board.lines[kind];
  },

  init: function () {
    Board.bindFields_();
    Board.bindFocusDone_();
    Board.bindTasks_();
    Board.bindNewDay_();
    $('focusStar').innerHTML = spriteSvg('star', 2);
    Sync.onChange(Board.render);
    Board.render(Sync.state);
  },

  render: function (state) {
    Board.renderFields_(state);
    Board.renderTasks_(state, false);
    Board.renderHero_(state, new Date());
    if (typeof renderAgenda === 'function') { renderAgenda(); }
  },

  onTick: function (now) {
    Board.renderTasks_(Sync.state, true);   // refresh "due" labels each tick (cheap)
    Board.renderHero_(Sync.state, now);
  },

  /* ---------- the big line at the top: what's next ---------- */
  iconHtml_: function (sprite, emoji, scale) {
    if (sprite && typeof SPRITE_DATA !== 'undefined' && SPRITE_DATA[sprite]) { return spriteSvg(sprite, scale); }
    return emoji ? '<span>' + emoji + '</span>' : '';
  },
  greeting_: function (now) {
    var h = now.getHours();
    if (h < 5 || h >= 22) { return 'Good night'; }
    return h < 12 ? 'Good morning' : (h < 17 ? 'Good afternoon' : 'Good evening');
  },
  renderHero_: function (state, now) {
    var n = nextUp(Board.events, state.tasks, now.getTime());
    var when = n ? formatCountdown(n.startMs, now.getTime()) : '';
    var sig = n ? [n.title, n.sprite, n.emoji, when].join('|') : 'none|' + Board.greeting_(now);
    if (sig === Board.heroSig) { return; }
    Board.heroSig = sig;
    var label = $('heroLabel'), text = $('heroText'), icon = $('heroIcon');
    if (!n) {
      label.innerHTML = '&nbsp;';
      text.className = 'grow calm';
      text.textContent = Board.greeting_(now);
      icon.className = 'chip nogrow none'; icon.innerHTML = '';
      return;
    }
    label.textContent = 'Next up';
    text.className = 'grow';
    text.textContent = n.title + ' ';
    var em = document.createElement('em');
    em.textContent = when;
    text.appendChild(em);
    var ic = Board.iconHtml_(n.sprite, n.emoji, 3);
    icon.className = (ic ? "chip nogrow" : "chip nogrow none") + (n.startMs - now.getTime() <= 15 * 60000 ? " wiggle" : "");
    icon.innerHTML = ic;
  },

  /* ---------- text fields (auto-saved, synced) ---------- */
  bindFields_: function () {
    var id;
    for (id in BOARD_FIELDS) { Board.bindField_(id, BOARD_FIELDS[id]); }
  },
  bindField_: function (id, key) {
    var el = $(id);
    function send() {
      clearTimeout(Board.fieldTimers[id]);
      Sync.apply({ action: 'setBoard', key: key, value: el.value });
    }
    el.addEventListener('input', function () {
      clearTimeout(Board.fieldTimers[id]);
      Board.fieldTimers[id] = setTimeout(send, 700);
    }, false);
    el.addEventListener('blur', send, false);
    if (el.tagName === 'INPUT') {
      el.addEventListener('keydown', function (e) { if (e.keyCode === 13) { el.blur(); } }, false);
    }
  },
  renderFields_: function (state) {
    for (var id in BOARD_FIELDS) {
      var el = $(id), v = state.board[BOARD_FIELDS[id]] || '';
      // never overwrite what someone is typing right now
      if (el !== document.activeElement && el.value !== v) { el.value = v; }
    }
    var box = $('focusBox');
    var want = 'row center-y' + (state.board.focusDone ? ' done' : '');
    if (box.className.replace(' celebrate', '') !== want) { box.className = want; }
  },

  bindFocusDone_: function () {
    $('focusDoneBtn').addEventListener('click', function () {
      var nowDone = !Sync.state.board.focusDone;
      Sync.apply({ action: 'setBoard', key: 'focusDone', value: nowDone });
      var box = $('focusBox');
      if (nowDone) {
        box.className = 'row center-y done'; void box.offsetWidth; box.className = 'row center-y done celebrate';
        setTimeout(function () { box.className = box.className.replace(' celebrate', ''); }, 1000);
      }
    }, false);
  },

  bindNewDay_: function () {
    $('freshBtn').addEventListener('click', function () {
      if (!window.confirm('Start a fresh day?\n\nThis clears the Focus box and the Morning, Afternoon and Evening plan. Tasks and Brain Dump stay.')) { return; }
      var keys = ['focus', 'morning', 'afternoon', 'evening'];
      for (var i = 0; i < keys.length; i++) { Sync.apply({ action: 'setBoard', key: keys[i], value: '' }); }
      Sync.apply({ action: 'setBoard', key: 'focusDone', value: false });
    }, false);
  },

  /* ---------- tasks ---------- */
  bindTasks_: function () {
    $('taskAddBtn').addEventListener('click', Board.addTask_, false);
    $('taskInput').addEventListener('keydown', function (e) { if (e.keyCode === 13) { Board.addTask_(); } }, false);
    $('clearDoneBtn').addEventListener('click', function () { Sync.apply({ action: 'clearCompleted' }); }, false);
  },
  addTask_: function () {
    var inp = $('taskInput');
    var text = inp.value.replace(/^\s+|\s+$/g, '');
    if (!text) { return; }
    Sync.apply({ action: 'addTask', id: 't' + Date.now().toString(36) + randInt(100, 999), text: text, source: 'ipad' });
    inp.value = '';
    var ul = $('taskList'); ul.scrollTop = ul.scrollHeight;
  },

  dueLabel_: function (t, now) {
    if (!t.due) { return ''; }
    var d = new Date(t.due);
    if (dateKey(d) === dateKey(now)) { return formatTimeShort(d); }
    var tomorrow = new Date(now.getTime() + 86400000);
    if (dateKey(d) === dateKey(tomorrow)) { return 'Tomorrow ' + formatTimeShort(d); }
    return DAYS[d.getDay()].substr(0, 3) + ' ' + formatTimeShort(d);
  },

  /* due within 30 min (or up to an hour late) and not done: its icon hops */
  soon_: function (t, now) {
    if (t.done || !t.due) { return false; }
    var m = (new Date(t.due).getTime() - now.getTime()) / 60000;
    return m <= 30 && m > -60;
  },

  /* a little 8-bit confetti pop from the checkbox */
  burst_: function (anchor) {
    var cols = ["#F2C94C", "#7FB8A4", "#E39B5B", "#6FA3C7"], i, sq;
    for (i = 0; i < 8; i++) {
      sq = document.createElement("i");
      sq.className = "spark";
      sq.style.background = cols[i % 4];
      anchor.appendChild(sq);
      (function (el, a) {
        setTimeout(function () {
          var d = 30 + (a % 2) * 10, ang = a * Math.PI / 4;
          var tr = "translate(" + Math.round(Math.cos(ang) * d) + "px," + Math.round(Math.sin(ang) * d) + "px)";
          el.style.webkitTransform = tr; el.style.transform = tr; el.style.opacity = 0;
        }, 20);
        setTimeout(function () { if (el.parentNode) { el.parentNode.removeChild(el); } }, 700);
      })(sq, i);
    }
  },

  sig_: function (state, now) {
    var parts = [];
    for (var i = 0; i < state.tasks.length; i++) {
      var t = state.tasks[i];
      parts.push([t.id, t.text, t.done, t.group, t.emoji, t.sprite, Board.dueLabel_(t, now), Board.soon_(t, now)].join('|'));
    }
    return parts.join('\n');
  },

  renderTasks_: function (state, tickOnly) {
    var now = new Date();
    var sig = Board.sig_(state, now);
    if (sig === Board.lastSig) { return; }
    Board.lastSig = sig;
    var ul = $('taskList');
    ul.innerHTML = '';
    var tasks = state.tasks.slice(0).sort(function (a, b) { return a.order - b.order; });
    if (!tasks.length) {
      var e = document.createElement('li');
      e.className = 'empty';
      e.textContent = Board.line_('empty');
      ul.appendChild(e);
    }
    Board.wiggles = 0;   // at most 3 hopping icons at once
    for (var i = 0; i < tasks.length; i++) { ul.appendChild(Board.taskLi_(tasks[i], now)); }
    Board.updateCount_(state);
  },

  updateCount_: function (state) {
    var left = 0;
    for (var i = 0; i < state.tasks.length; i++) { if (!state.tasks[i].done) { left++; } }
    $('taskCount').textContent = state.tasks.length ? (left === 0 ? Board.line_('allDone') : left + (left === 1 ? ' task' : ' tasks') + ' to go') : 'Tasks';
    $('clearDoneBtn').className = 'flink' + (state.tasks.length > left ? '' : ' hide');
  },

  taskLi_: function (t, now) {
    var li = document.createElement('li');
    li.className = t.done ? 'done' : '';
    var bar = document.createElement('span');
    bar.className = 'tbar';
    bar.style.background = 'var(--' + (groupById(t.group).id || 'normal') + ')';

    var chk = document.createElement('button');
    chk.type = 'button'; chk.className = 'chk';
    chk.innerHTML = '<span class="ring"></span><span class="box"></span><span class="tick"></span>';
    chk.addEventListener('click', function () {
      var done = !(li.className.indexOf('done') > -1);
      Sync.apply({ action: 'completeTask', id: t.id, done: done });
      // keep this row (and its animation) instead of redrawing the list
      Board.lastSig = Board.sig_(Sync.state, new Date());
      Board.updateCount_(Sync.state);
      if (done) {
        li.className = 'done'; void li.offsetWidth; li.className = 'done pop'; Board.burst_(chk);
        setTimeout(function () { li.className = li.className.replace(' pop', ''); }, 700);
      } else {
        li.className = '';
      }
    }, false);

    var icon = document.createElement('span');
    var ic = Board.iconHtml_(t.sprite, t.emoji, 2);
    icon.className = 'ticon chip' + (ic ? '' : ' blank');
    icon.innerHTML = ic;
    if (ic && Board.soon_(t, now) && Board.wiggles < 3) { icon.className += " wiggle"; Board.wiggles++; }

    var body = document.createElement('div');
    body.className = 'tbody tap';
    var txt = document.createElement('div');
    txt.className = 'ttext';
    txt.textContent = t.text;
    body.appendChild(txt);
    var due = Board.dueLabel_(t, now);
    if (due) {
      var dd = document.createElement('div');
      dd.className = 'tdue';
      dd.textContent = due;
      body.appendChild(dd);
    }
    body.addEventListener('click', function () { chk.click(); }, false);

    var del = document.createElement('button');
    del.type = 'button'; del.className = 'del'; del.innerHTML = '&times;';
    del.setAttribute('aria-label', 'Delete task');
    del.addEventListener('click', function () { Sync.apply({ action: 'deleteTask', id: t.id }); }, false);

    li.appendChild(bar); li.appendChild(icon); li.appendChild(body); li.appendChild(del); li.appendChild(chk);
    return li;
  }
};

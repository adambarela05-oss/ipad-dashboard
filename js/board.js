/* ==========================================================================
   BOARD — header (Next up), the one thing, the week, the To do strip and
   the sheets (day, notes). Every change goes through Sync.apply(op): shown
   instantly, saved on the device, then sent to Google. Remote changes
   arrive via Sync.onChange. Pure logic lives in week.js / transition.js /
   stack.js; this file only draws and wires taps.
   ========================================================================== */

var BOARD_FIELDS = { focusInput: 'focus', planMorning: 'morning', planAfternoon: 'afternoon',
                     planEvening: 'evening', brainDump: 'brainDump' };
var WEEK_CAP = 3;   // cards per day column before "+N more"

var Board = {
  weekSig: null,
  heroSig: null,
  events: [],      // Google Calendar events (set by calendar.js)
  cols: [],        // last weekColumns() result
  openDayKey: null,
  fieldTimers: {},
  lines: {},       // one friendly line per kind, picked once so it doesn't flicker

  line_: function (kind) {
    if (!Board.lines[kind]) { Board.lines[kind] = humorPick(kind, CONFIG.JOKES); }
    return Board.lines[kind];
  },
  esc_: function (s) {
    return String(s === null || s === undefined ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  },

  init: function () {
    Board.bindFields_();
    Board.bindFocusDone_();
    Board.bindNewDay_();
    Board.bindSheets_();
    Sync.onChange(Board.render);
    Board.render(Sync.state);
  },

  render: function (state) {
    Board.renderFields_(state);
    Board.renderHero_(state, new Date());
    Board.renderWeek_(state, new Date(), false);
    Board.updateCount_(state);
    if (typeof Board.renderBands_ === 'function') { Board.renderBands_(new Date()); }
  },

  onTick: function (now) {
    Board.renderWeek_(Sync.state, now, true);   // past events fade, day rolls over (cheap: skipped when unchanged)
    Board.renderHero_(Sync.state, now);
    if (typeof Board.renderBands_ === 'function') { Board.renderBands_(now); }
  },

  /* ---------- the big line at the top: what's next ---------- */
  greeting_: function (now) {
    var h = now.getHours();
    if (h < 5 || h >= 22) { return 'Good night'; }
    return h < 12 ? 'Good morning' : (h < 17 ? 'Good afternoon' : 'Good evening');
  },
  renderHero_: function (state, now) {
    var n = nextUp(Board.events, state.tasks, now.getTime());
    var when = n ? formatCountdown(n.startMs, now.getTime()) : '';
    var sig = n ? [n.title, n.emoji, when].join('|') : 'none|' + Board.greeting_(now);
    if (sig === Board.heroSig) { return; }
    Board.heroSig = sig;
    var label = $('heroLabel'), text = $('heroText'), icon = $('heroIcon');
    if (!n) {
      label.innerHTML = '&nbsp;';
      text.className = 'grow calm';
      text.textContent = Board.greeting_(now);
      icon.className = 'nogrow none'; icon.innerHTML = '';
      return;
    }
    label.textContent = 'Next up';
    text.className = 'grow';
    text.textContent = n.title + ' ';
    var em = document.createElement('em');
    em.textContent = when;
    text.appendChild(em);
    icon.className = n.emoji ? 'nogrow' : 'nogrow none';
    icon.textContent = n.emoji || '';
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
      if (!window.confirm('Start a fresh day?\n\nThis clears the one thing and the Morning, Afternoon and Evening notes. Tasks and Brain dump stay.')) { return; }
      var keys = ['focus', 'morning', 'afternoon', 'evening'];
      for (var i = 0; i < keys.length; i++) { Sync.apply({ action: 'setBoard', key: keys[i], value: '' }); }
      Sync.apply({ action: 'setBoard', key: 'focusDone', value: false });
    }, false);
    $('clearDoneBtn').addEventListener('click', function () { Sync.apply({ action: 'clearCompleted' }); }, false);
  },

  /* ---------- week ---------- */
  renderWeek_: function (state, now, tickOnly) {
    var cols = weekColumns(Board.events, state.tasks, now.getTime());
    var todo = todoTasks(state.tasks);
    var sig = JSON.stringify(cols) + '|' + JSON.stringify(todo);
    if (tickOnly && sig === Board.weekSig) { return; }
    Board.weekSig = sig;
    Board.cols = cols;

    var week = $('week'), i, j, col, el, head, cap, d;
    week.innerHTML = '';
    for (i = 0; i < cols.length; i++) {
      col = cols[i];
      el = document.createElement('div');
      el.className = 'col' + (col.isToday ? ' today' : '');
      head = document.createElement('div');
      head.className = 'colHead';
      d = calParse_(col.key);
      head.innerHTML = col.isToday ? 'Today<span>' + DAYS[d.getDay()].substr(0, 3) + ' ' + d.getDate() + '</span>'
                                   : DAYS[d.getDay()].substr(0, 3) + '<span>' + d.getDate() + '</span>';
      el.appendChild(head);
      cap = capItems(col.items, col.isToday && typeof PHONE !== 'undefined' && PHONE ? 1000 : WEEK_CAP);
      for (j = 0; j < cap.shown.length; j++) { el.appendChild(Board.cardEl_(cap.shown[j])); }
      if (cap.more) { el.appendChild(Board.moreBtn_(col.key, cap.more)); }
      if (col.isToday) { Board.todayLine_(el, col); }
      week.appendChild(el);
    }
    Board.renderTodo_(todo);
    if (Board.openDayKey) { Board.fillDay_(Board.openDayKey); }
  },

  todayLine_: function (el, col) {
    var open = 0, tasks = 0, i;
    for (i = 0; i < col.items.length; i++) {
      if (col.items[i].kind === 'task') { tasks++; if (!col.items[i].done) { open++; } }
      else if (!col.items[i].past) { open++; }
    }
    if (open) { return; }
    var p = document.createElement('div');
    p.className = 'card g-normal';
    p.style.borderLeftColor = 'transparent';
    p.innerHTML = '<div class="cb"><div class="nt" style="font-size:16px">' + Board.esc_(Board.line_(tasks ? 'allDone' : 'empty')) + '</div></div>';
    el.appendChild(p);
  },

  moreBtn_: function (key, n) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'more';
    b.textContent = '+' + n + ' more';
    b.addEventListener('click', function () { Board.openDay_(key); }, false);
    return b;
  },

  /* One card for a week item or a To do task. */
  cardEl_: function (it) {
    var c = document.createElement('div');
    c.className = 'card g-' + (it.group || 'normal') + (it.kind === 'event' ? ' event' : '') +
                  (it.done ? ' done' : '') + (it.past ? ' past' : '');
    c.setAttribute('data-id', it.id);
    var meta = it.time ? '<div class="tm">' + Board.esc_(it.time) + '</div>' : '';
    if (it.note) { meta += '<div class="nt">' + Board.esc_(it.note) + '</div>'; }
    c.innerHTML = (it.emoji ? '<span class="em">' + Board.esc_(it.emoji) + '</span>' : '') +
      '<div class="cb"><div class="tt">' + Board.esc_(it.title) + '</div>' + meta + '</div>' +
      (it.kind === 'task' ? '<span class="ck"></span>' : '');
    if (it.kind === 'task') { Board.bindCard_(c, it); }
    return c;
  },
  /* Taps and holds on task cards (set up in the interactions step). */
  bindCard_: function (el, it) { },

  /* ---------- To do strip ---------- */
  renderTodo_: function (todo) {
    var box = $('todo'), i, t;
    box.innerHTML = '';
    if (!todo.length) {
      var e = document.createElement('span');
      e.id = 'todoEmpty';
      e.textContent = 'Nothing waiting. Tap + to add.';
      box.appendChild(e);
      return;
    }
    for (i = 0; i < todo.length; i++) {
      t = todo[i];
      box.appendChild(Board.cardEl_({ kind: 'task', id: t.id, title: t.text, emoji: t.emoji || '', group: groupById(t.group).id,
        time: '', startMs: null, done: !!t.done, past: false, note: '' }));
    }
  },

  updateCount_: function (state) {
    var anyDone = false;
    for (var i = 0; i < state.tasks.length; i++) { if (state.tasks[i].done && !state.tasks[i].stack) { anyDone = true; } }
    $('clearDoneBtn').className = 'flink' + (anyDone ? '' : ' hide');
  },

  /* ---------- sheets: day list, notes ---------- */
  bindSheets_: function () {
    $('dayClose').addEventListener('click', function () { Board.closeSheet_('daySheet'); Board.openDayKey = null; }, false);
    $('notesBtn').addEventListener('click', function () { Board.openSheet_('notesSheet'); }, false);
    $('notesClose').addEventListener('click', function () {
      if (document.activeElement && document.activeElement.blur) { document.activeElement.blur(); }
      Board.closeSheet_('notesSheet');
    }, false);
  },
  openSheet_: function (id) { $(id).className = 'sheet show'; },
  closeSheet_: function (id) { $(id).className = 'sheet'; },

  openDay_: function (key) {
    Board.openDayKey = key;
    Board.fillDay_(key);
    Board.openSheet_('daySheet');
  },
  fillDay_: function (key) {
    var col = null, i;
    for (i = 0; i < Board.cols.length; i++) { if (Board.cols[i].key === key) { col = Board.cols[i]; } }
    var list = $('dayList');
    list.innerHTML = '';
    if (!col) { return; }
    $('dayTitle').textContent = col.label === 'Today' || col.label === 'Tomorrow' ? col.label : col.label + ' ' + calParse_(key).getDate();
    for (i = 0; i < col.items.length; i++) { list.appendChild(Board.dayRow_(col.items[i])); }
  },
  dayRow_: function (it) {
    var r = document.createElement('div');
    r.className = 'dsRow row center-y' + (it.done ? ' done' : '');
    var meta = [it.time, it.note].join(' ').replace(/^\s+|\s+$/g, '');
    r.innerHTML = '<div class="em nogrow">' + Board.esc_(it.emoji) + '</div><div class="grow"><div class="tt">' + Board.esc_(it.title) +
      '</div>' + (meta ? '<div class="tm">' + Board.esc_(meta) + '</div>' : '') + '</div>';
    if (it.kind === 'task') {
      var ck = document.createElement('button');
      ck.type = 'button'; ck.className = 'dsBtn'; ck.innerHTML = '&#10003;';
      ck.setAttribute('aria-label', it.done ? 'Not done' : 'Done');
      ck.addEventListener('click', function () { Sync.apply({ action: 'completeTask', id: it.id, done: !it.done }); }, false);
      var del = document.createElement('button');
      del.type = 'button'; del.className = 'dsBtn'; del.innerHTML = '&times;';
      del.setAttribute('aria-label', 'Delete');
      del.addEventListener('click', function () { Sync.apply({ action: 'deleteTask', id: it.id }); }, false);
      r.appendChild(ck); r.appendChild(del);
    }
    return r;
  }
};

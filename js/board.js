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
    Board.bindBands_();
    Sync.onChange(Board.render);
    Board.render(Sync.state);
  },

  render: function (state) {
    Board.renderFields_(state);
    Board.renderHero_(state, new Date());
    Top3.render(new Date());
    Board.renderWeek_(state, new Date(), false);
    Board.updateCount_(state);
    if (typeof Board.renderBands_ === 'function') { Board.renderBands_(new Date()); }
  },

  onTick: function (now) {
    Board.renderWeek_(Sync.state, now, true);   // past events fade, day rolls over (cheap: skipped when unchanged)
    Board.renderHero_(Sync.state, now);
    Top3.render(now);
    if (typeof Board.renderBands_ === 'function') { Board.renderBands_(now); }
  },

  /* ---------- the big line at the top: what's next ---------- */
  greeting_: function (now) { return greeting(now, CONFIG.NAME); },
  renderHero_: function (state, now) {
    var n = nextUp(Board.events, state.tasks, now.getTime());
    var when = n ? formatCountdown(n.startMs, now.getTime()) : '';
    var sig = (n ? [n.title, n.emoji, when].join('|') : 'none') + '|' + Board.greeting_(now);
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
    label.textContent = Board.greeting_(now) + '. Next up:';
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
    var phone = typeof PHONE !== 'undefined' && PHONE, top = phone ? topThings(state.tasks, state.board, now.getTime()) : [];   // the phone lists what is not in the Top 3
    var sig = JSON.stringify(cols) + '|' + JSON.stringify(todo) + '|' + JSON.stringify(top);
    if (sig === Board.weekSig) { return; }   // unchanged: keep the cards (and any open Delete button)
    Board.weekSig = sig;
    Board.cols = cols;

    var week = $('week'), i, j, col, el, head, cap, d, items;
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
      items = phone && col.isToday ? withoutTop(col.items, top) : col.items;
      if (phone && col.isToday) { head.textContent = 'Also today'; if (!items.length) { el.className += ' none'; } }
      cap = capItems(items, col.isToday && phone ? 1000 : WEEK_CAP);
      var box = document.createElement('div');
      box.className = 'cards';
      for (j = 0; j < cap.shown.length; j++) { box.appendChild(Board.cardEl_(cap.shown[j])); }
      if (col.isToday && !phone) { Board.todayLine_(box, col); }
      el.appendChild(box);
      if (cap.more) { el.appendChild(Board.moreBtn_(col.key, cap.more)); }
      week.appendChild(el);
    }
    if (phone) { $('todoLabel').textContent = 'Anytime'; todo = withoutTop(todo, top); }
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
    if (it.id === Board.popId) {
      c.className += ' pop';
      setTimeout(function () { Board.popId = null; c.className = c.className.replace(' pop', ''); }, 450);
    }
    var meta = it.time ? '<div class="tm">' + Board.esc_(it.time) + '</div>' : '';
    if (it.note) { meta += '<div class="nt">' + Board.esc_(it.note) + '</div>'; }
    c.innerHTML = (it.emoji ? '<span class="em">' + Board.esc_(it.emoji) + '</span>' : '') +
      '<div class="cb"><div class="tt">' + Board.esc_(it.title) + '</div>' + meta + '</div>' +
      (it.kind === 'task' ? '<span class="ck"></span>' : '');
    if (it.kind === 'task') { Board.bindCard_(c, it); }
    return c;
  },
  /* Tap a task card = done / not done. Hold it ~0.6 s = a Delete button.
     A hold that turns into a scroll (moves > 10 px) does nothing. */
  bindCard_: function (el, it) {
    var timer = null, sx = 0, sy = 0, held = false;
    function start(x, y) {
      held = false; sx = x; sy = y;
      clearTimeout(timer);
      timer = setTimeout(function () { held = true; Board.showDelete_(el, it); }, 600);
    }
    function move(x, y) { if (Math.abs(x - sx) > 10 || Math.abs(y - sy) > 10) { clearTimeout(timer); } }
    function end() { clearTimeout(timer); }
    el.addEventListener('touchstart', function (e) { start(e.touches[0].clientX, e.touches[0].clientY); }, false);
    el.addEventListener('touchmove', function (e) { move(e.touches[0].clientX, e.touches[0].clientY); }, false);
    el.addEventListener('touchend', function (e) {
      end();
      if (held) { e.preventDefault(); held = false; }   // no click (and no tick-off) after a hold
    }, false);
    el.addEventListener('touchcancel', end, false);
    el.addEventListener('mousedown', function (e) { start(e.clientX, e.clientY); }, false);
    el.addEventListener('mousemove', function (e) { move(e.clientX, e.clientY); }, false);
    el.addEventListener('mouseup', end, false);
    el.addEventListener('contextmenu', function (e) { e.preventDefault(); }, false);
    el.addEventListener('click', function () {
      if (held) { held = false; return; }
      if (Board.delBtn && Board.delBtn.parentNode === el) { return; }
      Board.popId = it.done ? null : it.id;
      Sync.apply({ action: 'completeTask', id: it.id, done: !it.done });
    }, false);
  },
  delBtn: null,
  delShownAt: 0,
  delJustShown: false,   // the click that ends a hold must not close the button
  showDelete_: function (el, it) {
    Board.hideDelete_();
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'delBtn'; b.textContent = 'Delete';
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      Board.hideDelete_();
      Sync.apply({ action: 'deleteTask', id: it.id });
    }, false);
    el.appendChild(b);
    Board.delBtn = b;
    Board.delShownAt = Date.now();
    Board.delJustShown = true;
  },
  hideDelete_: function () {
    if (Board.delBtn && Board.delBtn.parentNode) { Board.delBtn.parentNode.removeChild(Board.delBtn); }
    Board.delBtn = null;
  },

  /* ---------- add sheet ---------- */
  addDay: '',
  /* From the calendar: day 'YYYY-MM-DD' and time 'HH:MM' are filled in already. */
  openAdd_: function (day, time) {
    var chips = addDayChips(Date.now()), i, d, known = false;
    if (typeof day !== 'string') { day = ''; time = ''; }
    $('addText').value = '';
    $('addTime').value = time || '';
    $('addFirst').className = '';
    Board.addDay = day || chips[0].key;
    for (i = 0; i < chips.length; i++) { if (chips[i].key === Board.addDay) { known = true; } }
    if (!known) {
      d = calParse_(day);
      chips.unshift({ key: day, label: DAYS[d.getDay()].substr(0, 3) + ', ' + MONTHS[d.getMonth()].substr(0, 3) + ' ' + d.getDate() });
    }
    if (PHONE) { Phone.openAdd(); }
    Board.renderDayChips_(chips);
    Board.openSheet_('addSheet');
    $('addText').focus();
  },
  renderDayChips_: function (all) {
    var box = $('addDays'), i, chips = PHONE ? Phone.dayChips(all) : all;
    box.innerHTML = '';
    for (i = 0; i < chips.length; i++) {
      (function (c) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'dayChip' + (c.key === Board.addDay ? ' on' : '');
        b.textContent = c.label;
        b.addEventListener('click', function () {
          if (c.key === 'more') { Phone.allDays = true; } else { Board.addDay = c.key; }
          Board.renderDayChips_(all);
        }, false);
        box.appendChild(b);
      })(chips[i]);
    }
  },
  addFromSheet_: function () {
    var op = addTaskOp($('addText').value, Board.addDay, $('addTime').value,
                       't' + Date.now().toString(36) + randInt(100, 999), Date.now());
    if (!op) { $('addText').focus(); return; }
    if ($('addFirst').className === 'on') {        // becomes "my #1 today"; the one it replaces goes back on today's list
      var old = Sync.state.board;
      if (old.focus && !old.focusDone) { Sync.apply({ action: 'addTask', id: op.id + 'b', text: old.focus, day: dateKey(new Date()), due: null, source: 'ipad' }); }
      Sync.apply({ action: 'setBoard', key: 'focus', value: op.text });
      Sync.apply({ action: 'setBoard', key: 'focusDone', value: false });
    } else { Sync.apply(op); }
    $('addText').blur();
    Board.closeSheet_('addSheet');
  },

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

  /* ---------- bands: 5-minute warning + morning stack ---------- */
  dismissed: {},
  bandSig: null,
  stackSig: null,
  bindBands_: function () {
    Board.dismissed = pruneDismissed(store.get('bandDismissed', {}), Date.now());
    $('bandOk').addEventListener('click', function () {
      var id = $('band').getAttribute('data-id');
      if (id) { Board.dismissed[id] = Date.now(); store.set('bandDismissed', Board.dismissed); }
      Board.bandSig = null;
      Board.renderBands_(new Date());
    }, false);
    // "Review the board" checks itself off when the board is touched after the step before it
    function touched(e) {
      if ($('stackBand').contains(e.target)) { return; }
      var id = stackAutoStep(stackView(Sync.state.tasks, Date.now(), 'morning'));
      if (id) { Sync.apply({ action: 'completeTask', id: id, done: true }); }
    }
    document.addEventListener('touchstart', touched, true);
    document.addEventListener('mousedown', touched, true);
  },
  renderBands_: function (now) {
    var skip = Board.dismissed, walk = walkDue(Sync.state.tasks, now.getTime()), k;
    if (walk) {                              // the walking buddy announces walks himself
      skip = {};
      for (k in Board.dismissed) { skip[k] = Board.dismissed[k]; }
      skip[walk.id] = now.getTime();
    }
    var b = transitionBand(Board.events, Sync.state.tasks, now.getTime(), skip);
    var sig = b ? b.id + '|' + bandText(b) : '';
    if (sig !== Board.bandSig) {
      Board.bandSig = sig;
      var band = $('band');
      band.className = 'band row center-y' + (b ? ' show' : '');
      band.setAttribute('data-id', b ? b.id : '');
      $('bandText').textContent = b ? '\u23F3 ' + bandText(b) : '';
    }
    var v = stackView(Sync.state.tasks, now.getTime(), 'morning');
    var ssig = v ? JSON.stringify(v) : '';
    if (ssig === Board.stackSig) { return; }
    Board.stackSig = ssig;
    var sb = $('stackBand'), i;
    sb.className = 'band row center-y' + (v ? ' show' : '');
    sb.innerHTML = '';
    if (!v) { return; }
    var label = document.createElement('div');
    label.id = 'stackLabel';
    label.textContent = '\u2600\uFE0F ' + v.label + (v.allDone ? ' done \u2728' : '');
    sb.appendChild(label);
    if (v.allDone) { return; }
    var row = document.createElement('div');
    row.className = 'grow';
    for (i = 0; i < v.steps.length; i++) {
      if (i > 0) {
        var a = document.createElement('span');
        a.className = 'arrow'; a.innerHTML = '&rarr;';
        row.appendChild(a);
      }
      row.appendChild(Board.stepBtn_(v.steps[i]));
    }
    sb.appendChild(row);
  },
  stepBtn_: function (st) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'step' + (st.done ? ' done' : '') + (st.current ? ' current' : '');
    b.textContent = (st.done ? '\u2713 ' : '') + st.text;
    b.addEventListener('click', function () { Sync.apply({ action: 'completeTask', id: st.id, done: !st.done }); }, false);
    return b;
  },

  /* ---------- sheets: day list, notes ---------- */
  bindSheets_: function () {
    $('addBtn').addEventListener('click', Board.openAdd_, false);
    $('addFirst').addEventListener('click', function () { this.className = this.className ? '' : 'on'; }, false);
    $('addSave').addEventListener('click', Board.addFromSheet_, false);
    $('addCancel').addEventListener('click', function () { $('addText').blur(); Board.closeSheet_('addSheet'); }, false);
    $('addTimeClear').addEventListener('click', function () { $('addTime').value = ''; }, false);
    $('addText').addEventListener('keydown', function (e) { if (e.keyCode === 13) { Board.addFromSheet_(); } }, false);
    document.addEventListener('touchstart', function () { Board.delJustShown = false; }, true);
    document.addEventListener('click', function (e) {
      if (Board.delJustShown) { Board.delJustShown = false; return; }
      if (Board.delBtn && e.target !== Board.delBtn) { Board.hideDelete_(); }
    }, true);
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
    var col = null, i, sources = [Board.cols];
    // the Month page's days come first while it is open (same day, whole list)
    if (typeof MonthView !== 'undefined' && MonthView.isOpen) { sources.unshift(MonthView.cols); }
    for (var s = 0; s < sources.length && !col; s++) {
      for (i = 0; i < sources[s].length; i++) { if (sources[s][i].key === key) { col = sources[s][i]; } }
    }
    var list = $('dayList');
    list.innerHTML = '';
    if (!col) { return; }
    $('dayTitle').textContent = col.title ? col.title :
      (col.label === 'Today' || col.label === 'Tomorrow' ? col.label : col.label + ' ' + calParse_(key).getDate());
    for (i = 0; i < col.items.length; i++) { list.appendChild(Board.dayRow_(col.items[i])); }
    if (!col.items.length) {
      var free = document.createElement('div');
      free.className = 'dsFree';
      free.textContent = 'Nothing planned. You\u2019re free.';
      list.appendChild(free);
    }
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
      del.addEventListener('click', function () {
        if (del.className.indexOf('ask') < 0) {   // first tap asks, second tap deletes
          del.className = 'dsBtn ask'; del.textContent = 'Delete?';
          return;
        }
        Sync.apply({ action: 'deleteTask', id: it.id });
      }, false);
      r.appendChild(ck); r.appendChild(del);
    }
    return r;
  }
};

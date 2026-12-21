/* ==========================================================================
   CALENDAR PAGE — opened from "Calendar" at the bottom. Month, Week and Day
   views; arrows (or a swipe) move by the view you are in. Tap a day in the
   month to open it; tap an empty time to add something there.
   Events for each month are fetched from Google when shown and kept in
   memory for a few minutes. Pure logic: month.js, agenda.js. Strict ES5.
   ========================================================================== */

var MONTH_CACHE_MS = 5 * 60 * 1000;
var CAL_VIEWS = ['month', 'week', 'day'];

var MonthView = {
  view: 'month',
  key: '',         // the selected day; the shown month or week is the one holding it
  grid: null,
  cols: [],        // monthColumns() for the shown month (the day sheet reads these)
  cache: {},       // startKey -> { events, full, ts }
  note: '',
  isOpen: false,
  scrollSig: '',

  init: function () {
    var v = store.get('calView', 'month'), i;
    if (CAL_VIEWS.indexOf(v) > -1) { MonthView.view = v; }
    $('monthBtn').addEventListener('click', MonthView.open, false);
    $('monthClose').addEventListener('click', MonthView.close, false);
    $('monthPrev').addEventListener('click', function () { MonthView.go_(-1); }, false);
    $('monthNext').addEventListener('click', function () { MonthView.go_(1); }, false);
    $('monthToday').addEventListener('click', function () {
      MonthView.key = dateKey(new Date()); MonthView.scrollSig = ''; MonthView.show_();
    }, false);
    $('calAdd').addEventListener('click', function () { Board.openAdd_(MonthView.key, ''); }, false);
    for (i = 0; i < CAL_VIEWS.length; i++) {
      (function (name) { $('view-' + name).addEventListener('click', function () { MonthView.setView_(name); }, false); })(CAL_VIEWS[i]);
    }
    var card = $('monthCard'), sx = 0, sy = 0;
    card.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, false);
    card.addEventListener('touchend', function (e) {
      var t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.abs(dx) > 70 && Math.abs(dy) < 50) { MonthView.go_(dx < 0 ? 1 : -1); }
    }, false);
    Sync.onChange(function () { if (MonthView.isOpen) { MonthView.render_(); } });
  },

  open: function () {
    MonthView.key = dateKey(new Date());
    MonthView.isOpen = true; MonthView.scrollSig = '';
    $('monthSheet').className = 'sheet show';
    MonthView.show_();
  },
  close: function () {
    MonthView.isOpen = false;
    $('monthSheet').className = 'sheet';
  },
  setView_: function (view) {
    MonthView.view = view; store.set('calView', view);
    MonthView.show_();
  },
  /* A day tapped in the month or week: open it without changing which view opens next time. */
  openDay_: function (key) { MonthView.key = key; MonthView.view = 'day'; MonthView.show_(); },
  go_: function (delta) {
    MonthView.key = calendarMove(MonthView.key, MonthView.view, delta);
    MonthView.show_();
  },

  /* Draw what we have, then fetch this month if it isn't fresh. */
  show_: function () {
    var at = calParse_(MonthView.key), grid = monthGrid(at.getFullYear(), at.getMonth(), Date.now()), key = grid.startKey, c = MonthView.cache[key];
    MonthView.grid = grid;
    MonthView.note = c ? (c.full ? '' : MonthView.partialNote_) : 'Loading…';
    MonthView.render_();
    if (c && Date.now() - c.ts < MONTH_CACHE_MS) { return; }
    if (!Api.isConfigured()) { MonthView.note = ''; MonthView.render_(); return; }
    Api.request('calendar', { days: grid.days, from: key }, function (err, data) {
      if (err) {
        if (MonthView.grid && MonthView.grid.startKey === key) {
          MonthView.note = 'Couldn’t reach Google. Showing what’s saved.';
          MonthView.render_();
        }
        return;
      }
      var r = monthReply(data, key);
      MonthView.cache[key] = { events: r.events, full: r.full, ts: Date.now() };
      if (MonthView.grid && MonthView.grid.startKey === key) {
        MonthView.note = r.full ? '' : MonthView.partialNote_;
        MonthView.render_();
      }
    });
  },
  partialNote_: 'Only the next few weeks show until the Google script is updated.',

  render_: function () {
    var grid = MonthView.grid;
    if (!grid) { return; }
    var c = MonthView.cache[grid.startKey];
    MonthView.cols = monthColumns(c ? c.events : Board.events, Sync.state.tasks, Date.now(), grid);
    var byKey = {}, i, w, d, cell, el, cap, j, it, line, dots;
    for (i = 0; i < MonthView.cols.length; i++) { byKey[MonthView.cols[i].key] = MonthView.cols[i]; }
    $('monthTitle').textContent = calendarTitle(MonthView.key, MonthView.view);
    $('monthNote').textContent = MonthView.note;
    for (i = 0; i < CAL_VIEWS.length; i++) { $('view-' + CAL_VIEWS[i]).className = 'segBtn' + (CAL_VIEWS[i] === MonthView.view ? ' on' : ''); }
    $('monthCard').className = 'v-' + MonthView.view;
    if (MonthView.view !== 'month') {
      MonthView.renderAgenda_(byKey);
      if (Board.openDayKey) { Board.fillDay_(Board.openDayKey); }
      return;
    }
    var box = $('monthGrid');
    box.innerHTML = '';
    for (w = 0; w < grid.weeks.length; w++) {
      var row = document.createElement('div');
      row.className = 'mRow row';
      for (d = 0; d < 7; d++) {
        cell = grid.weeks[w][d];
        var items = byKey[cell.key] ? byKey[cell.key].items : [];
        el = document.createElement('div');
        el.className = 'mCell' + (cell.inMonth ? '' : ' out') + (cell.isToday ? ' today' : '') + (cell.isPast ? ' past' : '') +
          (items.length ? ' busy' : '');
        el.innerHTML = '<div class="mNum">' + cell.day + '</div>';
        cap = capItems(items, items.length <= 3 ? 3 : 2);
        for (j = 0; j < cap.shown.length; j++) {
          it = cap.shown[j];
          line = document.createElement('div');
          line.className = 'mItem' + (it.done || it.past ? ' done' : '');
          line.style.borderLeftColor = it.hex;
          line.textContent = it.title;
          el.appendChild(line);
        }
        if (cap.more) {
          line = document.createElement('div');
          line.className = 'mMore';
          line.textContent = '+' + cap.more + ' more';
          el.appendChild(line);
        }
        dots = document.createElement('div');
        dots.className = 'mDots';
        for (j = 0; j < Math.min(items.length, 4); j++) {
          var dot = document.createElement('i');
          dot.style.background = items[j].hex;
          dots.appendChild(dot);
        }
        el.appendChild(dots);
        (function (k) { el.addEventListener('click', function () { MonthView.openDay_(k); }, false); })(cell.key);
        row.appendChild(el);
      }
      box.appendChild(row);
    }
    if (Board.openDayKey) { Board.fillDay_(Board.openDayKey); }
  },

  /* ---------- Week and Day: a strip of days, things with no time, then the hours ---------- */
  el_: function (cls, parent, text) {
    var e = document.createElement('div');
    e.className = cls;
    if (text !== undefined) { e.textContent = text; }
    parent.appendChild(e);
    return e;
  },
  renderAgenda_: function (byKey) {
    var day = MonthView.view === 'day', week = weekKeys(MonthView.key), keys = day ? [MonthView.key] : week;
    var now = new Date(), todayK = dateKey(now), H = MonthView.hourPx_(), i, j, d, el, box, parts = [], anyTop = false;
    var days = $('calDays'), top = $('calTop'), grid = $('calGrid'), scroll = $('calScroll');
    var keep = scroll.scrollTop, sig = MonthView.view + (day ? '' : week[0]);

    days.innerHTML = ''; MonthView.el_('calGut', days);
    for (i = 0; i < 7; i++) {
      d = calParse_(week[i]);
      el = MonthView.el_('calDay' + (week[i] === todayK ? ' today' : '') + (day && week[i] === MonthView.key ? ' sel' : ''), days);
      MonthView.el_('dn', el, DAYS[d.getDay()].substr(0, 3));
      MonthView.el_('dd', el, d.getDate());
      (function (k) { el.addEventListener('click', function () { MonthView.openDay_(k); }, false); })(week[i]);
    }

    for (i = 0; i < keys.length; i++) {
      parts.push(agendaDay(byKey[keys[i]] ? byKey[keys[i]].items : [], keys[i]));
      if (parts[i].top.length) { anyTop = true; }
    }
    top.innerHTML = '';
    top.className = 'row' + (anyTop || day ? '' : ' none');
    MonthView.el_('calGut', top, 'Any time');
    for (i = 0; i < keys.length; i++) {
      box = MonthView.el_('calTopCol', top);
      var cap = capItems(parts[i].top, day ? 1000 : 2);
      for (j = 0; j < cap.shown.length; j++) { box.appendChild(MonthView.item_(cap.shown[j], keys[i], day, 'calChip')); }
      if (cap.more) { MonthView.el_('mMore', box, '+' + cap.more + ' more'); }
      if (day && !parts[i].top.length) {
        MonthView.el_('calFree', box, parts[i].blocks.length ? '' : 'Nothing planned. You\u2019re free.');
      }
    }

    grid.innerHTML = '';
    grid.style.height = (24 * H) + 'px';
    for (i = 0; i < 24; i++) {
      el = MonthView.el_('calHour', grid); el.style.top = (i * H) + 'px'; el.style.height = H + 'px';
      if (i) { MonthView.el_('calLab', el, hourLabel(i)); }
    }
    for (i = 0; i < keys.length; i++) {
      box = MonthView.el_('calCol' + (keys[i] === todayK ? ' today' : ''), $('calGrid'));
      box.style.left = MonthView.pos_(i / keys.length); box.style.width = MonthView.wide_(1 / keys.length);
      (function (k, colEl) {
        colEl.addEventListener('click', function (e) {
          if (e.target !== colEl) { return; }
          Board.openAdd_(k, slotTime((e.clientY - colEl.getBoundingClientRect().top) / H * 60));
        }, false);
      })(keys[i], box);
      for (j = 0; j < parts[i].blocks.length; j++) {
        var b = parts[i].blocks[j];
        el = MonthView.item_(b.it, keys[i], day, 'calBlock' + (b.end - b.start < 45 ? ' short' : ''));
        el.style.top = (b.start / 60 * H + 1) + 'px'; el.style.height = ((b.end - b.start) / 60 * H - 3) + 'px';
        el.style.left = (b.lane / b.lanes * 100) + '%'; el.style.width = 'calc(' + (100 / b.lanes) + '% - 4px)';
        box.appendChild(el);
      }
      if (keys[i] === todayK) {
        el = MonthView.el_('calNow', box); el.id = 'calNow';
      }
    }
    MonthView.tick(now);
    if (sig === MonthView.scrollSig) { scroll.scrollTop = keep; }
    else {
      MonthView.scrollSig = sig;                      // open near now, or at 7 AM on other days
      scroll.scrollTop = Math.max(0, (keys.indexOf(todayK) > -1 ? Math.min(now.getHours() - 1, 16) : 7) * H - 8);
    }
  },
  hourPx_: function () { return MonthView.view === 'day' ? 72 : 58; },
  pos_: function (frac) { return 'calc(64px + (100% - 64px) * ' + frac + ')'; },
  wide_: function (frac) { return 'calc((100% - 64px) * ' + frac + ')'; },
  /* One calendar item. In the Day view tasks check off (tap) and delete (hold)
     like on the board; in the Week view a tap opens that day. */
  item_: function (it, key, day, cls) {
    var e = document.createElement('div');
    e.className = cls + ' g-' + (it.group || 'normal') + (it.kind === 'event' ? ' event' : '') + (it.done ? ' done' : '') + (it.past ? ' past' : '');
    e.innerHTML = (day && it.kind === 'task' ? '<span class="ck"></span>' : '') +
      '<div class="cb"><div class="tt">' + (it.emoji ? Board.esc_(it.emoji) + ' ' : '') + Board.esc_(it.title) + '</div>' +
      (it.time && !it.allDay ? '<div class="tm">' + Board.esc_(it.time) + '</div>' : '') + '</div>';
    if (!day) { e.addEventListener('click', function () { MonthView.openDay_(key); }, false); }
    else if (it.kind === 'task') { Board.bindCard_(e, it); }
    return e;
  },
  /* The red "now" line. */
  tick: function (now) {
    var n = $('calNow');
    if (n) { n.style.top = ((now.getHours() * 60 + now.getMinutes()) / 60 * MonthView.hourPx_()) + 'px'; }
  }
};

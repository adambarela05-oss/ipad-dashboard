/* ==========================================================================
   MONTH PAGE — opened from "Month" at the bottom. A whole month, arrows (or
   a swipe) for other months, tap a day for its full list (the day sheet).
   Events for each month are fetched from Google when shown and kept in
   memory for a few minutes. Pure logic is in month.js. Strict ES5.
   ========================================================================== */

var MONTH_CACHE_MS = 5 * 60 * 1000;

var MonthView = {
  year: 0, m: 0,
  grid: null,
  cols: [],        // monthColumns() for the shown month (the day sheet reads these)
  cache: {},       // startKey -> { events, full, ts }
  note: '',
  isOpen: false,

  init: function () {
    $('monthBtn').addEventListener('click', MonthView.open, false);
    $('monthClose').addEventListener('click', MonthView.close, false);
    $('monthPrev').addEventListener('click', function () { MonthView.go_(-1); }, false);
    $('monthNext').addEventListener('click', function () { MonthView.go_(1); }, false);
    $('monthToday').addEventListener('click', function () {
      var n = new Date(); MonthView.year = n.getFullYear(); MonthView.m = n.getMonth(); MonthView.show_();
    }, false);
    var card = $('monthCard'), sx = 0, sy = 0;
    card.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, false);
    card.addEventListener('touchend', function (e) {
      var t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.abs(dx) > 70 && Math.abs(dy) < 50) { MonthView.go_(dx < 0 ? 1 : -1); }
    }, false);
    Sync.onChange(function () { if (MonthView.isOpen) { MonthView.render_(); } });
  },

  open: function () {
    var n = new Date();
    MonthView.year = n.getFullYear(); MonthView.m = n.getMonth();
    MonthView.isOpen = true;
    $('monthSheet').className = 'sheet show';
    MonthView.show_();
  },
  close: function () {
    MonthView.isOpen = false;
    $('monthSheet').className = 'sheet';
  },
  go_: function (delta) {
    var s = monthShift(MonthView.year, MonthView.m, delta);
    MonthView.year = s.year; MonthView.m = s.m;
    MonthView.show_();
  },

  /* Draw what we have, then fetch this month if it isn't fresh. */
  show_: function () {
    var grid = monthGrid(MonthView.year, MonthView.m, Date.now()), key = grid.startKey, c = MonthView.cache[key];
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
    $('monthTitle').textContent = grid.title;
    $('monthNote').textContent = MonthView.note;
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
        (function (k) { el.addEventListener('click', function () { Board.openDay_(k); }, false); })(cell.key);
        row.appendChild(el);
      }
      box.appendChild(row);
    }
    if (Board.openDayKey) { Board.fillDay_(Board.openDayKey); }
  }
};

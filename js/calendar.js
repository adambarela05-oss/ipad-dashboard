/* ==========================================================================
   CALENDAR — Google Calendar events on the board:
   "Coming up" list, colored dots on the month grid, and the big "Next up".
   Events come from the Google script (action "calendar"), refreshed every few
   minutes and saved on the device so the board still shows them offline.
   ========================================================================== */
var cal = { y: 0, m: 0, timer: null };
var CAL_DAYS = 7;
var CAL_REFRESH_MS = 5 * 60 * 1000;
var AGENDA_MAX = 5;
var TASK_GRACE_MS = 60 * 60 * 1000;   // an undone task stays "next" for an hour after its time

/* ---------- pure helpers (tested in tests/calendar.test.js) ---------- */

/* Start of an event as a Date. All-day dates ("2026-12-16") are local days, not UTC. */
function eventStart(e) { return calParse_(e.start); }
function eventEnd(e) { return calParse_(e.end); }
function calParse_(s) {
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(s);
}

/* Calendar titles for tasks start with their emoji ("💊 Take meds"); drop it for display. */
function eventTitle(e) { return String(e.title || '').replace(/^[^A-Za-z0-9(]+/, '') || String(e.title || ''); }

/* "now", "in 12 min", "in 1 hr 5 min", "in 2 hr", or "at 7:00 PM" when more than 3 hours away. */
function formatCountdown(startMs, nowMs) {
  var mins = Math.round((startMs - nowMs) / 60000);
  if (mins < 1) { return 'now'; }
  if (mins < 60) { return 'in ' + mins + ' min'; }
  if (mins <= 180) {
    var h = Math.floor(mins / 60), m = mins % 60;
    return 'in ' + h + ' hr' + (m ? ' ' + m + ' min' : '');
  }
  return 'at ' + formatTimeShort(new Date(startMs));
}

/* Minutes (ms / 60000) at which tasks are due: an event at one of these is that task's reminder. */
function taskMinutes_(tasks) {
  var out = {}, i, s;
  for (i = 0; i < (tasks || []).length; i++) {
    s = tasks[i].due ? new Date(tasks[i].due).getTime() : NaN;
    if (!isNaN(s)) { out[Math.floor(s / 60000)] = true; }
  }
  return out;
}

/* Earliest of today's not-finished timed events and undone tasks due today.
   An event at the same minute as a task is that task's own reminder, so the
   task decides (done task = nothing next). -> {title, startMs, hex, sprite, emoji} or null */
function nextUp(events, tasks, nowMs) {
  var today = dateKey(new Date(nowMs)), best = null, taskMins = taskMinutes_(tasks), i, s, e, t, c;
  function consider(item) { if (!best || item.startMs < best.startMs) { best = item; } }
  for (i = 0; i < (tasks || []).length; i++) {
    t = tasks[i];
    s = t.due ? new Date(t.due).getTime() : NaN;
    if (isNaN(s) || t.done || dateKey(new Date(s)) !== today || s + TASK_GRACE_MS <= nowMs) { continue; }
    consider({ title: t.text, startMs: s, hex: groupById(t.group).hex, sprite: t.sprite || '', emoji: t.emoji || '' });
  }
  for (i = 0; i < (events || []).length; i++) {
    e = events[i];
    if (e.allDay) { continue; }
    s = eventStart(e).getTime();
    if (isNaN(s) || taskMins[Math.floor(s / 60000)]) { continue; }
    if (dateKey(new Date(s)) !== today || eventEnd(e).getTime() <= nowMs) { continue; }
    c = classifyTask(e.title || '');
    consider({ title: eventTitle(e), startMs: s, hex: e.hex || groupById(c.group).hex, sprite: c.sprite, emoji: c.emoji });
  }
  return best;
}

/* {dayOfMonth: [hex, ...]} for one month (month 0-11), max 3 dots a day.
   All-day events mark every day they cover (their end date is exclusive). */
function monthDots(events, year, month) {
  var out = {}, i, e, d, end, guard;
  function add(day, hex) {
    var list = out[day] || (out[day] = []);
    if (list.length < 3) { list.push(hex); }
  }
  for (i = 0; i < (events || []).length; i++) {
    e = events[i];
    d = eventStart(e);
    if (isNaN(d.getTime())) { continue; }
    end = e.allDay ? eventEnd(e) : null;
    guard = 0;
    do {
      if (d.getFullYear() === year && d.getMonth() === month) { add(d.getDate(), e.hex || '#6FA3C7'); }
      d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
    } while (end && d < end && ++guard < 40);
  }
  return out;
}

/* Upcoming events grouped by day: [{label:'Today'|'Tomorrow'|'Thursday', items:[{time, title, hex}]}].
   Finished events and tasks' own reminders are dropped; at most maxItems items in total. */
function agenda(events, nowMs, maxItems, tasks) {
  var now = new Date(nowMs), todayK = dateKey(now), taskMins = taskMinutes_(tasks);
  var tomorrowK = dateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
  var list = [], out = [], byKey = {}, i, e, s, k, g, count = 0;
  for (i = 0; i < (events || []).length; i++) {
    e = events[i];
    s = eventStart(e);
    if (isNaN(s.getTime()) || eventEnd(e).getTime() <= nowMs) { continue; }
    if (!e.allDay && taskMins[Math.floor(s.getTime() / 60000)]) { continue; }
    list.push({ e: e, s: s });
  }
  list.sort(function (a, b) {
    var ka = dateKey(a.s), kb = dateKey(b.s);
    if (ka !== kb) { return ka < kb ? -1 : 1; }
    if (a.e.allDay !== b.e.allDay) { return a.e.allDay ? -1 : 1; }   // all-day first within a day
    return a.s - b.s;
  });
  for (i = 0; i < list.length && count < maxItems; i++) {
    // an all-day event that started earlier still belongs under today
    k = list[i].s.getTime() < nowMs ? todayK : dateKey(list[i].s);
    g = byKey[k];
    if (!g) {
      g = byKey[k] = { label: k === todayK ? 'Today' : (k === tomorrowK ? 'Tomorrow' : DAYS[list[i].s.getDay()]), items: [] };
      out.push(g);
    }
    g.items.push({ time: list[i].e.allDay ? 'All day' : formatTimeShort(list[i].s), title: eventTitle(list[i].e), hex: list[i].e.hex || '#6FA3C7' });
    count++;
  }
  return out;
}

/* ---------- page: month grid ---------- */

function calShowToday() {
  var n = new Date(); cal.y = n.getFullYear(); cal.m = n.getMonth(); renderCalendar();
}

function renderCalendar() {
  var today = new Date();
  var dots = monthDots(Board.events, cal.y, cal.m);
  $('calTitle').textContent = MONTHS[cal.m] + ' ' + cal.y;
  var startDow = new Date(cal.y, cal.m, 1).getDay();
  var daysInMonth = new Date(cal.y, cal.m + 1, 0).getDate();
  var prevDays = new Date(cal.y, cal.m, 0).getDate();
  var heads = ['S', 'M', 'T', 'W', 'T', 'F', 'S'], html = '<tr>', h, c, j;
  for (h = 0; h < 7; h++) { html += '<th>' + heads[h] + '</th>'; }
  html += '</tr>';
  var cells = Math.ceil((startDow + daysInMonth) / 7) * 7;
  for (c = 0; c < cells; c++) {
    if (c % 7 === 0) { html += '<tr>'; }
    var dayNum = c - startDow + 1, cls = [], label, dotHtml = '';
    if (dayNum < 1) { label = prevDays + dayNum; cls.push('other'); }
    else if (dayNum > daysInMonth) { label = dayNum - daysInMonth; cls.push('other'); }
    else {
      label = dayNum;
      if (c % 7 === 0 || c % 7 === 6) { cls.push('wkend'); }
      if (cal.y === today.getFullYear() && cal.m === today.getMonth() && dayNum === today.getDate()) { cls.push('today'); }
      if (dots[dayNum]) {
        for (j = 0; j < dots[dayNum].length; j++) { dotHtml += '<i style="background:' + dots[dayNum][j] + '"></i>'; }
      }
    }
    html += '<td class="' + cls.join(' ') + '"><span class="d">' + label + '</span><span class="dots">' + dotHtml + '</span></td>';
    if (c % 7 === 6) { html += '</tr>'; }
  }
  $('calGrid').innerHTML = html;
}

/* ---------- page: Coming up ---------- */

function renderAgenda() {
  var groups = agenda(Board.events, Date.now(), AGENDA_MAX, Sync.state.tasks), box = $('agenda'), html = '', i, j, it;
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  if (!groups.length) {
    box.innerHTML = '<div class="agEmpty">Nothing on the calendar this week.</div>';
    return;
  }
  for (i = 0; i < groups.length; i++) {
    html += '<div class="agDay">' + groups[i].label + '</div>';
    for (j = 0; j < groups[i].items.length; j++) {
      it = groups[i].items[j];
      html += '<div class="agEv" style="border-left-color:' + it.hex + '"><span>' + esc(it.time) + '</span>' + esc(it.title) + '</div>';
    }
  }
  box.innerHTML = html;
}

/* ---------- loading events from Google ---------- */

function setEvents(events) {
  Board.events = events || [];
  renderAgenda();
  renderCalendar();
  Board.heroSig = null;
  Board.renderHero_(Sync.state, new Date());
}

function loadEvents() {
  clearTimeout(cal.timer);
  if (!Api.isConfigured()) { return; }
  Api.request('calendar', { days: CAL_DAYS }, function (err, data) {
    if (!err && data && data.events) {
      store.set('calEvents', { ts: Date.now(), events: data.events });
      setEvents(data.events);
    }
    cal.timer = setTimeout(loadEvents, Math.max(CAL_REFRESH_MS, Sync.pollIntervalMs(currentMode())));
  });
}

function initCalendar() {
  $('calPrev').addEventListener('click', function () { cal.m--; if (cal.m < 0) { cal.m = 11; cal.y--; } renderCalendar(); }, false);
  $('calNext').addEventListener('click', function () { cal.m++; if (cal.m > 11) { cal.m = 0; cal.y++; } renderCalendar(); }, false);
  $('calTitle').addEventListener('click', calShowToday, false);
  $('monthBtn').addEventListener('click', function () { calShowToday(); $('month').style.display = 'block'; }, false);
  $('monthClose').addEventListener('click', function () { $('month').style.display = 'none'; }, false);
  var cached = store.get('calEvents', null);
  calShowToday();
  setEvents(cached && cached.events ? cached.events : []);
  loadEvents();
}

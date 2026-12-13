/* ==========================================================================
   CALENDAR — month grid (Google events, Next up and the agenda arrive in step 7).
   ========================================================================== */
var cal = { y: 0, m: 0 };

function calShowToday() {
  var n = new Date(); cal.y = n.getFullYear(); cal.m = n.getMonth(); renderCalendar();
}

function renderCalendar() {
  var today = new Date();
  $('calTitle').textContent = MONTHS[cal.m] + ' ' + cal.y;
  var startDow = new Date(cal.y, cal.m, 1).getDay();
  var daysInMonth = new Date(cal.y, cal.m + 1, 0).getDate();
  var prevDays = new Date(cal.y, cal.m, 0).getDate();
  var heads = ['S', 'M', 'T', 'W', 'T', 'F', 'S'], html = '<tr>', h, c;
  for (h = 0; h < 7; h++) { html += '<th>' + heads[h] + '</th>'; }
  html += '</tr>';
  var cells = Math.ceil((startDow + daysInMonth) / 7) * 7;
  for (c = 0; c < cells; c++) {
    if (c % 7 === 0) { html += '<tr>'; }
    var dayNum = c - startDow + 1, cls = [], label;
    if (dayNum < 1) { label = prevDays + dayNum; cls.push('other'); }
    else if (dayNum > daysInMonth) { label = dayNum - daysInMonth; cls.push('other'); }
    else {
      label = dayNum;
      if (c % 7 === 0 || c % 7 === 6) { cls.push('wkend'); }
      if (cal.y === today.getFullYear() && cal.m === today.getMonth() && dayNum === today.getDate()) { cls.push('today'); }
    }
    html += '<td class="' + cls.join(' ') + '"><span class="d">' + label + '</span></td>';
    if (c % 7 === 6) { html += '</tr>'; }
  }
  $('calGrid').innerHTML = html;
}

function initCalendar() {
  $('calPrev').addEventListener('click', function () { cal.m--; if (cal.m < 0) { cal.m = 11; cal.y--; } renderCalendar(); }, false);
  $('calNext').addEventListener('click', function () { cal.m++; if (cal.m > 11) { cal.m = 0; cal.y++; } renderCalendar(); }, false);
  $('calTitle').addEventListener('click', calShowToday, false);
  calShowToday();
}

/* ---------- Next up: the one upcoming thing shown big at the top ---------- */
var TASK_GRACE_MS = 60 * 60 * 1000;   // an undone task stays "next" for an hour after its time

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

/* Earliest of today's not-finished timed events and undone tasks due today.
   -> {title, startMs, hex, sprite, emoji} or null */
function nextUp(events, tasks, nowMs) {
  var today = dateKey(new Date(nowMs)), best = null, i, s, e, t, c;
  function consider(item) { if (!best || item.startMs < best.startMs) { best = item; } }
  for (i = 0; i < (events || []).length; i++) {
    e = events[i];
    if (e.allDay) { continue; }
    s = new Date(e.start).getTime();
    if (isNaN(s) || dateKey(new Date(s)) !== today || new Date(e.end).getTime() <= nowMs) { continue; }
    c = classifyTask(e.title || '');
    consider({ title: e.title, startMs: s, hex: e.hex || groupById(c.group).hex, sprite: c.sprite, emoji: c.emoji });
  }
  for (i = 0; i < (tasks || []).length; i++) {
    t = tasks[i];
    if (t.done || !t.due) { continue; }
    s = new Date(t.due).getTime();
    if (isNaN(s) || dateKey(new Date(s)) !== today || s + TASK_GRACE_MS <= nowMs) { continue; }
    consider({ title: t.text, startMs: s, hex: groupById(t.group).hex, sprite: t.sprite || '', emoji: t.emoji || '' });
  }
  return best;
}

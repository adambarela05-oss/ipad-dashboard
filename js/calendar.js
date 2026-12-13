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

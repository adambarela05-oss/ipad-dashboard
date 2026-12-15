/* ==========================================================================
   Google Calendar: timed board tasks become colored events with a popup
   alert at the due time; the board reads upcoming events to show them.
   Uses the Advanced Calendar service (needed for per-event colors).
   ========================================================================== */

var CAL_ID = 'primary';
var EVENT_MINUTES = 15;
/* Phone alerts: a 5-minute "start wrapping up" heads-up, then on time. */
var REMINDERS = [{ method: 'popup', minutes: 5 }, { method: 'popup', minutes: 0 }];

/* Creates or updates the event for a timed task. -> eventId */
function syncTaskEvent(task) {
  var start = new Date(task.due);
  var end = new Date(start.getTime() + EVENT_MINUTES * 60000);
  var tz = Session.getScriptTimeZone();   // America/Phoenix
  var resource = {
    summary: decorateTitle(task.text, task.emoji),
    description: 'Added by your Wall Board',
    start: { dateTime: start.toISOString(), timeZone: tz },
    end: { dateTime: end.toISOString(), timeZone: tz },
    colorId: groupById(task.group).colorId,
    status: 'confirmed',
    reminders: { useDefault: false, overrides: REMINDERS },
    extendedProperties: { 'private': { wallBoardTaskId: String(task.id) } }
  };
  if (task.eventId) {
    try { return Calendar.Events.patch(resource, CAL_ID, task.eventId).id; }
    catch (e) { /* event was removed by hand: make a new one */ }
  }
  return Calendar.Events.insert(resource, CAL_ID).id;
}

/* Removes a board-made event; fine if it is already gone. */
function deleteTaskEvent(eventId) {
  if (!eventId) { return; }
  try { Calendar.Events.remove(CAL_ID, eventId); } catch (e) { /* already deleted */ }
}

/* Upcoming events from today 00:00 for `days` days.
   -> [{ id, title, start, end, allDay, group, hex, taskId, routineId, stack }]
   taskId/routineId/stack come from the private tags the board puts on its own events. */
/* Events in the window calendarWindow() (Logic.js) picks: `days` days from
   fromKey ('YYYY-MM-DD'), or from today. */
function listEvents(days, fromKey) {
  var w = calendarWindow(days, fromKey, Date.now());
  var resp = Calendar.Events.list(CAL_ID, {
    timeMin: w.from.toISOString(), timeMax: w.to.toISOString(),
    singleEvents: true, orderBy: 'startTime', maxResults: 250
  });
  var calColor = '#6FA3C7';
  try { calColor = Calendar.CalendarList.get(CAL_ID).backgroundColor || calColor; } catch (e) { }
  var out = [], items = resp.items || [];
  for (var i = 0; i < items.length; i++) {
    var ev = items[i];
    if (ev.status === 'cancelled') { continue; }
    var g = groupForColorId_(ev.colorId);
    var tags = (ev.extendedProperties && ev.extendedProperties['private']) || {};
    out.push({
      taskId: String(tags.wallBoardTaskId || ''),
      routineId: String(tags.wallBoardRoutineId || ''),
      stack: String(tags.wallBoardStack || ''),
      id: ev.id,
      title: ev.summary || '(no title)',
      start: ev.start.dateTime || ev.start.date,
      end: ev.end.dateTime || ev.end.date,
      allDay: !ev.start.dateTime,
      group: g ? g.id : '',
      hex: g ? g.hex : calColor
    });
  }
  return out;
}

function groupForColorId_(colorId) {
  if (!colorId) { return null; }
  for (var i = 0; i < RULE_GROUPS.length; i++) { if (RULE_GROUPS[i].colorId === String(colorId)) { return RULE_GROUPS[i]; } }
  return null;
}

/* "3:00 PM", "3:00 PM tomorrow", or "3:00 PM Friday" — for Siri to say. */
function spokenDue(dueIso) {
  if (!dueIso) { return ''; }
  var tz = Session.getScriptTimeZone();
  var due = new Date(dueIso), now = new Date();
  var time = Utilities.formatDate(due, tz, 'h:mm a');
  var dayDue = Utilities.formatDate(due, tz, 'yyyy-MM-dd');
  var today = Utilities.formatDate(now, tz, 'yyyy-MM-dd');
  var tomorrow = Utilities.formatDate(new Date(now.getTime() + 86400000), tz, 'yyyy-MM-dd');
  if (dayDue === today) { return time; }
  if (dayDue === tomorrow) { return time + ' tomorrow'; }
  return time + ' ' + Utilities.formatDate(due, tz, 'EEEE');
}

/* ==========================================================================
   PAD SLEEP — put the iPad to sleep, or wake it, from the phone.
   The newest command travels as one hidden, already-finished task (text
   "sleep <ms>" or "wake <ms>", stack "screen"), so the Google script needs
   no update and no list, count or Siri summary ever shows it.
   A sleep lasts until the next morning (CONFIG.NIGHT_END); a wake during the
   night lasts an hour, then the night sleep comes back. Strict ES5.
   ========================================================================== */
var PAD_ID = 'ipad-screen', PAD_WAKE_MS = 60 * 60000;

/* -> { mode: 'sleep'|'wake', at: ms } or null */
function padCommand(tasks) {
  for (var i = 0; i < (tasks || []).length; i++) {
    var m = tasks[i].id === PAD_ID && /^(sleep|wake) (\d+)$/.exec(tasks[i].text || '');
    if (m) { return { mode: m[1], at: Number(m[2]) }; }
  }
  return null;
}
/* The first morning after a moment. */
function padMorning(ms) {
  var d = new Date(ms), e = new Date(d.getFullYear(), d.getMonth(), d.getDate(), CONFIG.NIGHT_END_HOUR, CONFIG.NIGHT_END_MIN);
  if (e.getTime() <= ms) { e = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, CONFIG.NIGHT_END_HOUR, CONFIG.NIGHT_END_MIN); }
  return e.getTime();
}
function padSent(cmd, nowMs) { return !!cmd && cmd.mode === 'sleep' && nowMs < padMorning(cmd.at); }
function padWakeUntil(cmd) { return cmd && cmd.mode === 'wake' ? cmd.at + PAD_WAKE_MS : 0; }
/* What the phone's button should say. nightSleeps: the iPad sleeps on its own at night. */
function padAsleep(cmd, nowMs) {
  if (padSent(cmd, nowMs)) { return true; }
  return isNight(new Date(nowMs)) && nowMs >= padWakeUntil(cmd);
}

var PadSleep = {
  last: null,
  /* The newest command this device knows; survives "Clear done". */
  current: function () {
    var c = padCommand(Sync.state && Sync.state.tasks);
    if (PadSleep.last === null) { PadSleep.last = store.get('padCmd', false); }
    if (c && (!PadSleep.last || c.at > PadSleep.last.at)) { PadSleep.last = c; store.set('padCmd', c); }
    return PadSleep.last || null;
  },
  /* Always newer than the last one, even if the two clocks disagree a little. */
  send: function (mode) {
    var c = PadSleep.current(), text = mode + ' ' + Math.max(Date.now(), c ? c.at + 1 : 0), tasks = Sync.state.tasks, i, there = false;
    for (i = 0; i < tasks.length; i++) { if (tasks[i].id === PAD_ID) { there = true; } }
    if (there) { Sync.apply({ action: 'updateTask', id: PAD_ID, fields: { text: text } }); }
    else {
      Sync.apply({ action: 'addTask', id: PAD_ID, text: text, stack: 'screen', source: PHONE ? 'phone' : 'ipad' });
      Sync.apply({ action: 'completeTask', id: PAD_ID, done: true });
    }
  },
  /* Phone: the button next to "Top 3". */
  initPhone: function () {
    $('padBtn').addEventListener('click', function () {
      var asleep = padAsleep(PadSleep.current(), Date.now());
      PadSleep.send(asleep ? 'wake' : 'sleep');
      PadSleep.draw();
      Buddy.cheer_(asleep ? 'iPad wakes in a few minutes.' : 'iPad sleeps in about a minute.');
      Buddy.update(new Date());
    }, false);
    Sync.onChange(PadSleep.draw);
    PadSleep.draw();
  },
  draw: function () {
    var t = padAsleep(PadSleep.current(), Date.now()) ? '\u2600\ufe0f Wake iPad' : '\ud83c\udf19 Sleep iPad';
    if ($('padBtn').textContent !== t) { $('padBtn').textContent = t; }
  }
};

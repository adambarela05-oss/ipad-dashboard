/* ==========================================================================
   PAD SLEEP — put the iPad to sleep, or wake it, from the phone.
   The newest command travels as one hidden, already-finished task (text
   "sleep <ms>" or "wake <ms>", stack "screen"), so the Google script needs
   no update and no list, count or Siri summary ever shows it.
   A sleep lasts until the next morning (the sleep times); a wake during the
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
/* The first time to get up after a moment. */
function padMorning(ms) {
  var d = new Date(ms), i, e;
  for (i = 0; i < 3; i++) { e = wakeTime(new Date(d.getFullYear(), d.getMonth(), d.getDate() + i)).getTime(); if (e > ms) { break; } }
  return e;
}
function padSent(cmd, nowMs) { return !!cmd && cmd.mode === 'sleep' && nowMs < padMorning(cmd.at); }
function padWakeUntil(cmd) { return cmd && cmd.mode === 'wake' ? cmd.at + PAD_WAKE_MS : 0; }
/* What the phone's button should say. nightSleeps: the iPad sleeps on its own at night. */
function padAsleep(cmd, nowMs) {
  if (padSent(cmd, nowMs)) { return true; }
  return isNight(new Date(nowMs)) && nowMs >= padWakeUntil(cmd);
}

var PAD_TIMES_ID = 'ipad-times', PAD_FIELDS = ['bed', 'up', 'bedWe', 'upWe'];
/* "times 23:00 07:00 23:00 10:00" -> { bed, up, bedWe, upWe } or null */
function padTimes(tasks) {
  for (var i = 0; i < (tasks || []).length; i++) {
    var m = tasks[i].id === PAD_TIMES_ID && /^times (\d\d:\d\d) (\d\d:\d\d) (\d\d:\d\d) (\d\d:\d\d)$/.exec(tasks[i].text || '');
    if (m) { return { bed: m[1], up: m[2], bedWe: m[3], upWe: m[4] }; }
  }
  return null;
}
/* '23:00' -> '11 PM' */
function sayTime(hm) { return weekShortTime_(clockAt_(new Date(), hm)); }
function sayTimes(t) { return ['Mon\u2013Fri: ' + sayTime(t.bed) + ' to ' + sayTime(t.up), 'Sat & Sun: ' + sayTime(t.bedWe) + ' to ' + sayTime(t.upWe)]; }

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
    var c = PadSleep.current();
    PadSleep.put_(PAD_ID, mode + ' ' + Math.max(Date.now(), c ? c.at + 1 : 0));
  },
  put_: function (id, text) {
    var tasks = Sync.state.tasks, i, there = false;
    for (i = 0; i < tasks.length; i++) { if (tasks[i].id === id) { there = true; } }
    if (there) { Sync.apply({ action: 'updateTask', id: id, fields: { text: text } }); return; }
    Sync.apply({ action: 'addTask', id: id, text: text, stack: 'screen', source: PHONE ? 'phone' : 'ipad' });
    Sync.apply({ action: 'completeTask', id: id, done: true });
  },
  /* The sleep times travel the same way. The last ones are kept on each device. */
  readTimes: function () {
    var t = padTimes(Sync.state && Sync.state.tasks);
    if (t) { store.set('padTimes', t); }
    nightTimes = t || store.get('padTimes', null);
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
    $('timesGo').addEventListener('click', function () {
      var t = nightTimes || CONFIG.SLEEP_TIMES, i;
      for (i = 0; i < PAD_FIELDS.length; i++) { $('t-' + PAD_FIELDS[i]).value = t[PAD_FIELDS[i]]; }
      Board.openSheet_('timesSheet');
    }, false);
    $('timesCancel').addEventListener('click', function () { Board.closeSheet_('timesSheet'); }, false);
    $('timesSave').addEventListener('click', function () {
      var v = ['times'], i;
      for (i = 0; i < PAD_FIELDS.length; i++) {
        if (!/^\d\d:\d\d/.test($('t-' + PAD_FIELDS[i]).value)) { $('t-' + PAD_FIELDS[i]).focus(); return; }
        v.push($('t-' + PAD_FIELDS[i]).value.substr(0, 5));
      }
      PadSleep.put_(PAD_TIMES_ID, v.join(' '));
      Board.closeSheet_('timesSheet');
    }, false);
    Sync.onChange(PadSleep.draw);
    PadSleep.draw();
  },
  draw: function () {
    var t = padAsleep(PadSleep.current(), Date.now()) ? '\u2600\ufe0f Wake iPad' : '\ud83c\udf19 Sleep iPad';
    if ($('padBtn').textContent !== t) { $('padBtn').textContent = t; }
    t = sayTimes(nightTimes || CONFIG.SLEEP_TIMES).join('\n');
    if ($('timesNow').textContent !== t) { $('timesNow').textContent = t; }
  }
};

/* ==========================================================================
   BUDDY — Ben (or the cactus) keeps you company on the board. He walks when
   a task with the word "walk" is due, cheers when you finish something,
   wears headphones for the focus timer and naps on breaks and at night.
   Tap him for the studio: timers and "Change buddy". Strict ES5.
   ========================================================================== */
var BUDDIES = ['ben', 'cactus'];
var WALK_LEAD_MS = 5 * 60000, WALK_HOLD_MS = 60 * 60000;

/* The walk that is due now: an unfinished task with a time and the word "walk". */
function walkDue(tasks, nowMs) {
  var i, t, s;
  for (i = 0; i < (tasks || []).length; i++) {
    t = tasks[i]; s = t.due ? new Date(t.due).getTime() : NaN;
    if (!t.done && /\bwalk\b/i.test(t.text || '') && nowMs >= s - WALK_LEAD_MS && nowMs < s + WALK_HOLD_MS) { return t; }
  }
  return null;
}
/* Timed tasks that happen outside. While one is due the board moves outdoors.
   Add words here (lower case) to send the buddy outside for other things. */
var OUTDOOR_WORDS = ['walk', 'hike', 'jog', 'bike ride', 'the park', 'dog park', 'yard', 'trash'];
function isOutdoor(text) {
  for (var i = 0; i < OUTDOOR_WORDS.length; i++) {
    if (new RegExp('\\b' + OUTDOOR_WORDS[i] + '\\b', 'i').test(text || '')) { return true; }
  }
  return false;
}
function outdoorDue(tasks, nowMs) {
  var i, t, s;
  for (i = 0; i < (tasks || []).length; i++) {
    t = tasks[i]; s = t.due ? new Date(t.due).getTime() : NaN;
    if (!t.done && isOutdoor(t.text) && nowMs >= s - WALK_LEAD_MS && nowMs < s + WALK_HOLD_MS) { return t; }
  }
  return null;
}
/* One mood at a time, most important first. */
function buddyMood(o) {
  if (o.walk) { return 'walk'; }
  if (o.happy) { return 'happy'; }
  if (o.timer) { return o.timer.kind === 'break' ? 'sleep' : 'focus'; }
  return o.night ? 'sleep' : 'calm';
}
function timerText(ms) { var s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + pad2(s % 60); }
/* Today's tasks: { done, left }. */
function todayCount(tasks, nowMs) {
  var k = dateKey(new Date(nowMs)), out = { done: 0, left: 0 }, i, t, d;
  for (i = 0; i < (tasks || []).length; i++) {
    t = tasks[i]; d = taskDay(t);
    if (t.stack || !d) { continue; }
    if (t.done) { if (d === k) { out.done++; } } else if (d <= k) { out.left++; }
  }
  return out;
}

var Buddy = {
  who: 'ben', timer: null, happyUntil: 0, note: '', sig: '', doneIds: null, open: false, live: null, imgs: {},

  init: function () {
    Buddy.who = store.get('buddy', 'ben') === 'cactus' ? 'cactus' : 'ben';
    Buddy.timer = store.get('buddyTimer', null);
    $('buddyTap').addEventListener('click', Buddy.openStudio, false);
    $('walkDone').addEventListener('click', function () {
      var w = walkDue(Sync.state.tasks, Date.now());
      if (w) { Sync.apply({ action: 'completeTask', id: w.id, done: true }); }
    }, false);
    $('stFocus').addEventListener('click', function () { Buddy.toggle('focus', 25); }, false);
    $('stBreak').addEventListener('click', function () { Buddy.toggle('break', 5); }, false);
    $('stSwap').addEventListener('click', function () {
      Buddy.who = BUDDIES[(BUDDIES.indexOf(Buddy.who) + 1) % BUDDIES.length];
      store.set('buddy', Buddy.who); Buddy.update(new Date());
    }, false);
    $('stClose').addEventListener('click', Buddy.closeStudio, false);
    Sync.onChange(function (s) { Buddy.noticeDone_(s.tasks); Buddy.update(new Date()); });
    Buddy.noticeDone_(Sync.state.tasks);
    Buddy.update(new Date());
    Buddy.pulse_();
  },

  noticeDone_: function (tasks) {
    var ids = {}, i, fresh = false;
    if (!Sync.lastOk) { return; }           // the first load is not news
    for (i = 0; i < tasks.length; i++) {
      if (tasks[i].done) { ids[tasks[i].id] = 1; if (Buddy.doneIds && !Buddy.doneIds[tasks[i].id]) { fresh = true; } }
    }
    if (fresh) { Buddy.cheer_('Nice. One less thing.'); }
    Buddy.doneIds = ids;
  },
  cheer_: function (text) {
    Buddy.note = text; Buddy.happyUntil = Date.now() + 9000;
    setTimeout(function () { Buddy.update(new Date()); }, 9100);
  },

  toggle: function (kind, min) {
    Buddy.timer = Buddy.timer && Buddy.timer.kind === kind ? null : { kind: kind, end: Date.now() + min * 60000 };
    Buddy.happyUntil = 0;
    store.set('buddyTimer', Buddy.timer);
    Buddy.update(new Date()); Buddy.pulse_();
  },
  start: function (kind, min, small) {
    Buddy.timer = { kind: kind, end: Date.now() + min * 60000, small: !!small };
    Buddy.happyUntil = 0; store.set('buddyTimer', Buddy.timer);
    Buddy.update(new Date()); Buddy.pulse_();
  },
  stop: function () { Buddy.timer = null; store.set('buddyTimer', null); Buddy.update(new Date()); Buddy.pulse_(); },
  /* Once a second, only while a timer runs. */
  pulse_: function () {
    clearTimeout(Buddy.live);
    if (!Buddy.timer) { return; }
    if (Date.now() >= Buddy.timer.end) {
      var k = Buddy.timer.kind, small = Buddy.timer.small;
      Buddy.timer = null; store.set('buddyTimer', null);
      Buddy.cheer_(small ? 'You started! Keep going?' : k === 'focus' ? 'Focus done. Take a break?' : 'Break\u2019s over. Ready?');
      Buddy.update(new Date());
      return;
    }
    Buddy.update(new Date());
    Buddy.live = setTimeout(Buddy.pulse_, 1000);
  },

  openStudio: function () { Buddy.open = true; $('studio').className = 'show'; Buddy.sig = ''; Buddy.update(new Date()); },
  closeStudio: function () { Buddy.open = false; $('studio').className = ''; if (!PHONE) { resetIdle(); } },
  /* Art mode waits while the studio is open or a timer is running. */
  busy: function () { return Buddy.open || !!Buddy.timer || !!walkDue(Sync.state.tasks, Date.now()); },

  line_: function (mood, now) {
    if (mood === 'walk') { return 'Walk time! Grab the leash.'; }
    if (mood === 'happy') { return Buddy.note; }
    if (Buddy.timer) { return (Buddy.timer.kind === 'break' ? 'Break: ' : 'Focus: ') + timerText(Buddy.timer.end - now.getTime()); }
    if (mood === 'sleep') { return 'Zzz\u2026'; }
    var out = outdoorDue(Sync.state.tasks, now.getTime());
    if (out) { return 'Outside time: ' + out.text; }
    var c = todayCount(Sync.state.tasks, now.getTime());
    if (!c.left) { return c.done ? 'All done today!' : 'Nothing due. Nice.'; }
    return (c.done ? c.done + ' done. ' : '') + c.left + ' to go today.';
  },

  update: function (now) {
    var ms = now.getTime(), walk = walkDue(Sync.state.tasks, ms), out = outdoorDue(Sync.state.tasks, ms);
    Scene.update(now, !!out);
    if (typeof One !== 'undefined') { One.update(now); }
    var mood = buddyMood({ walk: walk, happy: ms < Buddy.happyUntil, timer: Buddy.timer, night: isNight(now) });
    var line = Buddy.line_(mood, now), sig = [Buddy.who, mood, line, Buddy.open, Math.floor(ms / 60000)].join('|');
    if (sig === Buddy.sig) { return; }
    Buddy.sig = sig;
    $('buddy').className = 'm-' + mood + ' ' + Buddy.who;
    $('buddyPic').style.backgroundImage = mood === 'walk' ? '' : 'url(img/' + Buddy.who + '-' + mood + '.png)';
    $('buddyText').textContent = line;
    $('walkBand').className = 'band row center-y' + (walk ? ' show' : '');
    if (Buddy.open) { Buddy.drawStudio_(mood, line, now); }
  },

  img_: function (name, cb) {
    var im = Buddy.imgs[name];
    if (im && im.complete && im.width) { cb(im); return; }
    im = Buddy.imgs[name] = new Image();
    im.onload = function () { cb(im); };
    im.src = 'img/studio-' + name + '.png';
  },
  drawStudio_: function (mood, line, now) {
    var t = Buddy.timer, pic = { walk: 'happy', calm: 'cards' }[mood] || mood, name = Buddy.who + '-' + pic;
    $('stBig').textContent = t ? timerText(t.end - now.getTime()) : formatTime(now).t;
    $('stLine').textContent = t && t.kind === 'focus' && Sync.state.board.focus ? 'One thing: ' + Sync.state.board.focus : line;
    // on a tall phone only part of the room fits: keep the buddy in it
    $('stCanvas').style.objectPosition = (pic === 'happy' ? '65%' : pic === 'sleep' && Buddy.who === 'ben' ? '82%' : '29%') + ' 50%';
    $('stFocus').className = 'stBtn' + (t && t.kind === 'focus' ? ' on' : '');
    $('stBreak').className = 'stBtn' + (t && t.kind === 'break' ? ' on' : '');
    $('stFocus').textContent = t && t.kind === 'focus' ? 'Stop' : 'Focus 25';
    $('stBreak').textContent = t && t.kind === 'break' ? 'Stop' : 'Break 5';
    Buddy.img_(name, function (im) {
      var c = $('stCanvas').getContext('2d'), e = sunElevation(now, CONFIG.LAT, CONFIG.LON);
      c.clearRect(0, 0, 256, 192);
      c.drawImage(im, 0, 0);
      if (e < 0) {                       // lamp-lit evening: tint the room, not the window
        c.globalCompositeOperation = 'source-atop';
        c.globalAlpha = Math.min(0.5, 0.2 - e * 0.025); c.fillStyle = '#241A4A'; c.fillRect(0, 0, 256, 192); c.globalAlpha = 1;
      }
      c.globalCompositeOperation = 'destination-over';
      drawSky(c, 26, 32, 62, 68, now, Scene.timesFor(now), 0.42, 0.58);
      c.globalCompositeOperation = 'source-over';
    });
    $('studio').style.color = sunElevation(now, CONFIG.LAT, CONFIG.LON) < 0 ? '#F6F1FF' : '#22252A';
  }
};

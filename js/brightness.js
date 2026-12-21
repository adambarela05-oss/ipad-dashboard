/* ==========================================================================
   BRIGHTNESS + SLEEP — set on this iPad only (not synced).
   A web page can't switch the iPad's backlight off, so "dimming" is a black
   layer over the board, and "Sleep" makes that layer fully black. A tap on a
   sleeping screen wakes it. (To cut the backlight completely, press the
   iPad's top button; the board keeps its place.)
   ========================================================================== */
var PEEK_MS = 2 * 60 * 1000;    // a tap during scheduled night sleep shows the board this long
var PEEK_MIN_LEVEL = 40;

/* -> {opacity of the black layer 0..1, sleeping} */
function screenLevel(settings, night, manualSleep, peekUntil, nowMs) {
  var peeking = nowMs < peekUntil;
  if (manualSleep && !peeking) { return { opacity: 1, sleeping: true }; }
  var level = night ? settings.night : settings.day;
  if (level <= 0 && !peeking) { return { opacity: 1, sleeping: true }; }
  if (peeking && level < PEEK_MIN_LEVEL) { level = PEEK_MIN_LEVEL; }
  // 10% still shows a faint board; the layer never goes past 0.9 unless asleep
  return { opacity: Math.round((100 - level) * 0.9) / 100, sleeping: false };
}

/* Art Mode is dimmed on its own; a darker day or night setting still wins. */
function artOpacity(opacity, artOn, level) { return artOn ? Math.max(opacity, Math.round((100 - level) * 0.9) / 100) : opacity; }

function stepLevel(level, dir) { return Math.max(0, Math.min(100, level + dir * 10)); }

var Brightness = {
  settings: null, manualSleep: false, peekUntil: 0, sleeping: false,

  init: function () {
    Brightness.settings = store.get('brightness', { day: 100, night: 70 });
    Brightness.manualSleep = store.get('sleepNow', false);
    var ov = $('night');
    function tap(e) {
      if (!Brightness.sleeping) { return; }
      e.preventDefault(); e.stopPropagation();
      if (Brightness.manualSleep) { Brightness.setSleep(false); return; }
      Brightness.peekUntil = Date.now() + PEEK_MS;
      Brightness.apply();
    }
    ov.addEventListener('touchstart', tap, false);
    ov.addEventListener('click', tap, false);
    $('brightBtn').addEventListener('click', function () { Brightness.renderSheet_(); $('brightSheet').style.display = 'block'; }, false);
    $('brightClose').addEventListener('click', function () { $('brightSheet').style.display = 'none'; }, false);
    $('sleepNowBtn').addEventListener('click', function () { $('brightSheet').style.display = 'none'; Brightness.setSleep(true); }, false);
    Brightness.bindStep_('dayDown', 'day', -1); Brightness.bindStep_('dayUp', 'day', 1);
    Brightness.bindStep_('nightDown', 'night', -1); Brightness.bindStep_('nightUp', 'night', 1);
    Brightness.apply();
  },

  bindStep_: function (id, which, dir) {
    $(id).addEventListener('click', function () {
      Brightness.settings[which] = stepLevel(Brightness.settings[which], dir);
      store.set('brightness', Brightness.settings);
      Brightness.renderSheet_();
      Brightness.apply();
    }, false);
  },

  label_: function (v) { return v <= 0 ? 'Off' : v + '%'; },
  renderSheet_: function () {
    $('dayLevel').textContent = Brightness.label_(Brightness.settings.day);
    $('nightLevel').textContent = Brightness.label_(Brightness.settings.night);
  },

  setSleep: function (on) {
    Brightness.manualSleep = on;
    Brightness.peekUntil = 0;
    store.set('sleepNow', on);
    Brightness.apply();
  },

  /* Called on every clock tick and after any change. */
  apply: function () {
    var now = Date.now();
    var s = screenLevel(Brightness.settings, isNight(new Date(now)), Brightness.manualSleep, Brightness.peekUntil, now);
    var ov = $('night');
    ov.style.opacity = artOpacity(s.opacity, art.active, CONFIG.ART_LEVEL);
    ov.className = s.sleeping ? 'sleep' : '';
    if (s.sleeping && !Brightness.sleeping && art.active) { exitArt(); }
    Brightness.sleeping = s.sleeping;
  }
};

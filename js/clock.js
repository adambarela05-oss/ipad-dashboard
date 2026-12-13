/* ==========================================================================
   CLOCK + NIGHT DIM + PIXEL SHIFT — one 15-second tick drives everything.
   ========================================================================== */
var clock = { timer: null, count: 0, lastDayKey: '' };

function tick() {
  var now = new Date();
  var ft = formatTime(now);
  $('time').textContent = ft.t;
  $('ampm').textContent = ft.ap;
  $('date').textContent = formatDate(now);

  var k = dateKey(now);
  if (k !== clock.lastDayKey) { clock.lastDayKey = k; calShowToday(); }

  $('night').style.opacity = isNight(now) ? CONFIG.NIGHT_DIM_OPACITY : 0;

  clock.count++;
  if (clock.count % CONFIG.PIXEL_SHIFT_EVERY_TICKS === 0) {
    var v = 'translate(' + randInt(-3, 3) + 'px,' + randInt(-3, 3) + 'px)';
    $('app').style.webkitTransform = v; $('app').style.transform = v;
  }

  Sky.update(now);
  Sync.renderStatus();
  if (clock.count % 4 === 0) { renderAgenda(); }   // drop finished events once a minute
  Board.onTick(now);
  if (art.active) { updateArtClock(now); }
}

function startTick() {
  stopTick();
  tick();
  // align ticks to :00 :15 :30 :45 so minute changes show promptly
  clock.timer = setTimeout(function loop() {
    tick();
    clock.timer = setTimeout(loop, CONFIG.CLOCK_TICK_MS - (Date.now() % CONFIG.CLOCK_TICK_MS));
  }, CONFIG.CLOCK_TICK_MS - (Date.now() % CONFIG.CLOCK_TICK_MS));
}
function stopTick() { if (clock.timer) { clearTimeout(clock.timer); clock.timer = null; } }

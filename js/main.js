/* ==========================================================================
   MAIN — idle detection, screen on/off, first-time setup, boot.
   ========================================================================== */

var idle = { timer: null, last: Date.now(), ignoreClicksUntil: 0 };

function resetIdle() {
  idle.last = Date.now();
  if (art.active) { return; }
  clearTimeout(idle.timer);
  idle.timer = setTimeout(function () { if (!Brightness.sleeping) { enterArt(); } }, CONFIG.IDLE_TO_ART_MS);
}

/* Which sync pace fits right now. */
function currentMode() {
  if (isNight(new Date())) { return 'night'; }
  if (art.active) { return 'art'; }
  if (Date.now() - idle.last > CONFIG.IDLE_TO_ART_MS) { return 'idle'; }
  return 'active';
}

function initIdle() {
  var evs = ['touchstart', 'mousedown', 'keydown', 'input'];
  for (var i = 0; i < evs.length; i++) { document.addEventListener(evs[i], resetIdle, true); }
  document.addEventListener('scroll', resetIdle, true);
  // Wake from Art Mode with a tap; preventDefault stops the tap pressing a button underneath.
  var ov = $('art');
  ov.addEventListener('touchstart', function (e) { e.preventDefault(); exitArt(); }, false);
  ov.addEventListener('click', function (e) { e.preventDefault(); exitArt(); }, false);
  document.addEventListener('click', function (e) {
    if (Date.now() < idle.ignoreClicksUntil) { e.stopPropagation(); e.preventDefault(); }
  }, true);
  $('artBtn').addEventListener('click', function () { setTimeout(enterArt, 50); }, false);
  resetIdle();
}

function initVisibility() {
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { stopTick(); return; }
    startTick();
    if (Date.now() - weather.lastOk > CONFIG.WEATHER_REFRESH_MS) { loadWeather(); }
    loadEvents();
    Sync.syncNow();
    resetIdle();
  }, false);
}

/* First-time connection: from a setup link (#setup&u=...&k=...) or typed in. */
function initSetup() {
  var fromLink = parseSetupHash(window.location.hash);
  if (fromLink && (fromLink.url !== Api.url || fromLink.key !== Api.key)) {
    Api.configure(fromLink.url, fromLink.key);
  }
  if (Api.isConfigured()) { return; }
  var ov = $('setup');
  ov.style.display = 'block';
  $('setupBtn').addEventListener('click', function () {
    var url = $('setupUrl').value, key = $('setupKey').value;
    $('setupMsg').textContent = 'Connecting…';
    Api.configure(url, key);
    Api.request('ping', {}, function (err) {
      if (err) {
        $('setupMsg').textContent = 'That didn’t connect. Check the link and key, then try again.';
        return;
      }
      ov.style.display = 'none';
      Sync.syncNow();
      loadEvents();
    });
  }, false);
}

(function boot() {
  art.layers = [$('artA'), $('artB')];
  Sync.init();
  Sync.modeFn = currentMode;
  initSetup();
  Board.init();
  initCalendar();
  renderWeather();
  Brightness.init();
  startTick();
  loadWeather();
  initIdle();
  initVisibility();

  Sync.syncNow();
  setTimeout(function () {
    if (Date.now() - artPool.ts > CONFIG.ART_POOL_REFRESH_MS) { refreshArtPool(); }
  }, 20000);
})();

/* Self-update: when a new version is published, reload (unless someone is typing). */
var appVersion = { seen: null };
function checkVersion() {
  getJSON('version.json?t=' + Date.now(), function (err, j) {
    if (!err && j && j.v) {
      if (appVersion.seen === null) { appVersion.seen = j.v; }
      else if (j.v !== appVersion.seen) {
        var a = document.activeElement;
        if (!a || (a.tagName !== 'INPUT' && a.tagName !== 'TEXTAREA')) { window.location.reload(); return; }
      }
    }
    setTimeout(checkVersion, 30 * 60 * 1000);
  });
}
setTimeout(checkVersion, 10000);

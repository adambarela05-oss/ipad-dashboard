/* ==========================================================================
   MAIN — idle detection, screen on/off, first-time setup, boot.
   ========================================================================== */

var idle = { timer: null, last: Date.now(), ignoreClicksUntil: 0 };

/* Phone view: same page, reduced layout. No weather, Art Mode, night dimming or idle timer. */
var PHONE = detectMode(Math.min(window.screen.width || window.innerWidth, window.screen.height || window.innerHeight,
                                window.innerWidth)) === 'phone';
if (PHONE) { document.documentElement.className += ' phone'; }

function resetIdle() {
  idle.last = Date.now();
  if (art.active) { return; }
  clearTimeout(idle.timer);
  idle.timer = setTimeout(function () { if (Buddy.busy()) { resetIdle(); } else if (!Brightness.sleeping) { enterArt(); } }, CONFIG.IDLE_TO_ART_MS);
}

/* Which sync pace fits right now. */
function currentMode() {
  if (PHONE) { return 'phone'; }
  if (Brightness.sleeping) { return isNight(new Date()) ? 'nightsleep' : 'sleep'; }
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
  $('artBtn').addEventListener('click', function () { setTimeout(function () { enterArt(true); }, 50); }, false);
  resetIdle();
}

function initVisibility() {
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { stopTick(); return; }
    startTick();
    if (Date.now() - weather.lastOk > CONFIG.WEATHER_REFRESH_MS) { loadWeather(); }
    loadEvents();
    Sync.syncNow();
    if (!PHONE) { resetIdle(); }
  }, false);
}

/* First-time connection: from a setup link (#setup&u=...&k=...) or typed in. */
function initSetup() {
  var fromLink = parseSetupHash(window.location.hash);
  if (fromLink && (fromLink.url !== Api.url || fromLink.key !== Api.key) &&
      (!Api.isConfigured() || window.confirm('This link connects to a different board. Switch to it?'))) {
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

/* iOS 12 home-screen apps: closing the keyboard can leave the whole page
   pushed up, with a light bar at the bottom. The board never scrolls as a
   page (only #app scrolls), so put it back whenever it moved. */
function resetPageScroll() {
  var a = document.activeElement;
  if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA')) { return; }   // keyboard still open
  if (window.pageYOffset || document.documentElement.scrollTop || document.body.scrollTop) { window.scrollTo(0, 0); }
}
/* Some iOS 12 home-screen apps come back from sleep or Control Center with the
   page one status bar shorter than the screen (a light bar at the bottom).
   Re-setting the viewport tag makes Safari measure the screen again. */
var tallest = {};   // tallest page height seen, per orientation
function nudgeViewport() {
  var m = document.querySelector('meta[name=viewport]');
  if (!m || typeof window.orientation !== 'number') { return; }   // not a phone or tablet
  var o = Math.abs(window.orientation) === 90 ? 'land' : 'port', h = window.innerHeight;
  if (!tallest[o] || h > tallest[o]) { tallest[o] = h; return; }
  if (h >= tallest[o]) { return; }
  var c = m.getAttribute('content');
  m.setAttribute('content', c + ', height=' + tallest[o]);
  setTimeout(function () { m.setAttribute('content', c); window.scrollTo(0, 0); }, 60);
}
function initPageScrollFix() {
  function later() { setTimeout(resetPageScroll, 250); setTimeout(nudgeViewport, 400); }
  document.addEventListener('focusout', later, true);
  window.addEventListener('resize', later, false);
  window.addEventListener('orientationchange', later, false);
  document.addEventListener('visibilitychange', later, false);
  window.addEventListener('pageshow', later, false);
  window.addEventListener('scroll', later, false);
  resetPageScroll();
  nudgeViewport();   // remember this height
}

(function boot() {
  art.layers = [$('artA'), $('artB')];
  Sync.init();
  Sync.modeFn = currentMode;
  PadSleep.readTimes(); Sync.onChange(PadSleep.readTimes);   // first in line: everything else asks isNight()
  initSetup();
  Board.init();
  MonthView.init();
  $('syncStatus').addEventListener('click', function () {
    if (!Sync.offline) { return; }
    $('syncStatus').textContent = 'Trying again\u2026';
    Sync.syncNow();
  }, false);
  if (!PHONE) { initPageScrollFix(); }
  initCalendar();
  if (!PHONE) { renderWeather(); Brightness.init(); }
  Scene.init(); Buddy.init(); Talk.init();
  if (PHONE) { Phone.init(); PadSleep.initPhone(); }
  startTick();
  loadWeather();
  if (!PHONE) { initIdle(); }
  initVisibility();

  Sync.syncNow();
  if (!PHONE) setTimeout(function () {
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

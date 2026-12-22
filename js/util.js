/* Small shared helpers (strict ES5 for Safari 12). */

var DAYS   = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
              'September', 'October', 'November', 'December'];
var BLANK_GIF = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

function $(id) { return document.getElementById(id); }
function pad2(n) { return n < 10 ? '0' + n : '' + n; }
function randInt(min, max) { return min + Math.floor(Math.random() * (max - min + 1)); }
function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
function shuffle(a) {
  for (var i = a.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}
function dateKey(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
function nowIso() { return new Date().toISOString(); }

/* localStorage wrapper (Safari Private Browsing throws on setItem) */
var store = {
  get: function (k, dflt) {
    try { var v = window.localStorage.getItem('dash.' + k); return v === null ? dflt : JSON.parse(v); }
    catch (e) { return dflt; }
  },
  set: function (k, v) {
    try { window.localStorage.setItem('dash.' + k, JSON.stringify(v)); } catch (e) { /* full/private */ }
  }
};

/* XMLHttpRequest with timeout; cb(err, parsedJson) is called exactly once.
   Writes use a text/plain body so the browser sends no CORS "preflight".
   (Browsers don't let scripts set User-Agent; Safari's own is used.) */
function xhr(method, url, body, cb) {
  var done = false, x = new XMLHttpRequest();
  function finish(err, data) { if (done) { return; } done = true; cb(err, data); }
  try {
    x.open(method, url, true);
    x.timeout = 25000;
    if (body !== null && body !== undefined) { x.setRequestHeader('Content-Type', 'text/plain;charset=utf-8'); }
    x.onreadystatechange = function () {
      if (x.readyState !== 4) { return; }
      if (x.status >= 200 && x.status < 300) {
        var data;
        try { data = JSON.parse(x.responseText); } catch (e) { finish(e); return; }
        finish(null, data);
      } else {
        finish(new Error('HTTP ' + x.status));
      }
    };
    x.ontimeout = function () { finish(new Error('timeout')); };
    x.onerror = function () { finish(new Error('network')); };
    x.send(body === undefined ? null : body);
  } catch (e) { finish(e); }
}
function getJSON(url, cb) { xhr('GET', url, null, cb); }

function formatTime(d) {
  var h = d.getHours(), m = d.getMinutes();
  if (CONFIG.USE_24_HOUR) { return { t: pad2(h) + ':' + pad2(m), ap: '' }; }
  var ap = h >= 12 ? 'PM' : 'AM';
  h = h % 12; if (h === 0) { h = 12; }
  return { t: h + ':' + pad2(m), ap: ap };
}
function formatTimeShort(d) { var f = formatTime(d); return f.t + (f.ap ? ' ' + f.ap : ''); }
function formatDate(d) { return DAYS[d.getDay()] + ', ' + MONTHS[d.getMonth()] + ' ' + d.getDate(); }
function formatShortDate(d) { return DAYS[d.getDay()] + ', ' + MONTHS[d.getMonth()].substr(0, 3) + ' ' + d.getDate(); }

var nightTimes = null;   // set by padsleep.js once someone changed the times
function clockAt_(day, hm, plus) { var p = hm.split(':'); return new Date(day.getFullYear(), day.getMonth(), day.getDate() + (plus || 0), +p[0], +p[1]); }
function isWeekend_(d) { return d.getDay() === 0 || d.getDay() === 6; }
/* When the iPad gets up on the morning of a day. */
function wakeTime(day) { return clockAt_(day, (nightTimes || CONFIG.SLEEP_TIMES)[isWeekend_(day) ? 'upWe' : 'up']); }
/* The night that starts on a day; a bedtime before noon means after midnight. */
function bedTime(day) {
  var hm = (nightTimes || CONFIG.SLEEP_TIMES)[isWeekend_(day) ? 'bedWe' : 'bed'];
  return clockAt_(day, hm, +hm.split(':')[0] < 12 ? 1 : 0);
}
function isNight(d) {
  for (var i = -1; i <= 0; i++) {
    var eve = new Date(d.getFullYear(), d.getMonth(), d.getDate() + i), next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1);
    if (d >= bedTime(eve) && d < wakeTime(next)) { return true; }
  }
  return false;
}

/* Phone-sized screens (narrow side ≤ 600 px) get the reduced phone view. */
function detectMode(widthPx) { return widthPx <= 600 ? 'phone' : 'active'; }

/* "Good morning, Adam" (name from CONFIG.NAME; no name = no comma). */
function greeting(d, name) {
  var h = d.getHours();
  var g = (h < 5 || h >= 22) ? 'Good night' : (h < 12 ? 'Good morning' : (h < 17 ? 'Good afternoon' : 'Good evening'));
  return name ? g + ', ' + name : g;
}

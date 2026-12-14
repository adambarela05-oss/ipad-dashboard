/* Sky theme: the board's background follows the real sun.
   Bright paper-and-sky by day, warm gold near sunrise/sunset, dusk blue,
   then deep night. Pure ES5, no network: the sun position is computed
   locally (NOAA approximation, accurate to well under a degree). */

var SKY_RAD = Math.PI / 180;

/* Sun elevation in degrees above the horizon for a Date at lat/lon. */
function sunElevation(date, lat, lon) {
  var start = Date.UTC(date.getUTCFullYear(), 0, 1);
  var dayOfYear = Math.floor((date.getTime() - start) / 86400000) + 1;
  var hour = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;
  var g = 2 * Math.PI / 365 * (dayOfYear - 1 + (hour - 12) / 24);
  var eqTime = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) -
    0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  var decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) -
    0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) -
    0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  var trueSolarMin = hour * 60 + eqTime + 4 * lon;
  var ha = (trueSolarMin / 4 - 180) * SKY_RAD;
  var la = lat * SKY_RAD;
  var cosZ = Math.sin(la) * Math.sin(decl) + Math.cos(la) * Math.cos(decl) * Math.cos(ha);
  if (cosZ > 1) { cosZ = 1; } if (cosZ < -1) { cosZ = -1; }
  return 90 - Math.acos(cosZ) / SKY_RAD;
}

/* Palette stops by sun elevation. Light stops use dark ink, dark stops use
   light ink. We blend only within one side, so text never passes through
   a low-contrast grey-on-grey middle; the flip happens at the horizon. */
var SKY_LIGHT = [
  { e: 0,  top: '#F3C89E', bottom: '#F6DCC2' },  // golden hour
  { e: 7,  top: '#F5E3CB', bottom: '#F7EDDF' },  // warm morning / late afternoon
  { e: 18, top: '#E3ECF1', bottom: '#F5F2EA' }   // full day: pale sky over paper
];
var SKY_DARK = [
  { e: -18, top: '#1A1433', bottom: '#241A3D' }, // night: midnight purple
  { e: -10, top: '#1B1838', bottom: '#272043' }, // late twilight
  { e: -4,  top: '#1D2547', bottom: '#33304F' }, // blue hour
  { e: 0,   top: '#2B3460', bottom: '#5E4258' }  // just after sunset: dusk with a rose horizon
];
var SKY_INK = {
  light: { ink: '#22252A', ink2: '#5F5A52', ink3: '#8A8378', line: 'rgba(40,32,20,0.14)', chip: 'rgba(70,55,35,0.16)',
    ring: '#8F887C', done: '#2F7D66', checkInk: '#FFFFFF', accent: '#B85E1E',
    urgent: '#B5483C', important: '#B8661F', health: '#2F7D66', routine: '#8C7114', normal: '#2F6D99' },
  dark: { ink: '#F3F0E9', ink2: '#BCC1C8', ink3: '#959BA3', line: 'rgba(255,255,255,0.16)', chip: 'rgba(255,255,255,0.12)',
    ring: '#7D848D', done: '#7FB8A4', checkInk: '#121417', accent: '#E39B5B',
    urgent: '#D9776B', important: '#E39B5B', health: '#7FB8A4', routine: '#D9C26A', normal: '#6FA3C7' }
};

/* WCAG contrast ratio between two #RRGGBB colors (1..21). */
function contrastRatio(a, b) {
  function lum(h) {
    var c = skyHex(h), i, v, out = [];
    for (i = 0; i < 3; i++) { v = c[i] / 255; out.push(v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)); }
    return 0.2126 * out[0] + 0.7152 * out[1] + 0.0722 * out[2];
  }
  var x = lum(a), y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

function skyHex(h) {
  return [parseInt(h.substr(1, 2), 16), parseInt(h.substr(3, 2), 16), parseInt(h.substr(5, 2), 16)];
}
function skyMix(a, b, t) {
  var x = skyHex(a), y = skyHex(b), out = '#', i, v;
  for (i = 0; i < 3; i++) {
    v = Math.round(x[i] + (y[i] - x[i]) * t).toString(16);
    out += v.length < 2 ? '0' + v : v;
  }
  return out;
}
function skyBlend(stops, e) {
  var i, a, b, t;
  if (e <= stops[0].e) { return { top: stops[0].top, bottom: stops[0].bottom }; }
  for (i = 1; i < stops.length; i++) {
    if (e <= stops[i].e) {
      a = stops[i - 1]; b = stops[i]; t = (e - a.e) / (b.e - a.e);
      return { top: skyMix(a.top, b.top, t), bottom: skyMix(a.bottom, b.bottom, t) };
    }
  }
  a = stops[stops.length - 1];
  return { top: a.top, bottom: a.bottom };
}

/* Theme for a sun elevation: {mode:'light'|'dark', top, bottom, ...ink colors}. */
function skyTheme(elev) {
  var mode = elev >= 0 ? 'light' : 'dark';
  var bg = skyBlend(mode === 'light' ? SKY_LIGHT : SKY_DARK, elev);
  var ink = SKY_INK[mode], th = { mode: mode, top: bg.top, bottom: bg.bottom }, k;
  for (k in ink) { if (ink.hasOwnProperty(k)) { th[k] = ink[k]; } }
  return th;
}

/* Write the theme into CSS variables on <html>. Safari 12 supports these. */
function applySky(theme) {
  var s = document.documentElement.style, k;
  for (k in theme) {
    if (theme.hasOwnProperty(k) && k !== 'mode') { s.setProperty('--' + k, theme[k]); }
  }
  document.documentElement.className = 'sky-' + theme.mode + (typeof PHONE !== 'undefined' && PHONE ? ' phone' : '');
}

/* Page driver: call Sky.update(now) on every clock tick. Within the day or
   the night the colors drift a tiny bit per tick; at sunrise/sunset (the ink
   flips) the sky layers cross-fade and the board fades out and back in. */
var Sky = {
  mode: null, front: 'skyA',
  gradient_: function (el, th) {
    el.style.background = th.bottom;
    el.style.backgroundImage = '-webkit-linear-gradient(top, ' + th.top + ', ' + th.bottom + ')';
    el.style.backgroundImage = 'linear-gradient(to bottom, ' + th.top + ', ' + th.bottom + ')';
  },
  update: function (now) {
    var th = skyTheme(sunElevation(now, CONFIG.LAT, CONFIG.LON));
    var front = document.getElementById(Sky.front);
    if (Sky.mode === null || th.mode === Sky.mode) {
      Sky.mode = th.mode;
      Sky.gradient_(front, th);
      applySky(th);
      return;
    }
    Sky.mode = th.mode;
    var backId = Sky.front === 'skyA' ? 'skyB' : 'skyA', back = document.getElementById(backId);
    var fade = [document.getElementById('app'), document.getElementById('foot')], i;
    Sky.gradient_(back, th);
    back.style.opacity = 1; front.style.opacity = 0; Sky.front = backId;
    for (i = 0; i < fade.length; i++) { if (fade[i]) { fade[i].style.opacity = 0; } }
    setTimeout(function () {
      applySky(th);
      for (i = 0; i < fade.length; i++) { if (fade[i]) { fade[i].style.opacity = 1; } }
    }, 1500);
  }
};

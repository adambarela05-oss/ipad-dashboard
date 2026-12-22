/* ==========================================================================
   SCENE — the pixel world behind the board: a room with a window most of
   the time, the desert itself when it is time to go out. The sun rises on the left,
   crosses the sky and sets on the right at the real times for CONFIG.LAT/LON;
   the moon does the same at night. One small canvas, redrawn once a minute.
   Strict ES5.
   ========================================================================== */
var SCENE_LIGHT = [
  { e: 0,  top: '#EDB09B', bottom: '#FCDCA2', far: '#A8748A', near: '#83566F', ground: '#C08161', edge: '#A96C50' },
  { e: 6,  top: '#F1C9AE', bottom: '#FCE6BF', far: '#B08A98', near: '#8E6C7C', ground: '#CF9670', edge: '#B97F5B' },
  { e: 15, top: '#A6D5EE', bottom: '#FBEBD2', far: '#94AEC2', near: '#7391A0', ground: '#DDAE80', edge: '#C6946A' },
  { e: 40, top: '#8DCBF0', bottom: '#E4F3F6', far: '#93B5CA', near: '#7097A5', ground: '#E3BA8B', edge: '#CDA075' }
];
var SCENE_DARK = [
  { e: -18, top: '#14122F', bottom: '#33275A', far: '#2A2350', near: '#1F1A3E', ground: '#2C2346', edge: '#231B3A' },
  { e: -6,  top: '#221F50', bottom: '#74456F', far: '#40305F', near: '#2D2349', ground: '#443054', edge: '#372645' },
  { e: 0,   top: '#3C3269', bottom: '#C2696B', far: '#5B3F6C', near: '#432F59', ground: '#6A4659', edge: '#563849' }
];
var SCENE_KEYS = ['top', 'bottom', 'far', 'near', 'ground', 'edge'];

/* Colors for a sun elevation; light and dark never blend into each other. */
function scenePalette(e) {
  var s = e >= 0 ? SCENE_LIGHT : SCENE_DARK, out = {}, i, k, a, b, t;
  if (e <= s[0].e) { a = b = s[0]; t = 0; }
  else if (e >= s[s.length - 1].e) { a = b = s[s.length - 1]; t = 0; }
  else { for (i = 1; i < s.length; i++) { if (e <= s[i].e) { a = s[i - 1]; b = s[i]; t = (e - a.e) / (b.e - a.e); break; } } }
  for (k = 0; k < SCENE_KEYS.length; k++) { out[SCENE_KEYS[k]] = skyMix(a[SCENE_KEYS[k]], b[SCENE_KEYS[k]], t); }
  return out;
}

/* Sunrise and sunset (ms) around a local day: first and last minute the sun is up. */
function sunTimes(now, lat, lon) {
  var day = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime(), i, up, rise = null, set = null;
  for (i = 0; i < 1440; i++) {
    up = sunElevation(new Date(day + i * 60000), lat, lon) >= 0;
    if (up && rise === null) { rise = day + i * 60000; }
    if (up) { set = day + i * 60000; }
  }
  return { rise: rise === null ? day + 21600000 : rise, set: set === null ? day + 64800000 : set };
}

/* Where the sun or moon is: { body: 'sun'|'moon', p: 0..1 across the sky, h: 0..1 height }. */
function skySpot(nowMs, times) {
  var p, night = 86400000 - (times.set - times.rise);
  if (nowMs >= times.rise && nowMs <= times.set) {
    p = (nowMs - times.rise) / (times.set - times.rise);
    return { body: 'sun', p: p, h: Math.sin(Math.PI * p) };
  }
  p = (nowMs > times.set ? nowMs - times.set : nowMs - times.rise + night) / night;
  return { body: 'moon', p: p, h: Math.sin(Math.PI * p) };
}

function sceneDisc_(c, x, y, r, color) {
  c.fillStyle = color;
  for (var j = -r; j <= r; j++) {
    var w = Math.round(Math.sqrt(r * r - j * j));
    c.fillRect(Math.round(x) - w, Math.round(y) + j, w * 2, 1);
  }
}

/* Sky, stars, sun/moon and hills into any box: the board and the studio window share it. */
function drawSky(c, x, y, w, h, now, times, k, climb) {
  var e = sunElevation(now, CONFIG.LAT, CONFIG.LON), pal = scenePalette(e), spot = skySpot(now.getTime(), times);
  var i, rows = 24, sx, sy, r = Math.round(18 * k);
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  for (i = 0; i < rows; i++) {
    c.fillStyle = skyMix(pal.top, pal.bottom, i / (rows - 1));
    c.fillRect(x, y + Math.floor(i * h / rows), w, Math.ceil(h / rows) + 1);
  }
  if (e < -4) {
    c.globalAlpha = Math.min(1, (-4 - e) / 8);
    for (i = 0; i < 70 * Math.min(1, k); i++) {
      c.fillStyle = i % 5 ? '#BDB6E0' : '#FFF6D6';
      c.fillRect(x + ((i * 197 + 60) % 512) / 512 * w, y + (i * 83 % 260) / 384 * h, i % 7 ? 1 : 2, i % 7 ? 1 : 2);
    }
    c.globalAlpha = 1;
  }
  sx = x + (0.06 + 0.88 * spot.p) * w; sy = y + (0.80 - (climb || 0.71) * (1 - Math.pow(1 - spot.h, 5))) * h;   // climbs fast, then drifts along the top
  if (spot.body === 'sun') {
    c.globalAlpha = 0.16; sceneDisc_(c, sx, sy, Math.round(r * 2.1), '#FFF3C0');
    c.globalAlpha = 0.28; sceneDisc_(c, sx, sy, Math.round(r * 1.5), '#FFE9A0'); c.globalAlpha = 1;
    sceneDisc_(c, sx, sy, r, e < 8 ? '#FFB65C' : '#FFDC70');
    sceneDisc_(c, sx - r * 0.15, sy - r * 0.15, Math.round(r * 0.7), e < 8 ? '#FFC979' : '#FFE68F');
  } else {
    c.globalAlpha = 0.12; sceneDisc_(c, sx, sy, Math.round(r * 1.6), '#E8E4FF'); c.globalAlpha = 1;
    sceneDisc_(c, sx, sy, Math.round(r * 0.8), '#F1ECD9');
    sceneDisc_(c, sx - r * 0.25, sy - r * 0.2, Math.max(1, Math.round(r * 0.17)), '#D6CFBE');
    sceneDisc_(c, sx + r * 0.2, sy + r * 0.25, Math.max(1, Math.round(r * 0.12)), '#D6CFBE');
  }
  for (i = 0; i < w; i++) {
    var q = i / w * 512, a = 26 * Math.sin(q / 61) + 15 * Math.sin(q / 23 + 1) + 5 * Math.sin(q / 7), b = 12 * Math.sin(q / 47 + 2) + 6 * Math.sin(q / 17);
    c.fillStyle = pal.far;  c.fillRect(x + i, y + Math.round(h * 0.755 - a * h / 384), 1, h);
    c.fillStyle = pal.near; c.fillRect(x + i, y + Math.round(h * 0.80 - b * h / 384), 1, h);
  }
  c.restore();
  return { e: e, pal: pal, spot: spot };
}

var Scene = {
  ctx: null, minute: null, outside: null, fade: null, dayKey: null, times: null,
  init: function () {
    if (PHONE) { $('scene').width = 196; $('scene').height = 80; }   // a strip at the top of the phone page
    Scene.ctx = $('scene').getContext('2d');
  },
  timesFor: function (now) {
    var k = dateKey(now);
    if (k !== Scene.dayKey) { Scene.dayKey = k; Scene.times = sunTimes(now, CONFIG.LAT, CONFIG.LON); }
    return Scene.times;
  },
  saguaro_: function (c, x, y, s, color) {
    c.fillStyle = color;
    c.fillRect(x, y - 30 * s, 6 * s, 30 * s); c.fillRect(x + s, y - 31 * s, 4 * s, s);
    c.fillRect(x - 7 * s, y - 15 * s, 7 * s, 4 * s); c.fillRect(x - 8 * s, y - 24 * s, 4 * s, 12 * s);
    c.fillRect(x + 6 * s, y - 11 * s, 7 * s, 4 * s); c.fillRect(x + 10 * s, y - 21 * s, 4 * s, 13 * s);
  },
  /* Going in or out fades to the other place; everything else redraws once a minute. */
  update: function (now, outside) {
    if (!Scene.ctx) { return; }
    var m = Math.floor(now.getTime() / 60000), el = $('scene');
    if (Scene.outside !== null && outside !== Scene.outside) {
      Scene.outside = outside; Scene.minute = m;
      clearTimeout(Scene.fade);
      el.style.opacity = 0;
      $('skywx').style.opacity = 0;
      Scene.fade = setTimeout(function () { Scene.draw_(new Date()); SkyWx.update(new Date()); el.style.opacity = 1; $('skywx').style.opacity = 1; }, 700);
      return;
    }
    if (m === Scene.minute) { return; }
    Scene.outside = outside; Scene.minute = m;
    Scene.draw_(now);
  },
  /* Phone: the same places, drawn as a small strip. */
  strip_: function (now) {
    var c = Scene.ctx, i, y, w, e = sunElevation(now, CONFIG.LAT, CONFIG.LON), times = Scene.timesFor(now);
    var t = e >= 12 ? 0 : (e >= 0 ? 0.18 * (12 - e) / 12 : Math.min(1, 0.85 - e / 60));
    function shade(day, night) { return skyMix(day, night, t); }
    if (Scene.outside) {
      var s = drawSky(c, 0, 0, 196, 80, now, times, 0.55, 0.6);
      c.fillStyle = s.pal.ground; c.fillRect(0, 66, 196, 14); c.fillStyle = s.pal.edge; c.fillRect(0, 66, 196, 1);
      Scene.saguaro_(c, 176, 68, 1, e >= 0 ? '#4C8F63' : '#2B4650');
      return;
    }
    for (i = 0; i < 20; i++) { c.fillStyle = shade(skyMix('#FAE6D6', '#EBCFD8', i / 19), skyMix('#2C2450', '#3A2F60', i / 19)); c.fillRect(0, i * 4, 196, 4); }
    c.fillStyle = shade('#FFFDF8', '#7C70A8'); c.fillRect(126, 6, 60, 40); c.fillRect(123, 45, 66, 3);
    drawSky(c, 129, 9, 54, 34, now, times, 0.42, 0.55);
    c.fillStyle = shade('#FFFDF8', '#7C70A8'); c.fillRect(155, 9, 2, 34);
    c.fillStyle = shade('#FBEDE4', '#54487F'); c.fillRect(0, 61, 196, 3);
    c.fillStyle = shade('#D59E77', '#4A3456'); c.fillRect(0, 64, 196, 16);
    c.fillStyle = shade('#C48B66', '#3D2A4A'); c.fillRect(0, 71, 196, 1);
    for (y = -5; y <= 5; y++) { w = Math.round(38 * Math.sqrt(1 - y * y / 30)); c.fillStyle = shade('#8C95D0', '#655CA2'); c.fillRect(30 - w, 73 + y, w * 2, 1); }
    Holiday.paint(c, now, shade, { x: 129, y: 9, w: 54, h: 34 });
  },
  draw_: function (now) { Holiday.clear(); if (PHONE) { Scene.strip_(now); return; } if (Scene.outside) { Scene.desert_(now); } else { Scene.room_(now); } },

  desert_: function (now) {
    var c = Scene.ctx, i, s = drawSky(c, 0, 0, 512, 384, now, Scene.timesFor(now), 1), g = 330;
    c.fillStyle = s.pal.ground; c.fillRect(0, g, 512, 54);
    c.fillStyle = s.pal.edge; c.fillRect(0, g, 512, 2);
    for (i = 0; i < 46; i++) { c.fillRect(i * 131 % 512, g + 7 + (i * 37 % 45), 3 + i % 4, 1); }
    var green = skyMix('#4C8F63', s.e >= 0 ? '#4C8F63' : '#1B2A40', s.e >= 0 ? 0 : 0.75);
    Scene.saguaro_(c, 478, g + 3, 1, green); Scene.saguaro_(c, 446, g + 1, 1, skyMix(green, s.pal.near, 0.45));
  },

  /* Ben's room. Only the window shows the sky: its sun and moon keep the real time. */
  WIN: { x: 292, y: 9, w: 92, h: 50 },
  room_: function (now) {
    var c = Scene.ctx, i, x, y, w, e = sunElevation(now, CONFIG.LAT, CONFIG.LON), W = Scene.WIN;
    // 0 = daylight, 1 = night; never lands in between, so text always reads
    var t = e >= 12 ? 0 : (e >= 0 ? 0.18 * (12 - e) / 12 : Math.min(1, 0.85 - e / 60));
    function shade(day, night) { return skyMix(day, night, t); }
    function arch(grow) {
      c.beginPath();
      c.moveTo(W.x - grow, W.y + W.h + grow); c.lineTo(W.x - grow, W.y + 26);
      c.quadraticCurveTo(W.x - grow, W.y - grow, W.x + 34, W.y - grow); c.lineTo(W.x + W.w - 34, W.y - grow);
      c.quadraticCurveTo(W.x + W.w + grow, W.y - grow, W.x + W.w + grow, W.y + 26); c.lineTo(W.x + W.w + grow, W.y + W.h + grow);
      c.closePath();
    }
    var frame = shade('#FFFDF8', '#7C70A8'), floor = shade('#D59E77', '#4A3456'), plank = shade('#C48B66', '#3D2A4A');
    for (i = 0; i < 41; i++) { c.fillStyle = shade(skyMix('#FAE6D6', '#EBCFD8', i / 40), skyMix('#2C2450', '#3A2F60', i / 40)); c.fillRect(0, i * 8, 512, 8); }
    arch(3); c.fillStyle = frame; c.fill();
    c.save(); arch(0); c.clip();
    drawSky(c, W.x, W.y, W.w, W.h, now, Scene.timesFor(now), 0.5, 0.5);
    c.restore();
    c.fillStyle = frame; c.fillRect(W.x + W.w / 2 - 1, W.y, 2, W.h);
    c.fillRect(W.x - 7, W.y + W.h, W.w + 14, 4);
    c.fillStyle = shade('#D9C6BC', '#4B4176'); c.fillRect(W.x - 7, W.y + W.h + 4, W.w + 14, 1);
    c.fillStyle = shade('#FBEDE4', '#54487F'); c.fillRect(0, 328, 512, 6);   // baseboard
    c.fillStyle = floor; c.fillRect(0, 334, 512, 50);
    c.fillStyle = plank;
    for (i = 0; i < 4; i++) { c.fillRect(0, 334 + i * 13, 512, 1); for (x = 30 + i * 47 % 90; x < 512; x += 118) { c.fillRect(x, 334 + i * 13, 1, 13); } }
    // rug under the buddy
    for (y = -9; y <= 9; y++) {
      w = Math.round(66 * Math.sqrt(1 - y * y / 90));
      c.fillStyle = shade('#7F86C4', '#5A5296'); c.fillRect(66 - w, 351 + y, w * 2, 1);
      if (y > -7 && y < 7) { w = Math.round(54 * Math.sqrt(1 - y * y / 50)); c.fillStyle = shade('#9AA6D8', '#6F67AE'); c.fillRect(66 - w, 351 + y, w * 2, 1); }
    }
    // plant
    c.fillStyle = shade('#4F9A6E', '#2F5C58');
    c.fillRect(477, 299, 8, 32); c.fillRect(478, 298, 6, 1); c.fillRect(469, 315, 8, 4); c.fillRect(468, 306, 4, 12); c.fillRect(485, 319, 8, 4); c.fillRect(490, 309, 4, 13);
    c.fillStyle = shade('#C96A44', '#6E3B4C'); c.fillRect(468, 331, 26, 5); c.fillRect(471, 336, 20, 14);
    c.fillStyle = shade('#E08A62', '#8A4E58'); c.fillRect(468, 331, 26, 1);
    // lamp: switches itself on in the evening
    c.fillStyle = shade('#8A5F48', '#5A4066'); c.fillRect(425, 306, 2, 42); c.fillRect(417, 347, 18, 3);
    if (e < 2) {
      c.fillStyle = '#FFD98A'; c.globalAlpha = 0.10; sceneDisc_(c, 426, 304, 40, '#FFD98A'); c.globalAlpha = 0.14; sceneDisc_(c, 426, 304, 25, '#FFD98A'); c.globalAlpha = 1;
    }
    for (y = 0; y < 14; y++) { c.fillStyle = e < 2 ? '#FFE2A0' : shade('#F6E7CF', '#FFE2A0'); w = 8 + Math.floor(y / 2); c.fillRect(426 - w, 292 + y, w * 2, 1); }
    Holiday.paint(c, now, shade, W);
  }
};

/* ==========================================================================
   HOLIDAY — dresses up the buddy's room by itself on certain dates, then puts
   everything away again. Decorations are painted on the scene; the little
   lights live on two layers that take turns glowing. Strict ES5.
   ========================================================================== */
/* id, first day, last day (month * 100 + day). A range may cross New Year. */
var HOLIDAYS = [
  { id: 'xmas', from: 1201, to: 1226 },
  { id: 'newyear', from: 1230, to: 101 }
];
function holidayFor(d) {
  var n = (d.getMonth() + 1) * 100 + d.getDate(), i, h;
  for (i = 0; i < HOLIDAYS.length; i++) {
    h = HOLIDAYS[i];
    if (h.from <= h.to ? (n >= h.from && n <= h.to) : (n >= h.from || n <= h.to)) { return h.id; }
  }
  return null;
}
var HOLIDAY_LIGHTS = { xmas: ['#FF6B5E', '#FFD66B', '#6FD08C', '#7DB8FF'], newyear: ['#FFD66B', '#FFF3C8', '#FFC24A', '#E9E4FF'] };
var HOLIDAY_DIGITS = { '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001111001111', '4': '101101111001001',
  '5': '111100111001111', '6': '111100111101111', '7': '111001010010010', '8': '111101111101111', '9': '111101111001111' };
/* Pixel hats: one letter per dot. */
var HOLIDAY_HATS = {
  xmas: { map: ['......rrrr.....', '....rrrrrrr....', '...rrrrrrrrr...', '..rrrrrrrrdrr..', '..rrrrrrrrddr..', '.rrrrrrrrrr.dd.', '.rrrrrrrrrr.www',
    'wwwwwwwwwwwwwww', 'wwwwwwwwwwwwwsw', '.sssssssssss...'], ink: { r: '#D8413C', d: '#A92E33', w: '#FFFDF8', s: '#D9D3E4' } },
  newyear: { map: ['.....w.....', '....www....', '....yyy....', '....ppp....', '...yyyyy...', '...ppppp...', '..yyyyyyy..', '..ppppppp..', '.yyyyyyyyy.',
    '.wwwwwwwww.'], ink: { w: '#FFFDF8', y: '#FFD05C', p: '#8E6BD0' } }
};
/* Middle of the head, in sprite dots: [x, y of the hat's bottom row]. */
var HOLIDAY_HEADS = { 'ben-calm': [20, 6], 'ben-happy': [20, 6], 'ben-sleep': [83, 11], 'cactus-calm': [17, 8], 'cactus-happy': [17, 8], 'cactus-sleep': [17, 8] };

var Holiday = {
  id: null, layers: null, hatSig: '',

  init_: function () {
    Holiday.layers = [$('holA').getContext('2d'), $('holB').getContext('2d')];
    $('holA').width = $('holB').width = $('scene').width; $('holA').height = $('holB').height = $('scene').height;
  },
  bulb_: function (i, x, y, big) {
    var c = Holiday.layers[i % 2], col = HOLIDAY_LIGHTS[Holiday.id];
    c.fillStyle = col[i % col.length];
    c.globalAlpha = 0.28; c.fillRect(x - 2, y - 2, big ? 7 : 6, big ? 7 : 6);
    c.globalAlpha = 1; c.fillRect(x, y, big ? 3 : 2, big ? 3 : 2);
  },
  /* A wire that sags between hooks, with a light every few dots. */
  string_: function (c, x0, x1, y, sag, span, wire) {
    var x, dy, i = 0;
    for (x = x0; x <= x1; x++) {
      dy = y + Math.round(sag * Math.sin(Math.PI * ((x - x0) % span) / span));
      c.fillStyle = wire; c.fillRect(x, dy, 1, 1);
      if ((x - x0) % 11 === 5) { Holiday.bulb_(i++, x, dy + 1); }
    }
  },
  tree_: function (c, cx, base, h, shade) {
    var tiers = [[0, 0.40, 0.23], [0.24, 0.68, 0.34], [0.50, 1, 0.44]], pot = Math.round(h * 0.13), body = h - pot, top = base - h, i, y, y0, y1, w, k = 0;
    c.fillStyle = shade('#8A5F48', '#5B3C4C'); c.fillRect(cx - 2, base - pot, 5, pot);
    for (i = 0; i < 3; i++) {
      y0 = Math.round(tiers[i][0] * body); y1 = Math.round(tiers[i][1] * body);
      for (y = y0; y < y1; y++) {
        w = 1 + Math.round((y - y0) / (y1 - y0) * tiers[i][2] * h);
        c.fillStyle = shade('#3F8F63', '#2F6F5C'); c.fillRect(cx - w, top + y, w * 2 + 1, 1);
        c.fillStyle = shade('#57A878', '#3D8469'); c.fillRect(cx - w, top + y, Math.max(1, Math.round(w * 0.6)), 1);
      }
      c.fillStyle = shade('#2F7350', '#225448'); c.fillRect(cx - w, top + y1 - 1, w * 2 + 1, 1);
      if (i) { for (y = -1; y <= 1; y++) { Holiday.bulb_(k++, cx + Math.round(y * w * 0.6) - 1, top + y1 - 5 - Math.abs(y)); } }
      Holiday.bulb_(k++, cx - 1 + (i % 2 ? 3 : -3), top + Math.round((y0 + y1) / 2) + 1);
    }
    c.fillStyle = '#FFD66B'; c.fillRect(cx, top - 4, 1, 7); c.fillRect(cx - 3, top - 1, 7, 1); c.fillRect(cx - 1, top - 2, 3, 3);
  },
  gift_: function (c, x, base, w, h, box, ribbon) {
    c.fillStyle = box; c.fillRect(x, base - h, w, h);
    c.fillStyle = 'rgba(0,0,0,0.14)'; c.fillRect(x, base - h + 3, w, 1);
    c.fillStyle = ribbon; c.fillRect(x + Math.floor(w / 2) - 1, base - h, 2, h);
    c.fillRect(x + Math.floor(w / 2) - 4, base - h - 2, 3, 2); c.fillRect(x + Math.floor(w / 2) + 1, base - h - 2, 3, 2);
  },
  /* Balloon numbers, standing on the floor. */
  year_: function (c, x, base, s, year, shade) {
    var str = String(year), n, i, d;
    for (n = 0; n < str.length; n++) {
      d = HOLIDAY_DIGITS[str.charAt(n)];
      for (i = 0; i < 15; i++) {
        if (d.charAt(i) === '1') {
          var px = x + n * s * 4 + (i % 3) * s, py = base - 5 * s + Math.floor(i / 3) * s;
          c.fillStyle = shade('#E2A93B', '#D9A441'); c.fillRect(px, py, s, s);
          c.fillStyle = shade('#FFDA7E', '#FFDF8E'); if (i < 3 || d.charAt(i - 3) === '0') { c.fillRect(px, py, s, Math.max(1, Math.floor(s / 3))); }
        }
      }
    }
  },
  /* A burst drawn as dots inside the window; it leaves the middle bar alone. */
  burst_: function (i, W, x, y, r, color) {
    var c = Holiday.layers[i % 2], a, q, px, py, bar = W.x + W.w / 2;
    for (a = 0; a < 10; a++) {
      for (q = 2; q <= r; q += 3) {
        px = Math.round(x + Math.cos(a * Math.PI / 5) * q); py = Math.round(y + Math.sin(a * Math.PI / 5) * q);
        if (px < W.x + 2 || px > W.x + W.w - 3 || py < W.y + 2 || py > W.y + W.h - 2 || Math.abs(px - bar) < 3) { continue; }
        c.fillStyle = q + 3 > r ? '#FFFDF8' : color; c.fillRect(px, py, 1, 1);
        if (q + 3 > r) { c.fillRect(px + 1, py, 1, 1); }
      }
    }
  },

  /* Called at the end of every room drawing. */
  paint: function (c, now, shade, W) {
    var i, el, dark;
    if (!Holiday.layers) { Holiday.init_(); }
    Holiday.id = holidayFor(now);
    for (i = 0; i < 2; i++) { el = Holiday.layers[i].canvas; Holiday.layers[i].clearRect(0, 0, el.width, el.height); el.className = 'hol' + (Holiday.id ? ' on' : ''); }
    if (!Holiday.id) { return; }
    dark = sunElevation(now, CONFIG.LAT, CONFIG.LON) < -6;
    var wire = shade('#6F8F7A', '#5C5488');
    if (PHONE) { Holiday.string_(c, 0, 195, 0, 4, 49, wire); } else { Holiday.string_(c, 0, 511, 0, 4, 64, wire); }
    if (Holiday.id === 'xmas') {
      if (PHONE) { Holiday.tree_(c, 173, 76, 36, shade); Holiday.gift_(c, 151, 77, 9, 7, shade('#D8564F', '#B5485A'), '#FFE3A0'); return; }
      Holiday.tree_(c, 376, 353, 56, shade);
      Holiday.gift_(c, 338, 354, 14, 11, shade('#D8564F', '#B5485A'), '#FFE3A0');
      Holiday.gift_(c, 398, 355, 12, 9, shade('#6E8FD0', '#6476C0'), '#FFFDF8');
      Holiday.gift_(c, 349, 356, 10, 8, shade('#5FAE86', '#4C9680'), '#FFFDF8');
      var spots = [[470, 309], [478, 304], [482, 311], [478, 318], [482, 325], [491, 313], [487, 320], [472, 316]];   // the desert plant gets lights too
      for (i = 0; i < spots.length; i++) { Holiday.bulb_(i, spots[i][0], spots[i][1]); }
    } else {
      var year = now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear();
      if (PHONE) { Holiday.year_(c, 161, 75, 2, year, shade); } else { Holiday.year_(c, 308, 353, 6, year, shade); }
      if (dark) {
        if (PHONE) { Holiday.burst_(0, W, 142, 21, 10, '#FF9BB0'); Holiday.burst_(1, W, 170, 24, 11, '#8FD0FF'); }
        else { Holiday.burst_(0, W, 315, 34, 16, '#FF9BB0'); Holiday.burst_(1, W, 361, 28, 16, '#8FD0FF'); Holiday.burst_(1, W, 330, 22, 8, '#FFD66B'); Holiday.burst_(0, W, 348, 44, 9, '#B6A2FF'); }
      }
    }
  },
  clear: function () { if (Holiday.layers) { $('holA').className = $('holB').className = 'hol'; } },

  /* The buddy's hat. No hat with headphones on or out on a walk. */
  hat: function (who, mood, now) {
    var el = $('buddyHat'), id = holidayFor(now), at = HOLIDAY_HEADS[who + '-' + mood], sig = [id, who, mood].join('|'), h, x, y, c, ch;
    if (sig === Holiday.hatSig) { return; }
    Holiday.hatSig = sig;
    if (!id || !at) { el.style.display = 'none'; return; }
    h = HOLIDAY_HATS[id]; el.width = h.map[0].length; el.height = h.map.length;
    c = el.getContext('2d');
    for (y = 0; y < h.map.length; y++) { for (x = 0; x < h.map[y].length; x++) { ch = h.map[y].charAt(x); if (ch !== '.') { c.fillStyle = h.ink[ch]; c.fillRect(x, y, 1, 1); } } }
    el.style.width = el.width * 3 + 'px'; el.style.height = el.height * 3 + 'px'; el.style.display = 'block';
    el.style.left = Math.round(at[0] * 2 - el.width * 1.5) + (who === 'ben' && mood === 'sleep' && !PHONE ? -20 : 0) + 'px';
    el.style.top = at[1] * 2 - el.height * 3 + 'px';
  }
};

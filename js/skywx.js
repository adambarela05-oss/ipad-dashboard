/* ==========================================================================
   SKY WEATHER — the real weather, moving in the window (or across the whole
   sky when the board is outdoors): drifting clouds, rain, snow, fog, wind and
   soft, rare lightning. The pictures are drawn once and CSS slides them, so
   the old iPad has almost nothing to do. Strict ES5.
   ========================================================================== */

/* Forecast words -> { kind, clouds: 0-3, wind }.
   kind: 'clear' | 'cloudy' | 'rain' | 'snow' | 'storm' | 'fog'.
   "Chance of ..." only counts as falling once it is likely (50% or more). */
function skyWeather(desc, pop) {
  var t = String(desc || '').toLowerCase(), wind = /wind|breez|blowing|gust/.test(t), kind = 'clear', clouds = 0;
  var maybe = /chance|isolated|slight/.test(t) && (pop || 0) < 50;
  if (/partly|mostly sunny|mostly clear/.test(t)) { clouds = 1; }
  else if (/mostly cloudy/.test(t)) { clouds = 2; kind = 'cloudy'; }
  else if (/cloud|overcast/.test(t)) { clouds = 3; kind = 'cloudy'; }
  if (/fog|haze|smoke|dust|sand/.test(t)) { kind = 'fog'; }
  if (/rain|shower|drizzle|thunder|snow|flurr|sleet|blizzard|wintry|freezing/.test(t)) {
    if (maybe) { if (clouds < 2) { clouds = 2; } if (kind === 'clear') { kind = 'cloudy'; } }
    else { clouds = 3; kind = /thunder/.test(t) ? 'storm' : (/snow|flurr|blizzard|wintry/.test(t) ? 'snow' : 'rain'); }
  }
  return { kind: kind, clouds: clouds, wind: wind };
}

var SkyWx = {
  sig: '',
  /* Tiny repeating pictures, drawn on the device. */
  tile_: function (w, h, draw) {
    var cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    draw(cv.getContext('2d'));
    return 'url(' + cv.toDataURL() + ')';
  },
  cloud_: function (c, x, y, s, top, low) {
    function r(X, Y, W, H, col) { c.fillStyle = col; c.fillRect(Math.round(x + X * s), Math.round(y + Y * s), Math.round(W * s), Math.round(H * s)); }
    r(8, 0, 12, 4, top); r(5, 3, 22, 4, top); r(0, 7, 34, 5, top); r(22, 4, 8, 4, top); r(2, 11, 30, 3, low);
  },
  art_: function (night, wet) {
    var top = night ? (wet ? '#5D567F' : '#77709F') : (wet ? '#C3CCD9' : '#FFFFFF'), low = night ? (wet ? '#474167' : '#5B5585') : (wet ? '#9EABBD' : '#DCE4EE'), i;
    return {
      cloudA: SkyWx.tile_(200, 44, function (c) { SkyWx.cloud_(c, 8, 4, 1, top, low); SkyWx.cloud_(c, 112, 16, 0.8, top, low); }),
      cloudB: SkyWx.tile_(200, 44, function (c) { SkyWx.cloud_(c, 58, 1, 0.7, top, low); SkyWx.cloud_(c, 150, 8, 1, top, low); SkyWx.cloud_(c, 0, 24, 0.7, top, low); }),
      rain: SkyWx.tile_(64, 64, function (c) {
        c.fillStyle = night ? '#B4C6EE' : '#D5E6FA';
        for (i = 0; i < 44; i++) { c.fillRect((i * 29) % 64, (i * 41) % 59, 1, 5); }
      }),
      snow: SkyWx.tile_(64, 64, function (c) {
        c.fillStyle = '#FFFFFF';
        for (i = 0; i < 20; i++) { c.fillRect((i * 27) % 62, (i * 45) % 62, i % 3 ? 1 : 2, i % 3 ? 1 : 2); }
      }),
      dust: SkyWx.tile_(128, 64, function (c) {
        c.fillStyle = night ? '#A59CCB' : '#FFFFFF';
        for (i = 0; i < 9; i++) { c.fillRect((i * 47) % 112, (i * 23) % 62, 8 + (i * 5) % 9, 1); }
      })
    };
  },
  layer_: function (cls, image, box) {
    var e = document.createElement('div');
    e.className = 'wxL ' + cls;
    if (image) { e.style.backgroundImage = image; }
    box.appendChild(e);
  },

  /* Called on every tick and when new weather arrives. */
  update: function (now) {
    var box = $('skywx'), d = weather.data, fresh = d && now.getTime() - d.ts < 3 * 3600000;
    var s = fresh ? skyWeather(d.desc, d.pop) : { kind: 'clear', clouds: 0, wind: false };
    var night = sunElevation(now, CONFIG.LAT, CONFIG.LON) < 0, out = !!Scene.outside;
    // nothing moves while nobody can see it
    box.style.visibility = (typeof art !== 'undefined' && art.active) || (!PHONE && Brightness.sleeping) ? 'hidden' : '';
    var sig = [s.kind, s.clouds, s.wind, night, out].join('|');
    if (sig === SkyWx.sig || $('scene').style.opacity === '0') { return; }   // wait for the fade between places
    SkyWx.sig = sig;
    box.className = 'k-' + s.kind + (night ? ' night' : '') + (out ? ' out' : '') + (s.wind ? ' windy' : '');
    box.innerHTML = '';
    var a = SkyWx.art_(night, s.kind === 'rain' || s.kind === 'storm');
    if (s.clouds > 1 || s.kind === 'fog') { SkyWx.layer_('wxGrey', '', box); }
    if (s.kind === 'storm') { SkyWx.layer_('wxFlash', '', box); }
    if (s.clouds > 0) { SkyWx.layer_('wxCloud slow', a.cloudA, box); }
    if (s.clouds > 1) { SkyWx.layer_('wxCloud', a.cloudB, box); }
    if (s.clouds > 2) { SkyWx.layer_('wxCloud slow low', a.cloudB, box); }
    if (s.kind === 'rain' || s.kind === 'storm') { SkyWx.layer_('wxRain', a.rain, box); }
    if (s.kind === 'snow') { SkyWx.layer_('wxSnow', a.snow, box); SkyWx.layer_('wxSnow far', a.snow, box); }
    if (s.kind === 'fog') { SkyWx.layer_('wxFog', '', box); }
    if (s.wind) { SkyWx.layer_('wxDust', a.dust, box); }
    if (!out) { SkyWx.layer_('wxBar', '', box); }        // the window's middle bar stays in front
  }
};

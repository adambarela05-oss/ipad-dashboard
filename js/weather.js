/* ==========================================================================
   WEATHER — National Weather Service (api.weather.gov), no key needed.
   /points/LAT,LON -> forecast + hourly URLs (cached a week).
   Current temp & conditions = first hourly period; High/Low = daily forecast.
   ========================================================================== */
var weather = { timer: null, lastOk: 0, data: store.get('wxData', null) };

function wxEmoji(text, isDay) {
  var t = (text || '').toLowerCase();
  if (t.indexOf('thunder') > -1) { return '⛈️'; }
  if (t.indexOf('snow') > -1 || t.indexOf('sleet') > -1 || t.indexOf('flurr') > -1 || t.indexOf('ice') > -1) { return '❄️'; }
  if (t.indexOf('rain') > -1 || t.indexOf('shower') > -1 || t.indexOf('drizzle') > -1) { return '🌧️'; }
  if (t.indexOf('fog') > -1 || t.indexOf('haze') > -1 || t.indexOf('smoke') > -1 || t.indexOf('dust') > -1) { return '🌫️'; }
  if (t.indexOf('wind') > -1 || t.indexOf('breez') > -1) { return '💨'; }
  if (t.indexOf('mostly clear') > -1 && !isDay) { return '🌙'; }
  if (t.indexOf('partly') > -1 || t.indexOf('mostly sunny') > -1 || t.indexOf('mostly clear') > -1) { return isDay ? '⛅' : '☁️'; }
  if (t.indexOf('cloud') > -1 || t.indexOf('overcast') > -1) { return '☁️'; }
  if (t.indexOf('sunny') > -1 || t.indexOf('clear') > -1) { return isDay ? '☀️' : '🌙'; }
  return isDay ? '🌤️' : '🌙';
}

function renderWeather() {
  var d = weather.data;
  if (!d) { return; }
  $('wxIcon').textContent = wxEmoji(d.desc, d.isDay);
  $('wxTemp').textContent = d.temp + '°';
  $('wxDesc').textContent = d.desc + (d.pop >= 20 ? ', ' + d.pop + '%' : '');
  var hi = d.hiLabel + ' ' + d.hi + '°', lo = d.loLabel + ' ' + d.lo + '°';
  $('wxHiLo').textContent = d.hiLabel === 'High' ? hi + ', ' + lo : lo + ', ' + hi;
  var stale = Date.now() - d.ts > 2 * 60 * 60 * 1000;
  $('wxUpd').textContent = stale ? 'Weather offline' : '';
  updateArtClock(new Date());
  if (Scene.ctx) { SkyWx.update(new Date()); }
}

function getPointsUrls(cb) {
  var key = 'nwsPoints_' + CONFIG.LAT + ',' + CONFIG.LON;
  var cached = store.get(key, null);
  if (cached && cached.forecast && cached.hourly && (Date.now() - cached.ts) < 7 * 24 * 3600 * 1000) {
    cb(null, cached); return;
  }
  getJSON('https://api.weather.gov/points/' + CONFIG.LAT + ',' + CONFIG.LON, function (err, j) {
    if (err || !j || !j.properties || !j.properties.forecast) { cb(err || new Error('bad points')); return; }
    var p = { forecast: j.properties.forecast, hourly: j.properties.forecastHourly, ts: Date.now() };
    store.set(key, p);
    cb(null, p);
  });
}

function loadWeather() {
  clearTimeout(weather.timer);
  getPointsUrls(function (err, pts) {
    if (err) { scheduleWeather(false); return; }
    getJSON(pts.hourly, function (e1, hourly) {
      getJSON(pts.forecast, function (e2, daily) {
        var hp = hourly && hourly.properties && hourly.properties.periods;
        var dp = daily && daily.properties && daily.properties.periods;
        if (!hp || !hp.length || !dp || !dp.length) {
          if (e1 || e2) { store.set('nwsPoints_' + CONFIG.LAT + ',' + CONFIG.LON, null); }
          scheduleWeather(false); return;
        }
        var h0 = hp[0], d0 = dp[0], d1 = dp[1] || dp[0];
        var out = {
          temp: h0.temperature, desc: h0.shortForecast, isDay: h0.isDaytime,
          pop: (h0.probabilityOfPrecipitation && h0.probabilityOfPrecipitation.value) || 0,
          ts: Date.now()
        };
        if (d0.isDaytime) { out.hiLabel = 'High'; out.hi = d0.temperature; out.loLabel = 'Low'; out.lo = d1.temperature; }
        else { out.loLabel = 'Tonight'; out.lo = d0.temperature; out.hiLabel = 'Tomorrow'; out.hi = d1.temperature; }
        weather.data = out;
        store.set('wxData', out);
        renderWeather();
        scheduleWeather(true);
      });
    });
  });
}

function scheduleWeather(ok) {
  if (ok) { weather.lastOk = Date.now(); }
  clearTimeout(weather.timer);
  weather.timer = setTimeout(loadWeather, ok ? CONFIG.WEATHER_REFRESH_MS : CONFIG.WEATHER_RETRY_MS);
  if (!ok && !weather.data) { $('wxDesc').textContent = 'Weather unavailable, retrying soon'; }
  if (!ok && weather.data) { renderWeather(); }
}

/* ==========================================================================
   ART MODE — idle screensaver with open-access museum + NASA images.
   Pool: built once a day from the APIs in CONFIG, cached on the device.
   ========================================================================== */

function orientationOk(w, h) {
  w = +w; h = +h;
  if (!w || !h || CONFIG.ART_ORIENTATION === 'any') { return true; }
  if (CONFIG.ART_ORIENTATION === 'landscape') { return w / h >= 1.05; }
  return h / w >= 1.05;
}
function cleanArtist(s) { s = s || ''; var p = s.indexOf(' ('); return p > 0 ? s.substr(0, p) : s; }

/* Big museums: their best-known paintings (the ones with pages in the most languages). */
function museumQuery(ids) {
  var v = [], i, wide = CONFIG.ART_ORIENTATION;
  for (i = 0; i < ids.length; i++) { v.push('wd:' + ids[i]); }
  return 'SELECT ?m ?f ?t ?a WHERE { VALUES ?m { ' + v.join(' ') + ' } ' +
    '?p wdt:P195 ?m; wdt:P31 wd:Q3305213; wdt:P18 ?f; wdt:P2048 ?h; wdt:P2049 ?w; wikibase:sitelinks ?s. ' +
    'FILTER(?s > 5' + (wide === 'any' ? '' : wide === 'landscape' ? ' && ?w > ?h * 1.05' : ' && ?h > ?w * 1.05') + ') ' +
    '?p rdfs:label ?t. FILTER(LANG(?t) = "en") ' +
    'OPTIONAL { ?p wdt:P170 ?c. ?c rdfs:label ?a. FILTER(LANG(?a) = "en") } } ORDER BY DESC(?s) LIMIT 120';
}
function museumItems(j, names) {
  var out = [], seen = {}, rows = (j && j.results && j.results.bindings) || [], i, r, id, file;
  for (i = 0; i < rows.length; i++) {
    r = rows[i]; id = r.m.value.split('/').pop(); file = r.f.value;
    if (seen[r.t.value] || !/\.(jpe?g|png)$/i.test(file)) { continue; }     // one picture per painting; no huge TIFFs
    seen[r.t.value] = 1;
    out.push({ url: file.replace(/^http:/, 'https:') + '?width=1280', title: r.t.value, artist: r.a ? r.a.value : '', source: names[id] || '' });
  }
  return out;
}
function fetchMuseums(done) {
  var some = shuffle(CONFIG.MUSEUMS.slice(0)).slice(0, CONFIG.MUSEUMS_PER_DAY), ids = [], names = {}, i;
  for (i = 0; i < some.length; i++) { ids.push(some[i][0]); names[some[i][0]] = some[i][1]; }
  getJSON('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(museumQuery(ids)), function (err, j) {
    done(err ? [] : shuffle(museumItems(j, names)).slice(0, 36));
  });
}

/* Art Institute of Chicago — IIIF images, CC0 public-domain works */
function fetchAIC(done) {
  var url = 'https://api.artic.edu/api/v1/artworks/search?q=' + encodeURIComponent(pick(CONFIG.AIC_QUERIES)) +
    '&query%5Bterm%5D%5Bis_public_domain%5D=true' +
    '&fields=id,title,artist_title,image_id,artwork_type_title,thumbnail&limit=60';
  getJSON(url, function (err, j) {
    var out = [];
    if (!err && j && j.data) {
      for (var i = 0; i < j.data.length; i++) {
        var a = j.data[i];
        if (!a.image_id) { continue; }
        if (a.artwork_type_title !== 'Painting' && a.artwork_type_title !== 'Print') { continue; }
        if (a.thumbnail && !orientationOk(a.thumbnail.width, a.thumbnail.height)) { continue; }
        out.push({ url: 'https://www.artic.edu/iiif/2/' + a.image_id + '/full/1686,/0/default.jpg',
                   title: a.title, artist: a.artist_title || '', source: 'Art Institute of Chicago' });
      }
    }
    done(shuffle(out).slice(0, 14));
  });
}

/* Cleveland Museum of Art — Open Access API, CC0 paintings */
function fetchCleveland(done) {
  var url = 'https://openaccess-api.clevelandart.org/api/artworks/?cc0=1&has_image=1&type=Painting' +
    '&q=' + encodeURIComponent(pick(CONFIG.CLEVELAND_QUERIES)) + '&limit=60';
  getJSON(url, function (err, j) {
    var out = [];
    if (!err && j && j.data) {
      for (var i = 0; i < j.data.length; i++) {
        var a = j.data[i], web = a.images && a.images.web;
        if (!web || !web.url || !orientationOk(web.width, web.height)) { continue; }
        out.push({ url: web.url, title: a.title,
                   artist: cleanArtist(a.creators && a.creators[0] && a.creators[0].description),
                   source: 'Cleveland Museum of Art' });
      }
    }
    done(shuffle(out).slice(0, 12));
  });
}

/* The Met — Collection API, one request per object ID */
function fetchMet(done) {
  var ids = shuffle(CONFIG.MET_OBJECT_IDS.slice(0)).slice(0, 8);
  var out = [], pending = ids.length;
  if (!pending) { done(out); return; }
  for (var i = 0; i < ids.length; i++) {
    getJSON('https://collectionapi.metmuseum.org/public/collection/v1/objects/' + ids[i], function (err, o) {
      if (!err && o && o.isPublicDomain && o.primaryImageSmall) {
        out.push({ url: o.primaryImageSmall, title: o.title, artist: o.artistDisplayName || '', source: 'The Met' });
      }
      pending--; if (pending === 0) { done(out); }
    });
  }
}

/* Pictures of space itself: from the JPL and Goddard picture archives, and not
   of people, hardware, launches, charts or drawings. */
function isSpacePhoto(d) {
  if (!/^(PIA|GSFC)/.test(d.nasa_id || '')) { return false; }
  return !/astronaut|crew|launch|rocket|engineer|technician|scientist|clean ?room|test|assembl|mirror|spacecraft|satellite|rover|model|artist|concept|illustration|diagram|chart|graph|spectr|poster|logo|team|visit|award|ceremony|building|mission|animation|telescope (in|at|on)|hurricane|wildfire/i
    .test((d.title || '') + ' ' + (d.keywords || []).join(' ').replace(/hubble ?space ?telescope|spitzer ?space ?telescope|goddard ?space ?flight ?center/gi, ''));
}

/* NASA Image & Video Library — largest rendition up to ~2000 px */
function fetchNASA(done) {
  var url = 'https://images-api.nasa.gov/search?media_type=image&q=' + encodeURIComponent(pick(CONFIG.NASA_QUERIES)) +
    '&page_size=50&page=' + randInt(1, 2);
  getJSON(url, function (err, j) {
    var out = [], items = !err && j && j.collection && j.collection.items;
    if (items) {
      for (var i = 0; i < items.length; i++) {
        var it = items[i], links = it.links || [], best = null;
        if (!isSpacePhoto((it.data && it.data[0]) || {})) { continue; }
        for (var k = 0; k < links.length; k++) {
          var L = links[k];
          if (L.render !== 'image' || !L.href || !L.width) { continue; }
          if (L.width > 2048 || (L.size && L.size > 3500000)) { continue; }   // too big for 1 GB RAM
          if (!best || L.width > best.width) { best = L; }
        }
        if (!best || best.width < 900 || !orientationOk(best.width, best.height)) { continue; }
        var d = (it.data && it.data[0]) || {};
        out.push({ url: best.href.replace(/^http:/, 'https:').replace(/ /g, '%20'),
                   title: d.title || 'NASA', artist: d.secondary_creator || d.center || 'NASA', source: 'NASA' });
      }
    }
    done(shuffle(out).slice(0, 14));
  });
}

var artPool = { items: store.get('artPool2', null), ts: store.get('artPool2Ts', 0), loading: false };

function refreshArtPool() {
  if (artPool.loading) { return; }
  artPool.loading = true;
  var fetchers = [];
  if (CONFIG.ART_SOURCES.museums) { fetchers.push(fetchMuseums); }
  if (CONFIG.ART_SOURCES.aic) { fetchers.push(fetchAIC); }
  if (CONFIG.ART_SOURCES.cleveland) { fetchers.push(fetchCleveland); }
  if (CONFIG.ART_SOURCES.met) { fetchers.push(fetchMet); }
  if (CONFIG.ART_SOURCES.nasa) { fetchers.push(fetchNASA); }
  var all = [], pending = fetchers.length;
  if (!pending) { artPool.loading = false; return; }
  function one(list) {
    for (var i = 0; i < list.length; i++) { all.push(list[i]); }
    pending--;
    if (pending === 0) {
      artPool.loading = false;
      if (all.length >= 6) {
        artPool.items = shuffle(all); artPool.ts = Date.now();
        store.set('artPool2', artPool.items); store.set('artPool2Ts', artPool.ts);
        art.idx = 0;
      } else {
        artPool.ts = Date.now() - CONFIG.ART_POOL_REFRESH_MS + 30 * 60 * 1000;   // retry in 30 min
      }
    }
  }
  for (var f = 0; f < fetchers.length; f++) { fetchers[f](one); }
}

function currentPool() { return (artPool.items && artPool.items.length) ? artPool.items : CONFIG.ART_FALLBACK; }

var art = { active: false, idx: 0, front: 0, slides: 0, timer: null, hideTimer: null,
            layers: null, bad: {}, corner: 0, nightOnly: false };

var CORNERS = [{ top: '5%', left: '4%' }, { top: '5%', right: '4%' },
               { bottom: '8%', right: '4%' }, { bottom: '8%', left: '4%' }];

function updateArtClock(now) {
  if (!art.active) { return; }
  var ft = formatTime(now);
  $('artTime').innerHTML = '';
  $('artTime').appendChild(document.createTextNode(ft.t));
  if (ft.ap) { var s = document.createElement('span'); s.textContent = ft.ap; $('artTime').appendChild(s); }
  $('artDate').textContent = formatShortDate(now);
  var d = weather.data;
  $('artWx').textContent = d ? (wxEmoji(d.desc, d.isDay) + ' ' + d.temp + '°  ' + d.desc) : '';
  var n = nextUp(Board.events, Sync.state.tasks, now.getTime());
  $('artNext').textContent = n ? 'Next: ' + n.title + ' ' + formatCountdown(n.startMs, now.getTime()) : '';
}

function placeArtClock(immediate) {
  var el = $('artClock');
  function move() {
    art.corner = (art.corner + 1 + randInt(0, 2)) % CORNERS.length;
    var c = CORNERS[art.corner];
    el.style.top = c.top || ''; el.style.left = c.left || '';
    el.style.right = c.right || ''; el.style.bottom = c.bottom || '';
    var v = 'translate(' + randInt(-14, 14) + 'px,' + randInt(-10, 10) + 'px)';   // pixel-shift jitter
    el.style.webkitTransform = v; el.style.transform = v;
    el.className = '';
  }
  if (immediate) { move(); return; }
  el.className = 'fade';
  setTimeout(move, 1300);
}

function nextArtItem() {
  var pool = currentPool();
  for (var tries = 0; tries < pool.length; tries++) {
    var it = pool[art.idx % pool.length];
    art.idx++;
    if (!art.bad[it.url]) { return it; }
  }
  return pool[0];
}

/* How far to zoom a picture so it fills the screen. Very wide or tall ones
   stop at ART_MAX_ZOOM so no more than about a third is ever cut off. */
var ART_MAX_ZOOM = 1.5;
function artZoom(w, h, sw, sh) {
  if (!w || !h || !sw || !sh) { return 1; }
  var a = w / h, s = sw / sh;
  return Math.min(ART_MAX_ZOOM, Math.max(a / s, s / a));
}

function showNextArt(attempt) {
  attempt = attempt || 0;
  if (!art.active || art.nightOnly) { return; }
  var item = nextArtItem();
  var back = art.layers[1 - art.front];
  back.onload = function () {
    back.onload = back.onerror = null;
    if (!art.active || art.nightOnly) { return; }
    var z = 'scale(' + artZoom(back.naturalWidth, back.naturalHeight, window.innerWidth, window.innerHeight).toFixed(3) + ')';
    back.style.webkitTransform = z; back.style.transform = z;
    back.className = 'artImg show';
    art.layers[art.front].className = 'artImg';
    art.front = 1 - art.front;
    var cap = $('artCaption');
    cap.style.opacity = 0;
    setTimeout(function () {
      cap.textContent = item.title + (item.artist ? ', ' + item.artist : '') + ' (' + item.source + ')';
      cap.style.opacity = 1;
    }, 1200);
  };
  back.onerror = function () {
    back.onload = back.onerror = null;
    art.bad[item.url] = true;
    if (attempt < 20) { setTimeout(function () { showNextArt(attempt + 1); }, 400); }
  };
  back.src = item.url;
}

function artStep() {
  var wantNightOnly = clockOnly(isNight(new Date()), CONFIG.NIGHT_ART_MODE, art.askedAt, Date.now());
  if (wantNightOnly !== art.nightOnly) { art.nightOnly = wantNightOnly; if (wantNightOnly) { clearArtImages(); } }
  $('art').classList.toggle('nightOnly', art.nightOnly);
  art.slides++;
  if (!art.nightOnly) { showNextArt(0); }
  if (art.slides % (art.nightOnly ? 2 : CONFIG.ART_CLOCK_MOVE_EVERY) === 0) { placeArtClock(false); }
}

function clearArtImages() {
  for (var i = 0; i < art.layers.length; i++) {
    art.layers[i].onload = art.layers[i].onerror = null;
    art.layers[i].className = 'artImg';
    art.layers[i].src = BLANK_GIF;       // free decoded image memory
  }
  $('artCaption').textContent = '';
}

/* At night the screensaver is just the drifting clock, unless the Art mode
   button asked for pictures: then they show (dimmed) for half an hour. */
var ART_ASKED_MS = 30 * 60 * 1000;
function clockOnly(night, mode, askedAt, nowMs) { return night && mode === 'clock' && !(askedAt && nowMs - askedAt < ART_ASKED_MS); }

function enterArt(asked) {
  if (art.active) { return; }
  art.askedAt = asked === true ? Date.now() : 0;
  art.active = true;
  clearTimeout(idle.timer);
  clearTimeout(art.hideTimer);
  if (document.activeElement && document.activeElement.blur) { document.activeElement.blur(); }
  var ov = $('art');
  ov.style.display = 'block';
  void ov.offsetWidth;
  ov.className = 'on';
  Brightness.apply();                    // Art Mode dims itself
  updateArtClock(new Date());
  placeArtClock(true);
  if (Date.now() - artPool.ts > CONFIG.ART_POOL_REFRESH_MS) { refreshArtPool(); }
  art.slides = 0;
  art.nightOnly = clockOnly(isNight(new Date()), CONFIG.NIGHT_ART_MODE, art.askedAt, Date.now());
  $('art').classList.toggle('nightOnly', art.nightOnly);
  if (art.nightOnly) { clearArtImages(); }
  if (!art.nightOnly) { $('artCaption').textContent = 'Finding some art\u2026'; $('artCaption').style.opacity = 1; showNextArt(0); }
  art.timer = setInterval(artStep, CONFIG.ART_SLIDE_MS);
}

function exitArt() {
  if (!art.active) { return; }
  art.active = false;
  Brightness.apply();
  clearInterval(art.timer); art.timer = null;
  idle.ignoreClicksUntil = Date.now() + 500;
  var ov = $('art');
  ov.className = '';
  art.hideTimer = setTimeout(function () { if (!art.active) { ov.style.display = 'none'; clearArtImages(); } }, 1700);
  resetIdle();
  Sync.syncNow();          // catch up on anything added while the art was showing
  loadEvents();
}

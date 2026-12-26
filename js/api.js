/* ==========================================================================
   Talking to your Google board, and staying in sync.
   - Api: where the board lives (URL + private key, saved on this device only).
   - Outbox: every change is saved here first, then sent. Survives reloads
     and Wi-Fi drops; nothing is removed until Google confirms it.
   - Sync: pulls the latest board, re-applies anything not yet sent, renders.
   ========================================================================== */

/* "#setup&u=<script url>&k=<key>" -> { url, key } or null.
   Only accepts Google Apps Script web app URLs. */
function parseSetupHash(hash) {
  if (!hash || hash.indexOf('#setup') !== 0) { return null; }
  var parts = hash.substr(1).split('&'), u = '', k = '';
  for (var i = 0; i < parts.length; i++) {
    var kv = parts[i].split('=');
    if (kv[0] === 'u') { u = decodeURIComponent(kv[1] || ''); }
    if (kv[0] === 'k') { k = decodeURIComponent(kv[1] || ''); }
  }
  if (!k || u.indexOf('https://script.google.com/') !== 0) { return null; }
  return { url: u, key: k };
}

var Api = {
  url: '', key: '',
  transport: xhr,                 // replaced by a fake in tests

  load: function () {
    var c = store.get('api', null);
    if (c) { Api.url = c.url; Api.key = c.key; }
  },
  isConfigured: function () { return !!(Api.url && Api.key); },
  configure: function (url, key) {
    Api.url = String(url).replace(/^\s+|\s+$/g, '');
    Api.key = String(key).replace(/^\s+|\s+$/g, '');
    store.set('api', { url: Api.url, key: Api.key });
  },

  /* Reads go as GET; writes (op/ops) as a text/plain POST. cb(err, data) */
  request: function (action, params, cb) {
    if (!Api.isConfigured()) { cb(new Error('not set up')); return; }
    var write = action === 'op' || action === 'ops';
    var done = function (err, data) {
      if (err) { cb(err); return; }
      if (!data || data.ok !== true) { cb(new Error((data && data.error) || 'server error')); return; }
      cb(null, data);
    };
    var k;
    if (write) {
      var body = { action: action, key: Api.key };
      for (k in params) { body[k] = params[k]; }
      Api.transport('POST', Api.url, JSON.stringify(body), done);
    } else {
      var q = '?action=' + encodeURIComponent(action) + '&key=' + encodeURIComponent(Api.key);
      for (k in params) { q += '&' + encodeURIComponent(k) + '=' + encodeURIComponent(params[k]); }
      Api.transport('GET', Api.url + q + '&t=' + Date.now(), null, done);
    }
  }
};

var Outbox = {
  items: [],
  busy: false,
  sending: 0,                     // how many of the first items are on their way right now
  batchSize: CONFIG.SYNC.BATCH,

  load: function () { Outbox.items = store.get('outbox', []); },
  save: function () { store.set('outbox', Outbox.items); },

  enqueue: function (op) {
    var last = Outbox.items[Outbox.items.length - 1];
    // typing in a note: only the newest text needs sending
    if (last && !(Outbox.busy && Outbox.items.length <= Outbox.sending) && op.action === 'setBoard' && last.action === 'setBoard' && last.key === op.key) {
      Outbox.items[Outbox.items.length - 1] = op;
    } else {
      Outbox.items.push(op);
    }
    Outbox.save();
  },

  /* Sends everything in order, in batches. cb(err) — err means "try later". */
  flush: function (cb) {
    if (Outbox.busy) { cb(null); return; }
    if (!Outbox.items.length) { cb(null); return; }
    Outbox.busy = true;
    var batch = Outbox.items.slice(0, Outbox.batchSize);
    Outbox.sending = batch.length;
    Api.request('ops', { ops: JSON.stringify(batch) }, function (err) {
      Outbox.busy = false;
      if (err) { cb(err); return; }
      Outbox.items.splice(0, batch.length);
      Outbox.save();
      if (Outbox.items.length) { Outbox.flush(cb); } else { cb(null); }
    });
  }
};

var Sync = {
  state: null,
  lastOk: 0,
  offline: false,
  lastErr: '',
  timer: null,
  pushTimer: null,
  listeners: [],
  modeFn: function () { return 'active'; },     // main.js supplies the real one

  pollIntervalMs: function (mode) {
    var s = CONFIG.SYNC;
    return { active: s.ACTIVE_MS, idle: s.IDLE_MS, art: s.ART_MS, sleep: s.SLEEP_MS, nightsleep: s.NIGHT_MS, phone: s.ACTIVE_MS }[mode] || s.ACTIVE_MS;
  },

  /* Server copy + changes this device hasn't sent yet. */
  merge: function (local, remote, pending) {
    var s = JSON.parse(JSON.stringify(remote)), now = nowIso();
    for (var i = 0; i < pending.length; i++) { s = applyOp(s, pending[i], now).state; }
    s.rev = remote.rev;
    return s;
  },

  onChange: function (fn) { Sync.listeners.push(fn); },
  notify_: function () { for (var i = 0; i < Sync.listeners.length; i++) { Sync.listeners[i](Sync.state); } },

  init: function () {
    Api.load();
    Outbox.load();
    Sync.state = store.get('boardState', null) || emptyState();
  },

  /* A change made on this device: show it now, send it soon. */
  apply: function (op) {
    var r = applyOp(Sync.state, op, nowIso());
    if (!r.changed) { return r; }
    Sync.state = r.state;
    store.set('boardState', Sync.state);
    Outbox.enqueue(op);
    Sync.notify_();
    clearTimeout(Sync.pushTimer);
    Sync.pushTimer = setTimeout(Sync.syncNow, CONFIG.SYNC.PUSH_DELAY_MS);
    return r;
  },

  /* Send pending changes, then pull the latest board. */
  syncNow: function () {
    clearTimeout(Sync.timer);
    if (!Api.isConfigured()) { return; }
    Outbox.flush(function (err) {
      if (err) { Sync.done_(false, err); return; }
      Api.request('state', {}, function (e2, data) {
        if (e2) { Sync.done_(false, e2); return; }
        Sync.state = Sync.merge(Sync.state, data.state, Outbox.items);
        store.set('boardState', Sync.state);
        Sync.done_(true);
        Sync.notify_();
      });
    });
  },

  done_: function (ok, err) {
    Sync.offline = !ok;
    Sync.lastErr = ok ? '' : String((err && err.message) || err || '');
    if (ok) { Sync.lastOk = Date.now(); }
    Sync.renderStatus();
    var wait = ok ? Sync.pollIntervalMs(Sync.modeFn()) : Math.min(Sync.pollIntervalMs(Sync.modeFn()), 2 * 60 * 1000);
    Sync.timer = setTimeout(Sync.syncNow, wait);
  },

  statusText: function () {
    if (!Api.isConfigured()) { return 'Not connected yet'; }
    if (Sync.offline) {
      var why = Sync.whyText_(Sync.lastErr);
      if (why) { return 'Offline — ' + why + '. Tap to retry'; }
      return Outbox.items.length ? 'Offline — saved on this iPad' : 'Offline — will retry';
    }
    if (!Sync.lastOk) { return 'Connecting…'; }
    var min = Math.floor((Date.now() - Sync.lastOk) / 60000);
    return min < 1 ? 'Synced just now' : 'Synced ' + min + ' min ago';
  },
  /* Plain words for why the last sync failed ('' when unknown). */
  whyText_: function (e) {
    e = String(e || '');
    if (!e) { return ''; }
    if (e === 'network') { return 'no connection'; }
    if (e === 'timeout') { return 'timed out'; }
    if (e === 'HTTP 0') { return 'can\u2019t reach Google'; }
    if (/^HTTP /.test(e)) { return 'Google error (' + e + ')'; }
    if (/JSON|token|Unexpected/i.test(e)) { return 'Google sent a web page, not data'; }
    return 'Google says: ' + e.substr(0, 60);
  },
  renderStatus: function () {
    var el = document.getElementById('syncStatus');
    if (el) { el.textContent = Sync.statusText(); el.className = Sync.offline ? 'offline' : ''; }
  }
};

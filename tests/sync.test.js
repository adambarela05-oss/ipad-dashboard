/* Sync engine (js/api.js): outbox, merge, poll timing, setup link */

function fakeServer(failOnCall) {
  var srv = { calls: [], n: 0 };
  Api.transport = function (method, url, body, cb) {
    srv.n++;
    var parsed = body ? JSON.parse(body) : null;
    srv.calls.push({ method: method, url: url, body: parsed });
    if (failOnCall && srv.n === failOnCall) { cb(new Error('network')); return; }
    var results = [];
    var ops = parsed && parsed.ops ? JSON.parse(parsed.ops) : [];
    for (var i = 0; i < ops.length; i++) { results.push({ changed: true }); }
    cb(null, { ok: true, rev: srv.n, results: results });
  };
  return srv;
}

function freshOutbox(batch) {
  try { window.localStorage.clear(); } catch (e) { }
  Api.url = 'https://example.test/exec'; Api.key = 'k';
  Outbox.batchSize = batch || 20;
  Outbox.load();
}

test('outbox survives reload and resends in order', function () {
  freshOutbox(1);
  Outbox.enqueue({ action: 'addTask', id: 'a', text: 'one' });
  Outbox.enqueue({ action: 'addTask', id: 'b', text: 'two' });
  Outbox.enqueue({ action: 'addTask', id: 'c', text: 'three' });
  Outbox.items = [];                // simulate a reload...
  Outbox.load();                    // ...items come back from storage
  eq(Outbox.items.length, 3);
  var srv = fakeServer(2);          // 2nd request fails
  var err = null;
  Outbox.flush(function (e) { err = e; });
  eq(srv.calls.length, 2);
  eq(JSON.parse(srv.calls[0].body.ops)[0].id, 'a');
  eq(JSON.parse(srv.calls[1].body.ops)[0].id, 'b');
  ok(err, 'flush reports the network error');
  eq([Outbox.items[0].id, Outbox.items[1].id], ['b', 'c']);
  Outbox.items = []; Outbox.load();
  eq(Outbox.items.length, 2, 'still saved after reload');
});

test('outbox sends writes as POST with key, batched', function () {
  freshOutbox(20);
  Outbox.enqueue({ action: 'completeTask', id: 'a', done: true });
  Outbox.enqueue({ action: 'deleteTask', id: 'b' });
  var srv = fakeServer();
  Outbox.flush(function () { });
  eq(srv.calls.length, 1);
  eq(srv.calls[0].method, 'POST');
  eq([srv.calls[0].body.action, srv.calls[0].body.key], ['ops', 'k']);
  eq(JSON.parse(srv.calls[0].body.ops).length, 2);
  eq(Outbox.items.length, 0);
});

test('typing in a note sends only the latest text', function () {
  freshOutbox(20);
  Outbox.enqueue({ action: 'setBoard', key: 'brainDump', value: 'h' });
  Outbox.enqueue({ action: 'setBoard', key: 'brainDump', value: 'hi' });
  Outbox.enqueue({ action: 'setBoard', key: 'brainDump', value: 'hi!' });
  eq(Outbox.items.length, 1);
  eq(Outbox.items[0].value, 'hi!');
});

test('text typed while a save is on its way is not lost', function () {
  freshOutbox(20);
  var sent = [], reply = null;
  Api.transport = function (method, url, body, cb) { sent.push(JSON.parse(JSON.parse(body).ops)); reply = cb; };
  Outbox.enqueue({ action: 'setBoard', key: 'brainDump', value: 'buy' });
  Outbox.flush(function () { });
  Outbox.enqueue({ action: 'setBoard', key: 'brainDump', value: 'buy sleeves' });   // still typing
  reply(null, { ok: true, results: [] });
  eq(sent.length, 2);
  eq(sent[1][0].value, 'buy sleeves');
  reply(null, { ok: true, results: [] });
  eq(Outbox.items.length, 0);
});

test('merge keeps tasks added on both sides', function () {
  var remote = applyOp(emptyState(), { action: 'addTask', id: 'A', text: 'from phone' }, NOW).state;
  var merged = Sync.merge(emptyState(), remote, [{ action: 'addTask', id: 'B', text: 'from ipad' }]);
  eq([merged.tasks[0].id, merged.tasks[1].id], ['A', 'B']);
});

test('merge: unsent focus edit wins over the server copy', function () {
  var remote = applyOp(emptyState(), { action: 'setBoard', key: 'focus', value: 'old' }, NOW).state;
  var merged = Sync.merge(emptyState(), remote, [{ action: 'setBoard', key: 'focus', value: 'new' }]);
  eq(merged.board.focus, 'new');
});

test('merge with nothing pending is the server copy', function () {
  var remote = applyOp(emptyState(), { action: 'addTask', id: 'A', text: 'x' }, NOW).state;
  eq(JSON.stringify(Sync.merge(emptyState(), remote, [])), JSON.stringify(remote));
});

test('pollIntervalMs per mode', function () {
  eq([Sync.pollIntervalMs('active'), Sync.pollIntervalMs('idle'), Sync.pollIntervalMs('art'),
      Sync.pollIntervalMs('sleep'), Sync.pollIntervalMs('nightsleep')], [60000, 60000, 60000, 120000, 300000]);
});

test('setup link is read from the address', function () {
  eq(parseSetupHash('#setup&u=' + encodeURIComponent('https://script.google.com/macros/s/X/exec') + '&k=abc123'),
     { url: 'https://script.google.com/macros/s/X/exec', key: 'abc123' });
  eq(parseSetupHash('#other'), null);
  eq(parseSetupHash(''), null);
  eq(parseSetupHash('#setup&u=http%3A%2F%2Fevil.test&k=x'), null, 'only https Google script URLs');
});

test('detectMode: phone-sized screens get the phone view', function () {
  eq(detectMode(390), 'phone');
  eq(detectMode(600), 'phone');
  eq(detectMode(768), 'active');
  eq(detectMode(1024), 'active');
});

test('greeting uses the time of day and the name', function () {
  eq(greeting(new Date(2026, 11, 14, 8, 0), 'Adam'), 'Good morning, Adam');
  eq(greeting(new Date(2026, 11, 14, 13, 0), 'Adam'), 'Good afternoon, Adam');
  eq(greeting(new Date(2026, 11, 14, 18, 0), 'Adam'), 'Good evening, Adam');
  eq(greeting(new Date(2026, 11, 14, 23, 0), 'Adam'), 'Good night, Adam');
  eq(greeting(new Date(2026, 11, 14, 8, 0), ''), 'Good morning');
});

test('offline status says why (network, timeout, HTTP, Google error)', function () {
  freshOutbox();
  Sync.offline = true;
  Sync.lastErr = 'network'; eq(Sync.statusText(), 'Offline — no connection. Tap to retry');
  Sync.lastErr = 'timeout'; eq(Sync.statusText(), 'Offline — timed out. Tap to retry');
  Sync.lastErr = 'HTTP 0'; eq(Sync.statusText(), 'Offline — can\u2019t reach Google. Tap to retry');
  Sync.lastErr = 'HTTP 500'; eq(Sync.statusText(), 'Offline — Google error (HTTP 500). Tap to retry');
  Sync.lastErr = 'bad key'; eq(Sync.statusText(), 'Offline — Google says: bad key. Tap to retry');
  Sync.lastErr = 'Unexpected token < in JSON'; eq(Sync.statusText(), 'Offline — Google sent a web page, not data. Tap to retry');
  Sync.lastErr = ''; eq(Sync.statusText(), 'Offline — will retry');
  Sync.offline = false; Sync.lastErr = '';
});
test('syncNow records the error message', function () {
  freshOutbox();
  Api.transport = function (m, u, b, cb) { cb(new Error('timeout')); };
  Sync.syncNow();
  eq(Sync.lastErr, 'timeout');
  clearTimeout(Sync.timer); Sync.offline = false; Sync.lastErr = '';
});

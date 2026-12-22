/* A phone and an iPad on one fake board: sleep and wake across devices.
   Usage: node tests/shot-pad.js [outdir] */
var fs = require('fs'), path = require('path'), vm = require('vm'), http = require('http');
var chromium = require('playwright').chromium, ROOT = path.join(__dirname, '..'), OUT = process.argv[2] || path.join(__dirname, '_shots');
fs.mkdirSync(OUT, { recursive: true });
var ctx = { console: console }; vm.createContext(ctx);
['backend/Rules.js', 'backend/Logic.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx); });
var state = ctx.applyOp(ctx.emptyState(), { action: 'addTask', id: 'a', text: 'Pay the water bill', day: '2026-12-22' }, '2026-12-22T17:00:00Z').state;
var server = http.createServer(function (q, r) {
  fs.readFile(path.join(ROOT, q.url === '/' ? 'index.html' : decodeURIComponent(q.url.split('?')[0])), function (e, b) {
    r.writeHead(e ? 404 : 200, { 'Content-Type': /\.js$/.test(q.url.split('?')[0]) ? 'application/javascript' : /\/$|html/.test(q.url) ? 'text/html' : 'application/octet-stream' }); r.end(b); });
});
function ok(name, pass, x) { console.log((pass ? 'PASS  ' : 'FAIL  ') + name + (x ? '  ' + x : '')); if (!pass) { process.exitCode = 1; } }
(async function () {
  await new Promise(function (r) { server.listen(0, r); });
  var b = await chromium.launch(), port = server.address().port, errs = [];
  async function device(w, h) {
    var c = await b.newContext({ viewport: { width: w, height: h }, screen: { width: w, height: h }, timezoneId: 'America/Phoenix' });
    await c.route(/^https:/, function (route) {
      var req = route.request(), u = new URL(req.url()), body = req.postData() ? JSON.parse(req.postData()) : {}, a = u.searchParams.get('action') || body.action;
      if (u.host !== 'script.google.com') { return route.abort(); }
      if (a === 'ops') { JSON.parse(body.ops).forEach(function (op) { state = ctx.applyOp(state, op, new Date().toISOString()).state; }); }
      route.fulfill({ contentType: 'application/json', body: JSON.stringify(a === 'calendar' ? { ok: true, events: [] } : { ok: true, rev: state.rev, state: state, results: [] }) });
    });
    var p = await c.newPage(); p.on('pageerror', function (e) { errs.push(e.message); });
    await p.clock.setFixedTime(new Date('2026-12-22T20:00:00-07:00'));
    await p.addInitScript(function () { localStorage.setItem('dash.api', JSON.stringify({ url: 'https://script.google.com/macros/s/x/exec', key: 'k' })); });
    await p.goto('http://localhost:' + port + '/'); await p.waitForTimeout(1200); return p;
  }
  var pad = await device(1024, 768), phone = await device(390, 844);
  async function at(t) { for (var p of [pad, phone]) { await p.clock.setFixedTime(new Date('2026-12-' + t + ':00-07:00')); await p.evaluate(function () { tick(); }); } await pad.waitForTimeout(200); }
  async function sync() { await phone.waitForTimeout(2200); await pad.evaluate(function () { Sync.syncNow(); }); await pad.waitForTimeout(500); }
  function asleep() { return pad.evaluate(function () { return Brightness.sleeping && getComputedStyle($('app')).display === 'none' && $('night').style.opacity === '1'; }); }
  function label() { return phone.textContent('#padBtn'); }
  await phone.screenshot({ path: path.join(OUT, 'pad-phone.png') });
  ok('evening: awake', !(await asleep()) && /Sleep/.test(await label()));
  await phone.click('#padBtn'); await phone.waitForTimeout(300); await phone.screenshot({ path: path.join(OUT, 'pad-phone-slept.png') }); await sync();
  ok('phone puts the iPad to sleep', await asleep() && /Wake/.test(await label()), await label());
  await pad.screenshot({ path: path.join(OUT, 'pad-asleep.png') });
  ok('it stays hidden from the lists', await phone.locator('text=/sleep \\d+/').count() === 0 && await pad.evaluate(function () { return !/sleep \d/.test($('app').textContent); }));
  await phone.click('#padBtn'); await sync(); ok('phone wakes it', !(await asleep()));
  await phone.click('#padBtn'); await sync(); await pad.mouse.click(500, 400); await pad.waitForTimeout(2500);
  ok('a tap on the iPad wakes it', !(await asleep())); await phone.evaluate(function () { Sync.syncNow(); }); await phone.waitForTimeout(500); ok('and the phone knows', /Sleep/.test(await label()));
  await at('22T23:05'); ok('11 PM: sleeps by itself', await asleep() && /Wake/.test(await label()));
  await pad.mouse.click(500, 400); await pad.waitForTimeout(200); ok('night tap: a peek', !(await asleep()));
  await at('22T23:08'); ok('and back to sleep', await asleep());
  await phone.click('#padBtn'); await sync(); ok('phone wakes it at night', !(await asleep()));
  await at('23T00:15'); ok('for an hour', await asleep());
  await at('23T07:01'); ok('morning: awake', !(await asleep()) && /Sleep/.test(await label()));
  await pad.screenshot({ path: path.join(OUT, 'pad-morning.png') });
  await phone.locator('#timesGo').scrollIntoViewIfNeeded(); await phone.screenshot({ path: path.join(OUT, 'times-card.png') });
  await phone.click('#timesGo'); await phone.waitForTimeout(200); await phone.screenshot({ path: path.join(OUT, 'times-sheet.png') });
  await phone.fill('#t-bed', '21:00'); await phone.click('#timesSave'); await sync();
  ok('new times show on the phone', /9 PM to 7 AM/.test(await phone.textContent('#timesNow')), await phone.textContent('#timesNow'));
  await at('23T21:05'); ok('and the iPad follows them', await asleep());
  await phone.locator('#installGo').scrollIntoViewIfNeeded(); ok('hidden from the lists too', await phone.locator('text=/times \\d+/').count() === 0);
  ok('no page errors', !errs.length, errs.join());
  await b.close(); server.close();
})();

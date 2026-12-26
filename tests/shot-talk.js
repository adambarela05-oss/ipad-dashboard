/* Talks to the buddy in a real browser with a fake Google backend: checks the
   main sentences, confirm, undo and working without internet. Saves pictures.
   Usage: node tests/shot-talk.js [--out dir]   Exit code 0 only when all is well. */
var http = require('http'), fs = require('fs'), path = require('path'), vm = require('vm'), chromium = require('playwright').chromium;
var ROOT = path.join(__dirname, '..'), i = process.argv.indexOf('--out'), OUT = i > -1 ? process.argv[i + 1] : path.join(__dirname, '_shots');
fs.mkdirSync(OUT, { recursive: true });
var ctx = {}; vm.createContext(ctx);
['backend/Rules.js', 'backend/Logic.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx); });
var NOW = '2026-12-26T10:00:00-07:00';
function seed() {
  var s = ctx.emptyState();
  [{ id: 'a', text: 'Pack orders', day: '2026-12-26' }, { id: 'b', text: 'Tucson trip', due: '2026-12-28T16:00:00Z' }, { id: 'c', text: 'Call mom', due: '2026-12-27T01:00:00Z' },
    { id: 'd', text: 'Call the bank', day: '2026-12-26' }, { id: 'e', text: 'Print stickers' }].forEach(function (o) { o.action = 'addTask'; s = ctx.applyOp(s, o, new Date(NOW).toISOString()).state; });
  return s;
}
var EVENTS = [{ id: 'g', title: 'Haircut', start: '2026-12-26T21:00:00Z', end: '2026-12-26T22:00:00Z', allDay: false, hex: '#6FA3C7', group: '', taskId: '', routineId: '', stack: '' }];
var bad = 0;
function check(name, ok, got) { console.log((ok ? 'ok    ' : 'FAIL  ') + name + (ok ? '' : ' -> ' + got)); if (!ok) { bad++; } }
var server = http.createServer(function (q, r) { fs.readFile(path.join(ROOT, q.url.split('?')[0] === '/' ? 'index.html' : q.url.split('?')[0]), function (e, b) {
  var t = { '.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json' }; r.writeHead(e ? 404 : 200, { 'Content-Type': t[path.extname(q.url.split('?')[0]) || '.html'] || 'application/octet-stream' }); r.end(b); }); });
(async function () {
  await new Promise(function (r) { server.listen(0, r); });
  var b = await chromium.launch(), port = server.address().port, sizes = [['ipad', 1024, 768], ['phone', 390, 844]];
  for (var n = 0; n < 2; n++) {
    var state = seed(), down = false, vp = { width: sizes[n][1], height: sizes[n][2] };
    var c = await b.newContext({ viewport: vp, screen: vp, timezoneId: 'America/Phoenix' });
    await c.route(/^https:/, function (route) {
      var u = new URL(route.request().url());
      if (down || u.host !== 'script.google.com') { return route.abort(); }
      var body = route.request().postData() ? JSON.parse(route.request().postData()) : {}, a = u.searchParams.get('action') || body.action;
      if (a === 'ops') { JSON.parse(body.ops).forEach(function (op) { state = ctx.applyOp(state, op, new Date(NOW).toISOString()).state; }); }
      return route.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': '*' }, contentType: 'application/json', body: JSON.stringify(a === 'calendar' ? { ok: true, events: EVENTS } : { ok: true, rev: state.rev, state: state }) });
    });
    var p = await c.newPage(), errs = [];
    p.on('pageerror', function (e) { errs.push(e.message); });
    await p.clock.install({ time: new Date(NOW) });
    await p.goto('http://localhost:' + port + '/#setup&u=' + encodeURIComponent('https://script.google.com/macros/s/x/exec') + '&k=k');
    await p.clock.runFor(3000); await p.waitForTimeout(400); await p.clock.runFor(1000);
    async function tell(t) { await p.fill('#talkText', t); await p.press('#talkText', 'Enter'); await p.waitForTimeout(30); return p.textContent('#talkSay'); }
    async function task(text) { return p.evaluate(function (x) { return Sync.state.tasks.filter(function (t) { return t.text === x; })[0]; }, text); }
    var shot = function (x) { return p.screenshot({ path: path.join(OUT, sizes[n][0] + '-' + x + '.png') }); }, r, t;
    await shot('board');
    await p.click('#talkBtn'); await shot('open');
    r = await tell('Add dentist tomorrow at 2pm'); t = await task('Dentist');
    check('add event', t && t.due === '2026-12-27T21:00:00.000Z' && /tomorrow at 2:00 PM/.test(r), r); await p.waitForTimeout(150); await shot('added');
    r = await tell('Add buy top loaders to my to-do list'); t = await task('Buy top loaders'); check('add to-do', t && !t.day && !t.due, r);
    r = await tell('Mark pack orders as done'); t = await task('Pack orders'); check('complete', t.done, r);
    r = await tell('undo'); t = await task('Pack orders'); check('undo complete', !t.done, r);
    r = await tell('What do I have today?'); var l = await p.textContent('#talkList'); check('today', /Pack orders/.test(l) && /Haircut/.test(l) && /Call mom/.test(l) && !/Dentist/.test(l), l); await shot('today');
    r = await tell('Move my Tucson trip to Saturday'); t = await task('Tucson trip'); check('move asks first', /\?$/.test(r) && t.due === '2026-12-28T16:00:00.000Z', r); await shot('confirm');
    r = await tell('no'); t = await task('Tucson trip'); check('no leaves it', t.due === '2026-12-28T16:00:00.000Z', r);
    await tell('Move my Tucson trip to Saturday'); await p.click('#talkBtns .btnMain'); t = await task('Tucson trip'); check('yes moves it, same time', t.due === '2027-01-02T16:00:00.000Z', t.due);
    r = await tell('delete print stickers'); t = await task('Print stickers'); check('delete asks first', !!t && /Delete/.test(r), r); await tell('yes'); check('deleted', !(await task('Print stickers')), '');
    await tell('undo'); check('undo delete', !!(await task('Print stickers')), '');
    r = await tell('finish call'); check('asks which one', r === 'Which one?' && await p.locator('#talkBtns button').count() === 2, r); await shot('which');
    r = await tell('move haircut to monday'); check('Google event is explained', /Google Calendar/.test(r), r);
    r = await tell('<img src=x onerror=alert(1)>'); check('odd text is only text', await p.locator('#talkSheet img').count() === 0, r);
    down = true; await tell('Add milk to my list'); await p.clock.runFor(4000); await p.waitForTimeout(200);
    check('works offline', !!(await task('Milk')), ''); check('and waits to send', await p.evaluate(function () { return Outbox.items.length; }) > 0, '');
    down = false; await p.evaluate(function () { Sync.syncNow(); }); await p.waitForTimeout(400);
    check('sent once back online', state.tasks.filter(function (x) { return x.text === 'Milk'; }).length === 1, JSON.stringify(state.tasks));
    await p.click('#talkClose'); check('closes', !(await p.isVisible('#talkSheet')), ''); await shot('after');
    check('no page errors', !errs.length, errs.join('; '));
    await c.close();
  }
  await b.close(); server.close(); console.log(bad ? bad + ' FAILED' : 'ALL OK'); process.exit(bad ? 1 : 0);
})();

/* Screenshots of the board with a fake Google backend (no network needed).
   Usage: node tests/shot.js [--now 2026-12-14T10:00] [--out dir] [--interact] [--stack] [--month] [--oldscript]
   Serves the repo on localhost, fakes the Apps Script API by applying ops with
   backend/Logic.js, and saves ipad.png (1024x768) and phone.png (390x844).
   Prints page errors and, with --interact, the result of each interaction check. */
var http = require('http'), fs = require('fs'), path = require('path'), vm = require('vm');
var chromium = require('playwright').chromium;
var ROOT = path.join(__dirname, '..');
function arg(name, dflt) { var i = process.argv.indexOf(name); return i > -1 ? process.argv[i + 1] : dflt; }
var NOW = arg('--now', '2026-12-14T10:00'), OUT = arg('--out', path.join(__dirname, '_shots'));
var INTERACT = process.argv.indexOf('--interact') > -1, STACK = process.argv.indexOf('--stack') > -1;
var MONTH = process.argv.indexOf('--month') > -1, OLDSCRIPT = process.argv.indexOf('--oldscript') > -1;
fs.mkdirSync(OUT, { recursive: true });

/* shared board logic, as the real backend runs it */
var ctx = { console: console };
vm.createContext(ctx);
['backend/Rules.js', 'backend/Logic.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx); });

function local(dayOffset, h, m) {   // Arizona is UTC-7 all year
  var y = +NOW.substr(0, 4), mo = +NOW.substr(5, 2) - 1, d = +NOW.substr(8, 2);
  return new Date(Date.UTC(y, mo, d + dayOffset, h + 7, m || 0)).toISOString();
}
function dayKey(off) { return local(off, 5).substr(0, 10); }   // 5 AM Arizona = noon UTC, same date

function seed() {
  var s = ctx.emptyState(), now = new Date(NOW + ':00-07:00').toISOString();
  s.board.focus = 'Call the pharmacy';
  var ops = [
    { action: 'addTask', id: 't1', text: 'Take meds', due: local(0, 15) },
    { action: 'addTask', id: 't2', text: 'Return the library book before they charge the late fee again this month please', day: dayKey(0) },
    { action: 'addTask', id: 't3', text: 'Walk Ben', day: dayKey(0) },
    { action: 'addTask', id: 't4', text: 'Pay the water bill', day: dayKey(0) },
    { action: 'addTask', id: 't5', text: 'Buy dog food', day: dayKey(0) },
    { action: 'addTask', id: 't6', text: 'Email the landlord', day: dayKey(-2) },
    { action: 'addTask', id: 't7', text: 'Groceries' },
    { action: 'addTask', id: 't8', text: 'Fix the bike tire' },
    { action: 'addTask', id: 't10', text: 'Look into whether the car registration renewal can be done online or needs an office visit' },
    { action: 'addTask', id: 't9', text: 'Dentist appointment', due: local(2, 10) },
    { action: 'completeTask', id: 't5', done: true }
  ];
  if (STACK) {
    ops.push({ action: 'addTask', id: 's-wk-1-x', text: 'Take meds & vitamins', due: local(0, 8, 30), source: 'routine', stack: 'morning', step: 1, group: 'health' });
    ops.push({ action: 'addTask', id: 's-wk-2-x', text: 'Review the board', due: local(0, 8, 30), source: 'routine', stack: 'morning', step: 2, auto: 'touch', group: 'routine' });
    ops.push({ action: 'addTask', id: 's-wk-3-x', text: 'Review overdraft reports', due: local(0, 8, 30), source: 'routine', stack: 'morning', step: 3, group: 'routine' });
    ops.push({ action: 'addTask', id: 'soon', text: 'Team call', due: local(0, 8, 31) });
  }
  ops.forEach(function (op) { s = ctx.applyOp(s, op, now).state; });
  return s;
}
var EVENTS = [
  { id: 'e1', title: '🗑️ Take out the trash', start: local(1, 19), end: local(1, 19, 15), allDay: false, hex: '#D9C26A', group: 'routine', taskId: '', routineId: 'r-trash', stack: '' },
  { id: 'e2', title: 'Mom visiting', start: dayKey(3), end: dayKey(5), allDay: true, hex: '#6FA3C7', group: '', taskId: '', routineId: '', stack: '' },
  { id: 'e3', title: 'Haircut', start: local(4, 14), end: local(4, 15), allDay: false, hex: '#6FA3C7', group: '', taskId: '', routineId: '', stack: '' },
  { id: 'e4', title: 'Dinner with Sam', start: local(30, 18), end: local(30, 20), allDay: false, hex: '#6FA3C7', group: '', taskId: '', routineId: '', stack: '' }
];

var server = http.createServer(function (req, res) {
  var p = decodeURIComponent(req.url.split('?')[0]);
  var f = path.join(ROOT, p === '/' ? 'index.html' : p);
  fs.readFile(f, function (err, buf) {
    if (err) { res.writeHead(404); res.end(); return; }
    var types = { '.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json', '.woff2': 'font/woff2' };
    res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' });
    res.end(buf);
  });
});

(async function () {
  await new Promise(function (r) { server.listen(0, r); });
  var port = server.address().port, browser = await chromium.launch(), failApi = false;
  var sizes = [['ipad', { width: 1024, height: 768 }], ['phone', { width: 390, height: 844 }]];
  for (var n = 0; n < sizes.length; n++) {
    var state = seed();
    var context = await browser.newContext({ viewport: sizes[n][1], screen: sizes[n][1], timezoneId: 'America/Phoenix', deviceScaleFactor: 1, hasTouch: false });
    await context.route(/script\.google\.com/, function (route) {
      if (failApi) { return route.abort(); }
      var req = route.request(), u = new URL(req.url()), body = req.postData() ? JSON.parse(req.postData()) : {};
      var action = u.searchParams.get('action') || body.action, out;
      if (action === 'ops') {
        var ops = JSON.parse(body.ops), results = [];
        ops.forEach(function (op) { var r = ctx.applyOp(state, op, new Date().toISOString()); state = r.state; results.push({ changed: r.changed }); });
        out = { ok: true, rev: state.rev, results: results };
      } else if (action === 'calendar') {
        var from = u.searchParams.get('from'), days = +u.searchParams.get('days') || 7;
        var lo = from || dayKey(0), hi = new Date(Date.UTC(+lo.substr(0, 4), +lo.substr(5, 2) - 1, +lo.substr(8, 2) + days)).toISOString().substr(0, 10);
        if (OLDSCRIPT) { lo = dayKey(0); hi = dayKey(Math.min(days, 31)); }
        out = { ok: true, from: OLDSCRIPT ? undefined : lo, events: EVENTS.filter(function (e) { var k = String(e.start).substr(0, 10); return k >= lo && k < hi; }) };
      }
      else { out = { ok: true, rev: state.rev, state: state }; }
      route.fulfill({ contentType: 'application/json', body: JSON.stringify(out) });
    });
    await context.route(/weather\.gov|artic\.edu|clevelandart|metmuseum|nasa\.gov/, function (r) { r.abort(); });
    var page = await context.newPage(), errors = [];
    page.on('pageerror', function (e) { errors.push(e.message); });
    await page.clock.setFixedTime(new Date(NOW + ':00-07:00'));
    await page.addInitScript(function () { localStorage.setItem('dash.api', JSON.stringify({ url: 'https://script.google.com/macros/s/x/exec', key: 'k' })); });
    await page.goto('http://localhost:' + port + '/index.html');
    await page.waitForTimeout(2000);
    await page.evaluate(function () { return document.fonts.ready; });
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT, sizes[n][0] + '.png') });
    console.log(sizes[n][0], 'errors:', JSON.stringify(errors));
    if (process.env.SHOT_DEBUG) { console.log(await page.evaluate(function () { return ['heroText', 'focusLead', 'todoLabel', 'app'].map(function (id) { var e = document.getElementById(id), c = getComputedStyle(e), r = e.getBoundingClientRect(); return id + ' ' + [c.color, c.opacity, r.y, r.height].join(' | '); }).join('\n') + ' html=' + document.documentElement.className; })); }
    if (MONTH) {
      await page.click('#monthBtn'); await page.waitForTimeout(600);
      await page.screenshot({ path: path.join(OUT, 'month-' + sizes[n][0] + '.png') });
      console.log(sizes[n][0], 'month note:', JSON.stringify(await page.textContent('#monthNote')));
      await page.click('#monthClose');
    }
    if (INTERACT && sizes[n][0] === 'phone') { await require('./shot-phone.js')(page, OUT); }
    if (INTERACT && sizes[n][0] === 'ipad') { await require('./shot-interact.js')(page, OUT, function (v) { failApi = v; }, STACK); }
    await context.close();
  }
  await browser.close(); server.close();
})();

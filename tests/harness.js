/* Minimal ES5 test harness. Results are written into #results as
   "ALL PASS <n>" or "FAILURES <k>" followed by one line per failure. */
var __tests = [];
var __loadErrors = [];

window.onerror = function (msg, src, line) {
  __loadErrors.push('LOAD ERROR ' + msg + ' (' + src + ':' + line + ')');
};

function test(name, fn) { __tests.push([name, fn]); }

function eq(actual, expected, msg) {
  var a = JSON.stringify(actual), b = JSON.stringify(expected);
  if (a !== b) { throw new Error((msg ? msg + ': ' : '') + 'expected ' + b + ' got ' + a); }
}

function ok(value, msg) {
  if (!value) { throw new Error(msg || 'expected truthy'); }
}

function runTests() {
  var fails = [], i;
  for (i = 0; i < __tests.length; i++) {
    try { __tests[i][1](); } catch (e) { fails.push(__tests[i][0] + ' -> ' + e.message); }
  }
  fails = __loadErrors.concat(fails);
  var out = fails.length ? 'FAILURES ' + fails.length + '\n' + fails.join('\n') : 'ALL PASS ' + __tests.length;
  document.getElementById('results').textContent = out;
}

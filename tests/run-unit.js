/* Runs tests/unit.html in headless Chromium (Playwright) and prints the result.
   Exit code 0 only when the page reports "ALL PASS". Usage: node tests/run-unit.js */
var path = require('path');
var chromium = require('playwright').chromium;
(async function () {
  var browser = await chromium.launch({ args: ['--allow-file-access-from-files'] });
  var page = await browser.newPage();
  await page.goto('file://' + path.join(__dirname, 'unit.html'));
  await page.waitForFunction(function () { return document.getElementById('results').textContent !== 'running'; }, null, { timeout: 15000 });
  var out = await page.textContent('#results');
  console.log(out);
  await browser.close();
  process.exit(/^ALL PASS/.test(out) ? 0 : 1);
})();

/* Phone app checks for shot.js --interact: tabs, add sheet, Home Screen steps. */
var path = require('path');
module.exports = async function (page, OUT) {
  function ok(name, pass, extra) { console.log((pass ? 'PASS  ' : 'FAIL  ') + name + (extra ? '  ' + extra : '')); }
  function vis(sel) { return page.isVisible(sel); }
  async function shot(name) { await page.waitForTimeout(350); await page.screenshot({ path: path.join(OUT, 'phone-' + name + '.png') }); }
  async function on() { return page.evaluate(function () { return document.querySelector('.tab.on').id; }); }
  await page.evaluate(function () { window.scrollTo(0, 9999); }); await shot('end');
  ok('nothing is wider than the screen', await page.evaluate(function () { return document.documentElement.scrollWidth <= window.innerWidth; }));
  var last = await page.evaluate(function () { return $('foot').getBoundingClientRect().bottom <= $('tabs').getBoundingClientRect().top - 20; });
  ok('the last line clears the bottom bar', last);
  await page.click('#tab-cal'); ok('Calendar tab', await vis('#monthGrid') && await on() === 'tab-cal'); await shot('calendar');
  await page.click('#tab-add'); ok('+ works from the calendar', await vis('#addSheet')); await page.click('#addCancel');
  await page.click('#tab-notes'); ok('Notes tab', await vis('#brainDump') && !(await vis('#monthGrid')) && await on() === 'tab-notes'); await shot('notes');
  await page.fill('#brainDump', 'an idea');
  await page.click('#tab-focus'); ok('Focus tab', await vis('#stFocus') && !(await vis('#brainDump')) && await on() === 'tab-focus'); await shot('focus');
  await page.click('#tab-today'); ok('Today tab', !(await vis('#stFocus')) && await on() === 'tab-today');
  ok('notes were kept', await page.evaluate(function () { return Sync.state.board.brainDump; }) === 'an idea');
  await page.click('#tab-add'); await page.fill('#addText', 'Buy card sleeves'); await shot('add');
  await page.click('#addDays >> text=Tomorrow'); await page.click('#addTimes >> text=6 PM'); await page.click('#addSave');
  var due = await page.evaluate(function () { var t = Sync.state.tasks.filter(function (x) { return x.text === 'Buy card sleeves'; })[0]; return t && new Date(t.due).toString().substr(0, 21); });
  ok('add: tomorrow at 6 PM', /18:00$/.test(due || ''), due);
  await page.click('#tab-add'); await page.click('#addDays >> text=Pick day'); ok('Pick day shows every day', await page.locator('#addDays button').count() === 8);
  await page.click('#addTimes >> text=Pick'); ok('Pick shows the clock', await vis('#addTime')); await shot('add-pick'); await page.click('#addCancel');
  var first = await page.textContent('.topCard .tt'); await page.click('.topCard'); await page.waitForTimeout(1200);
  ok('checking off a Top 3 card brings the next', await page.textContent('.topCard .tt') !== first);
  await page.click('#installGo'); ok('Home Screen steps carry the setup link', /^#setup&u=.+&k=k$/.test(await page.evaluate(function () { return location.hash; }))); await shot('install');
  await page.click('#installClose'); ok('closing the steps cleans the address', await page.evaluate(function () { return location.hash; }) === '');
};

/* Interaction checks for tests/shot.js --interact (iPad page).
   Prints PASS/FAIL per check; saves interact-*.png screenshots. */
var path = require('path');
module.exports = async function (page, out, setFailApi, stack) {
  function report(name, ok, extra) { console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (extra ? '  ' + extra : '')); }
  // "+N more" and the To do strip stay inside the screen
  var fit = await page.evaluate(function () {
    var col = document.querySelector('#week .col.today'), more = col.querySelector('.more');
    var cr = col.getBoundingClientRect(), mr = more ? more.getBoundingClientRect() : null;
    return { moreInside: !!mr && mr.bottom <= cr.bottom + 1, todoH: document.getElementById('todoRow').getBoundingClientRect().height };
  });
  report('+N more is visible inside the column', fit.moreInside);
  report('long To do chip stays two lines', fit.todoH < 80, 'todo row ' + fit.todoH + 'px');
  if (stack) {
    // OK dismisses the warning for good
    await page.click('#bandOk');
    await page.waitForTimeout(200);
    report('OK dismisses the warning for that item', !/Take meds/.test(await page.textContent('#bandText')));
    // the next item (Team call 8:31) is within 5 min, so it shows next
    await page.evaluate(function () { Board.renderBands_(new Date()); });
    report('next warning takes its place', /Team call/.test(await page.textContent('#bandText')), await page.textContent('#bandText'));
    // tap the current step (meds) -> Review the board becomes current
    await page.click('#stackBand .step.current');
    await page.waitForTimeout(200);
    report('tapping the current step moves on', /Review the board/.test(await page.textContent('#stackBand .step.current')));
    // touching the board elsewhere checks "Review the board"
    await page.mouse.click(600, 600);
    await page.waitForTimeout(200);
    report('touching the board checks Review the board', /Review overdraft/.test(await page.textContent('#stackBand .step.current')));
    await page.click('#stackBand .step.current');
    await page.waitForTimeout(200);
    report('all done shows Morning done', /Morning done/.test(await page.textContent('#stackBand')));
    await page.screenshot({ path: path.join(out, 'interact-stack.png') });
    return;
  }
  // Top 3: check one off and the next one moves up
  var top = await page.locator('#top3 .topCard').allTextContents();
  report('Top 3 shows three things', top.length === 3, JSON.stringify(top));
  await page.locator('#top3 .topCard').nth(1).click(); await page.waitForTimeout(900);
  var top2 = await page.locator('#top3 .topCard').allTextContents();
  report('checking one off brings up the next', top2.length === 3 && top2.join().indexOf(top[1].substr(1)) < 0, JSON.stringify(top2));
  await page.evaluate(function () { Sync.apply({ action: 'completeTask', id: 't1', done: false }); });
  await page.click('#addBtn'); await page.fill('#addText', 'Renew passport'); await page.click('#addFirst'); await page.click('#addSave'); await page.waitForTimeout(300);
  var top4 = await page.locator('#top3 .topCard').first().textContent();
  report('Make it my #1 puts it first, and keeps the old one', /Renew passport/.test(top4) && await page.evaluate(function () { return Sync.state.tasks.some(function (t) { return t.text === 'Call the pharmacy' && !t.done; }); }), top4);
  await page.evaluate(function () { Sync.apply({ action: 'deleteTask', id: Sync.state.tasks.filter(function (t) { return t.text === 'Call the pharmacy'; })[0].id }); });
  // Month page: this month, next month's event, tap a day for its list
  await page.click('#monthBtn');
  await page.waitForTimeout(500);
  var mt = await page.textContent('#monthTitle');
  report('Month opens on this month', mt === await page.evaluate(function () { var d = new Date(); return MONTHS[d.getMonth()] + ' ' + d.getFullYear(); }), mt);
  report('Month shows the week\'s events', (await page.locator('#monthGrid .mItem', { hasText: 'Haircut' }).count()) === 1);
  await page.screenshot({ path: path.join(out, 'interact-month.png') });
  await page.click('#monthNext');
  await page.waitForTimeout(500);
  report('next month loads its own events', (await page.locator('#monthGrid .mCell:not(.out) .mItem', { hasText: 'Dinner with Sam' }).count()) === 1,
    await page.textContent('#monthTitle') + ' note=' + await page.textContent('#monthNote'));
  await page.screenshot({ path: path.join(out, 'interact-month-next.png') });
  await page.locator('#monthGrid .mCell:not(.out)', { hasText: 'Dinner with Sam' }).click();
  await page.waitForTimeout(300);
  report('tapping a day opens the Day view', /, /.test(await page.textContent('#monthTitle')) && (await page.locator('#calGrid .calBlock', { hasText: 'Dinner with Sam' }).count()) === 1,
    await page.textContent('#monthTitle'));
  await page.click('#monthNext'); await page.waitForTimeout(300);
  report('an empty day says free', /free/.test(await page.textContent('#calTop')), await page.textContent('#monthTitle'));
  await page.click('#monthToday'); await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(out, 'interact-day.png') });
  var line = await page.evaluate(function () {
    var n = document.getElementById('calNow').getBoundingClientRect(), s = document.getElementById('calScroll').getBoundingClientRect();
    return n.top > s.top && n.top < s.bottom;
  });
  report('Day view opens with the now line in sight', line);
  await page.locator('#calGrid .calBlock', { hasText: 'Take meds' }).click(); await page.waitForTimeout(200);
  report('tap checks a task off in the Day view', (await page.locator('#calGrid .calBlock.done', { hasText: 'Take meds' }).count()) === 1);
  await page.locator('#calGrid .calBlock', { hasText: 'Take meds' }).click(); await page.waitForTimeout(200);
  // tap an empty 1 PM slot -> the add sheet knows the day and the time
  var spot = await page.evaluate(function () {
    var c = document.querySelector('#calGrid .calCol'), r = c.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + 13.2 * r.height / 24 };
  });
  await page.mouse.click(spot.x, spot.y); await page.waitForTimeout(300);
  report('tapping an empty time fills in the add sheet', (await page.inputValue('#addTime')) === '13:00' && /Today/.test(await page.textContent('#addDays .on')),
    await page.inputValue('#addTime'));
  await page.fill('#addText', 'oil change'); await page.click('#addSave'); await page.waitForTimeout(300);
  report('the new task lands on the calendar', /1:00 PM/.test(await page.locator('#calGrid .calBlock', { hasText: 'oil change' }).textContent()));
  await page.evaluate(function () { Sync.apply({ action: 'deleteTask', id: Sync.state.tasks.filter(function (t) { return t.text === 'oil change'; })[0].id }); });
  await page.click('#view-week'); await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(out, 'interact-week.png') });
  report('Week shows 7 days', (await page.locator('#calGrid .calCol').count()) === 7, await page.textContent('#monthTitle'));
  await page.locator('#calGrid .calBlock', { hasText: 'Haircut' }).click(); await page.waitForTimeout(300);
  report('tapping something in the Week opens its day', (await page.locator('#calGrid .calCol').count()) === 1 && /Haircut/.test(await page.textContent('#calGrid')),
    await page.textContent('#monthTitle'));
  await page.click('#view-month'); await page.waitForTimeout(200);
  await page.click('#monthClose');
  await page.waitForTimeout(200);
  report('Done closes the calendar', !(await page.isVisible('#monthSheet')));

  // the page put back after the keyboard pushed it up (the light bar at the bottom)
  var top = await page.evaluate(function () {
    document.body.style.overflow = 'visible'; document.body.style.height = '2000px';
    window.scrollTo(0, 120);
    var before = window.pageYOffset;
    document.dispatchEvent(new Event('focusout'));
    return new Promise(function (r) { setTimeout(function () { var a = window.pageYOffset; document.body.style.overflow = ''; document.body.style.height = ''; r([before, a]); }, 400); });
  });
  report('page scrolls back after the keyboard closes', top[0] > 0 && top[1] === 0, JSON.stringify(top));

  async function cardIn(colIndex, text) {
    return page.evaluate(function (a) {
      var col = document.querySelectorAll('#week .col')[a[0]], cards = col ? col.querySelectorAll('.card') : [];
      for (var i = 0; i < cards.length; i++) { if (cards[i].textContent.indexOf(a[1]) > -1) { return cards[i].textContent; } }
      return null;
    }, [colIndex, text]);
  }

  // 1. add "dentist" on Wednesday at 10:00 -> Wednesday column shows it with 10:00 AM
  await page.click('#addBtn');
  await page.fill('#addText', 'dentist checkup');
  await page.click('#addDays .dayChip:nth-child(3)');
  await page.fill('#addTime', '10:00');
  await page.click('#addSave');
  await page.waitForTimeout(300);
  var wed = await cardIn(2, 'dentist checkup');
  report('add sheet puts a timed task on its day', !!wed && wed.indexOf('10:00 AM') > -1, wed);
  await page.screenshot({ path: path.join(out, 'interact-add.png') });

  // 2. tap a Today task -> done
  // (a done task sorts below the open ones, so it may move into "+N more": check the board state)
  function isDone(id) { return page.evaluate(function (i) { for (var k = 0; k < Sync.state.tasks.length; k++) { if (Sync.state.tasks[k].id === i) { return Sync.state.tasks[k].done; } } return null; }, id); }
  await page.click('#week .col.today .card[data-id="t3"]');
  await page.waitForTimeout(300);
  report('tap checks a task off', (await isDone('t3')) === true);
  await page.click('#week .col.today .more');
  await page.waitForTimeout(200);
  var rows = await page.locator('#dayList .dsRow', { hasText: 'Walk Ben' }).count();
  await page.click('#dayList .dsRow:has-text("Walk Ben") .dsBtn >> nth=0');
  await page.waitForTimeout(300);
  report('day sheet lists it and its check button un-checks it', rows === 1 && (await isDone('t3')) === false);
  // × in the day sheet asks first
  var x = '#dayList .dsRow:has-text("Walk Ben") .dsBtn >> nth=1';
  await page.click(x);
  await page.waitForTimeout(200);
  var asked = (await isDone('t3')) !== null && /Delete\?/.test(await page.textContent('#dayList .dsRow:has-text("Walk Ben")'));
  report('day sheet x asks before deleting', asked);
  await page.click('#dayClose');

  // 3. hold a To do chip -> Delete; click it -> gone
  var chip = '#todo .card[data-id="t7"]', box = await page.locator(chip).boundingBox();
  await page.mouse.move(box.x + 20, box.y + 10);
  await page.mouse.down();
  await page.waitForTimeout(750);
  await page.evaluate(function () { Board.delShownAt = 0; });   // as if the hold lasted a long time
  await page.mouse.up();
  await page.waitForTimeout(100);
  var delShown = await page.locator(chip + ' .delBtn').count();
  var stillUndone = await page.evaluate(function (s) { return !/\bdone\b/.test(document.querySelector(s).className); }, chip);
  report('hold shows Delete and does not check the task', delShown === 1 && stillUndone);
  await page.screenshot({ path: path.join(out, 'interact-hold.png') });
  // a slow release and a background sync must not lose the button
  await page.evaluate(function () { Sync.notify_(); });
  report('Delete survives a background sync', (await page.locator(chip + ' .delBtn').count()) === 1);
  await page.click(chip + ' .delBtn');
  await page.waitForTimeout(300);
  report('Delete removes the task', (await page.locator(chip).count()) === 0);

  // 4. a hold that moves (scroll) does not show Delete
  var chip2 = '#todo .card[data-id="t8"]', b2 = await page.locator(chip2).boundingBox();
  await page.mouse.move(b2.x + 20, b2.y + 10);
  await page.mouse.down();
  await page.mouse.move(b2.x + 60, b2.y + 10, { steps: 4 });
  await page.waitForTimeout(750);
  await page.mouse.up();
  report('hold that moves shows no Delete', (await page.locator(chip2 + ' .delBtn').count()) === 0);

  // 5. offline add -> shows at once, syncs when back
  setFailApi(true);
  await page.click('#addBtn');
  await page.fill('#addText', 'offline test');
  await page.click('#addDays .dayChip:nth-child(8)');
  await page.click('#addSave');
  await page.waitForTimeout(2500);
  var shown = await page.locator('#todo .card', { hasText: 'offline test' }).count();
  var status = await page.textContent('#syncStatus');
  report('offline add shows at once and says offline', shown === 1 && /Offline/.test(status), status);
  setFailApi(false);
  await page.evaluate(function () { Sync.syncNow(); });
  await page.waitForTimeout(1500);
  var pending = await page.evaluate(function () { return Outbox.items.length; });
  report('back online: outbox sent', pending === 0 && (await page.locator('#todo .card', { hasText: 'offline test' }).count()) === 1);
};

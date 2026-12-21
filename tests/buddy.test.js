/* Buddy and moving-sun logic (js/buddy.js, js/scene.js). */
test('a timed walk is due from 5 minutes before until an hour after', function () {
  var at = azTime(2026, 12, 15, 17, 0), t = [{ id: 'w', text: 'Walk Ben', due: at.toISOString() }], m = 60000;
  eq(walkDue(t, at.getTime() - 6 * m), null);
  eq(walkDue(t, at.getTime() - 5 * m).id, 'w');
  eq(walkDue(t, at.getTime() + 59 * m).id, 'w');
  eq(walkDue(t, at.getTime() + 60 * m), null);
});
test('done walks, walks with no time and words like sidewalk do not start the walk', function () {
  var at = azTime(2026, 12, 15, 17, 0), n = at.getTime(), d = at.toISOString();
  eq(walkDue([{ text: 'Walk Ben', due: d, done: true }, { text: 'Walk Ben', due: null }, { text: 'Sweep sidewalk', due: d }], n), null);
});
test('outdoor tasks move the board outside, indoor ones do not', function () {
  ok(isOutdoor('Walk Ben') && isOutdoor('Take out the trash') && isOutdoor('Dog park with Ben'));
  ok(!isOutdoor('Take meds') && !isOutdoor('Fix the bike tire') && !isOutdoor('Order trashy novel'));
  var at = azTime(2026, 12, 15, 19, 0), t = [{ id: 'x', text: 'Take out the trash', due: at.toISOString() }];
  eq(outdoorDue(t, at.getTime()).id, 'x'); eq(walkDue(t, at.getTime()), null); eq(outdoorDue(t, at.getTime() - 3600000), null);
});
test('walk beats cheering, cheering beats timers, timers beat night', function () {
  eq(buddyMood({ walk: {}, happy: true }), 'walk');
  eq(buddyMood({ happy: true, timer: { kind: 'focus' } }), 'happy');
  eq(buddyMood({ timer: { kind: 'focus' }, night: true }), 'focus');
  eq(buddyMood({ timer: { kind: 'break' } }), 'sleep');
  eq(buddyMood({ night: true }), 'sleep');
  eq(buddyMood({}), 'calm');
});
test('timer text', function () { eq(timerText(25 * 60000), '25:00'); eq(timerText(61000), '1:01'); eq(timerText(-5), '0:00'); });
test('Dec 15 sunrise and sunset match Green Valley', function () {
  var t = sunTimes(azTime(2026, 12, 15, 12, 0), GV_LAT, GV_LON), r = new Date(t.rise), s = new Date(t.set);
  ok(r.getHours() === 7 && r.getMinutes() > 10 && r.getMinutes() < 30, 'rise ' + r);
  ok(s.getHours() === 17 && s.getMinutes() > 10 && s.getMinutes() < 30, 'set ' + s);
});
test('sun crosses left to right, moon takes over at night', function () {
  var t = sunTimes(azTime(2026, 12, 15, 12, 0), GV_LAT, GV_LON);
  eq(skySpot(t.rise, t).body, 'sun'); eq(skySpot(t.rise, t).p, 0); eq(skySpot(t.set, t).p, 1);
  ok(skySpot((t.rise + t.set) / 2, t).h > 0.99);
  var a = skySpot(t.set + 60000, t), b = skySpot(t.rise - 60000, t);
  eq(a.body, 'moon'); eq(b.body, 'moon'); ok(a.p < 0.01 && b.p > 0.99, a.p + ' ' + b.p);
});
test('text stays readable on the new sky at every sun height', function () {
  for (var e = -30; e <= 85; e += 0.5) {
    var p = scenePalette(e), ink = e >= 0 ? '#22252A' : '#F3F0E9';
    ok(contrastRatio(ink, p.top) >= 4.5, 'e=' + e + ' ' + contrastRatio(ink, p.top));
  }
});

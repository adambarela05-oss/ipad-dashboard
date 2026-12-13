/* Brightness + sleep (js/brightness.js) */
var BR = { day: 100, night: 70 };

test('daytime at 100% has no dimming', function () {
  eq(screenLevel(BR, false, false, 0, 1000), { opacity: 0, sleeping: false });
});

test('night uses the night level', function () {
  eq(screenLevel(BR, true, false, 0, 1000), { opacity: 0.27, sleeping: false });
});

test('a level of 0 means the screen sleeps', function () {
  eq(screenLevel({ day: 100, night: 0 }, true, false, 0, 1000), { opacity: 1, sleeping: true });
});

test('a tap while sleeping peeks at the board for a while, at least 40%', function () {
  eq(screenLevel({ day: 100, night: 0 }, true, false, 5000, 1000), { opacity: 0.54, sleeping: false });
  eq(screenLevel({ day: 100, night: 0 }, true, false, 5000, 6000).sleeping, true);
});

test('Sleep now wins over everything until it is turned off', function () {
  eq(screenLevel(BR, false, true, 0, 1000), { opacity: 1, sleeping: true });
});

test('stepLevel moves by 10 and stays between 0 and 100', function () {
  eq(stepLevel(70, 1), 80); eq(stepLevel(100, 1), 100); eq(stepLevel(10, -1), 0); eq(stepLevel(0, -1), 0);
});

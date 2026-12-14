/* Sun position and sky theme (js/sky.js). Green Valley AZ, Arizona = UTC-7 all year. */
var GV_LAT = 31.8543, GV_LON = -110.9937;
function azTime(y, mo, d, h, mi) { return new Date(Date.UTC(y, mo - 1, d, h + 7, mi || 0)); }

test('sun is high around noon on Dec 15 (about 35 degrees)', function () {
  var e = sunElevation(azTime(2026, 12, 15, 12, 15), GV_LAT, GV_LON);
  ok(e > 33.5 && e < 36, 'got ' + e);
});

test('sun is nearly overhead at noon on the June solstice (about 81 degrees)', function () {
  var e = sunElevation(azTime(2026, 6, 21, 12, 25), GV_LAT, GV_LON);
  ok(e > 80 && e < 82.5, 'got ' + e);
});

test('sun is far below the horizon at midnight', function () {
  ok(sunElevation(azTime(2026, 12, 15, 0, 0), GV_LAT, GV_LON) < -60);
});

test('Dec 15 sunset is between 5:15 and 5:30 PM', function () {
  ok(sunElevation(azTime(2026, 12, 15, 17, 15), GV_LAT, GV_LON) > 0, '5:15 still up');
  ok(sunElevation(azTime(2026, 12, 15, 17, 30), GV_LAT, GV_LON) < 0, '5:30 down');
});

test('Dec 15 sunrise is between 7:05 and 7:25 AM', function () {
  ok(sunElevation(azTime(2026, 12, 15, 7, 5), GV_LAT, GV_LON) < 0, '7:05 down');
  ok(sunElevation(azTime(2026, 12, 15, 7, 25), GV_LAT, GV_LON) > 0, '7:25 up');
});

test('daytime theme is light with dark ink', function () {
  var t = skyTheme(30);
  eq(t.mode, 'light'); eq(t.top, '#E3ECF1'); eq(t.ink, '#22252A');
});

test('deep night theme is the darkest stop with light ink', function () {
  var t = skyTheme(-40);
  eq(t.mode, 'dark'); eq(t.top, '#1A1433'); eq(t.ink, '#F3F0E9');
});

test('theme flips exactly at the horizon', function () {
  eq(skyTheme(0).mode, 'light'); eq(skyTheme(-0.01).mode, 'dark');
});

test('colors blend between stops', function () {
  eq(skyMix('#000000', '#FFFFFF', 0.5), '#808080');
  eq(skyTheme(3.5).top, skyMix('#F3C89E', '#F5E3CB', 0.5));
});

test('deep night is midnight purple', function () {
  var t = skyTheme(-30);
  eq([t.top, t.bottom], ['#1A1433', '#241A3D']);
});
test('night secondary text stays readable on the purple', function () {
  ok(contrastRatio(SKY_INK.dark.ink2, '#241A3D') >= 4.5, 'ink2 contrast ' + contrastRatio(SKY_INK.dark.ink2, '#241A3D'));
  ok(contrastRatio(SKY_INK.dark.ink3, '#241A3D') >= 4.5, 'ink3 contrast ' + contrastRatio(SKY_INK.dark.ink3, '#241A3D'));
});
test('contrastRatio black on white is 21', function () {
  ok(Math.abs(contrastRatio('#000000', '#FFFFFF') - 21) < 0.01);
});

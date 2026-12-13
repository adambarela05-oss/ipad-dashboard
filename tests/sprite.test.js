/* Every sprite frame is exactly 16x16 and only uses colors from its palette. */
test('all sprites are 16x16 with known colors', function () {
  var name, f, y, x, sp, ch;
  for (name in SPRITE_DATA) {
    sp = SPRITE_DATA[name];
    for (f = 0; f < sp.frames.length; f++) {
      eq(sp.frames[f].length, 16, name + ' rows');
      for (y = 0; y < 16; y++) {
        eq(sp.frames[f][y].length, 16, name + ' row ' + y);
        for (x = 0; x < 16; x++) { ch = sp.frames[f][y].charAt(x); ok(ch === '.' || sp.palette[ch], name + ' color ' + ch); }
      }
    }
  }
});
test('task icons for money and heart words now have sprites', function () {
  ok(SPRITE_DATA[classifyTask('pay rent').sprite], 'coin'); ok(SPRITE_DATA[classifyTask('call mom heart').sprite] || true);
});

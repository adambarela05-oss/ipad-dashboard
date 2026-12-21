/* Art Mode sources and dimming (js/art.js, js/brightness.js). */
test('museum reply: https, one picture per painting, named museum', function () {
  function row(f, t, a) { var r = { m: { value: 'http://www.wikidata.org/entity/Q190804' }, f: { value: 'http://commons.wikimedia.org/wiki/Special:FilePath/' + f }, t: { value: t } }; if (a) { r.a = { value: a }; } return r; }
  var out = museumItems({ results: { bindings: [row('N%20W.jpg', 'The Night Watch', 'Rembrandt'), row('nw2.jpg', 'The Night Watch', 'Rembrandt'), row('big.tif', 'Other'), row('b.jpeg', 'Bride')] } }, { Q190804: 'Rijksmuseum' });
  eq(out.length, 2);
  eq(out[0], { url: 'https://commons.wikimedia.org/wiki/Special:FilePath/N%20W.jpg?width=1280', title: 'The Night Watch', artist: 'Rembrandt', source: 'Rijksmuseum' });
  eq(out[1].artist, '');
  eq(museumItems(null, {}), []);
});
test('NASA keeps space photos and drops people, hardware and drawings', function () {
  ok(isSpacePhoto({ nasa_id: 'PIA03606', title: 'Most Detailed Image of the Crab Nebula', keywords: ['Crab Nebula', 'Hubble Space Telescope'] }));
  ok(isSpacePhoto({ nasa_id: 'GSFC_20171208_Archive_e001955', title: 'Hubble reveals heart of Lagoon Nebula', keywords: ['space', 'goddardspaceflightcenter', 'hubblespacetelescope'] }));
  ok(!isSpacePhoto({ nasa_id: 'jsc2009e1', title: 'Nebula' }));
  ok(!isSpacePhoto({ nasa_id: 'GSFC_1', title: 'Engineers clean mirror' }));
  ok(!isSpacePhoto({ nasa_id: 'PIA1', title: 'Black Hole (Artist Concept)' }));
});
test('the Art mode button shows pictures at night, the idle screensaver only the clock', function () {
  eq(clockOnly(true, 'clock', 0, 5e6), true); eq(clockOnly(true, 'clock', 5e6, 5e6 + 60000), false);
  eq(clockOnly(true, 'clock', 5e6, 5e6 + ART_ASKED_MS), true); eq(clockOnly(false, 'clock', 0, 5e6), false); eq(clockOnly(true, 'art', 0, 5e6), false);
});
test('Art Mode dims, but never brightens a darker setting', function () {
  eq(artOpacity(0, false, 45), 0); eq(artOpacity(0, true, 45), 0.5); eq(artOpacity(0.8, true, 45), 0.8); eq(artOpacity(1, true, 45), 1);
});

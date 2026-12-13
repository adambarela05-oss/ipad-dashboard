/* ==========================================================================
   8-bit sprites: 16x16 pixels, one string per row, '.' = transparent.
   Each sprite: palette (char -> color) + frames (animation added in step 8).
   Ben (dog) is black with a dark-gray highlight, like the real Ben.
   ========================================================================== */
var SPRITE_DATA = {

  phone: {
    palette: { k: '#3B4250', g: '#6C7686', w: '#C9D1DC' },
    frames: [[
      '................',
      '................',
      '..kkk......kkk..',
      '.kgggk....kgggk.',
      '.kgggkkkkkkgggk.',
      '..kkkggggggkkk..',
      '.....kggggk.....',
      '....kggggggk....',
      '....kgwgwgwk....',
      '....kggggggk....',
      '....kgwgwgwk....',
      '....kggggggk....',
      '....kkkkkkkk....',
      '................',
      '................',
      '................'
    ]]
  },

  dumbbell: {
    palette: { k: '#2E3440', g: '#8C96A6', h: '#C2CAD6' },
    frames: [[
      '................',
      '................',
      '................',
      '.kk..........kk.',
      'kggk........kggk',
      'khgk........khgk',
      'kggkkkkkkkkkkggk',
      'kggkhhhhhhhhkggk',
      'kggkkkkkkkkkkggk',
      'kggk........kggk',
      'khgk........khgk',
      '.kk..........kk.',
      '................',
      '................',
      '................',
      '................'
    ]]
  },

  cart: {
    palette: { k: '#3B4250', g: '#8C96A6', r: '#E0645A' },
    frames: [[
      '................',
      'kk..............',
      '.k..............',
      '.kkkkkkkkkkkkk..',
      '.kgrgrgrgrgrk...',
      '..kgggggggggk...',
      '..krgrgrgrgrk...',
      '...kgggggggk....',
      '...kkkkkkkkk....',
      '...k............',
      '...kkkkkkkkkk...',
      '....kk....kk....',
      '....kk....kk....',
      '................',
      '................',
      '................'
    ]]
  },

  basket: {
    palette: { b: '#C8963E', d: '#8A6424', w: '#F1EDE4' },
    frames: [[
      '................',
      '................',
      '.....ww..ww.....',
      '....wwwwwwwww...',
      '.dddddddddddddd.',
      '.dbbbbbbbbbbbbd.',
      '..dbbdbbdbbdbd..',
      '..dbbbbbbbbbbd..',
      '..dbbdbbdbbdbd..',
      '..dbbbbbbbbbbd..',
      '...dbbdbbdbbd...',
      '...dddddddddd...',
      '................',
      '................',
      '................',
      '................'
    ]]
  },

  coin: {
    palette: { y: '#F2C94C', o: '#B8862A', w: '#FFF1B8' },
    frames: [[
      '................',
      '.....oooooo.....',
      '....oyyyyyyo....',
      '...oyywyyyyyo...',
      '..oyywyyoyyyyo..',
      '..oywyyoyyyyyo..',
      '..oywyyoyyyyyo..',
      '..oyyyyoyyyyyo..',
      '..oyyyyoyyyyyo..',
      '..oyyyyoyyyyyo..',
      '..oyyyyoyyyyyo..',
      '...oyyyyyyyyo...',
      '....oyyyyyyo....',
      '.....oooooo.....',
      '................',
      '................'
    ]]
  },

  heart: {
    palette: { r: '#E0645A', h: '#F6A49C', d: '#A8443D' },
    frames: [[
      '................',
      '................',
      '..dddd...dddd...',
      '.drrrrd.drrrrd..',
      'drhhrrrdrrrrrrd.',
      'drhrrrrrrrrrrrd.',
      'drrrrrrrrrrrrrd.',
      '.drrrrrrrrrrrd..',
      '..drrrrrrrrrd...',
      '...drrrrrrrd....',
      '....drrrrrd.....',
      '.....drrrd......',
      '......drd.......',
      '.......d........',
      '................',
      '................'
    ]]
  },


  pill: {
    palette: { r: '#E0645A', h: '#F6A49C', d: '#A8443D', w: '#F1EDE4', s: '#BDB6A8' },
    frames: [[
      '................',
      '................',
      '................',
      '................',
      '...dddddssss....',
      '..drrrrrwwwws...',
      '.drhhrrrwwwwws..',
      '.drhrrrrwwwwws..',
      '.drrrrrrwwwwws..',
      '..drrrrrwwwws...',
      '...dddddssss....',
      '................',
      '................',
      '................',
      '................',
      '................'
    ]]
  },

  trash: {
    palette: { l: '#A9B4BF', L: '#6B7682', b: '#85909C', d: '#5A6470' },
    frames: [[
      '................',
      '......llll......',
      '......l..l......',
      '..llllllllllll..',
      '..LLLLLLLLLLLL..',
      '...bbbbbbbbbb...',
      '...bdbbdbbdbb...',
      '...bdbbdbbdbb...',
      '...bdbbdbbdbb...',
      '...bdbbdbbdbb...',
      '...bdbbdbbdbb...',
      '...bdbbdbbdbb...',
      '...bbbbbbbbbb...',
      '....dddddddd....',
      '................',
      '................'
    ]]
  },

  dog: {   // Ben
    palette: { k: '#141417', h: '#4A4A55', e: '#E8E6E0', n: '#000000', t: '#C85A6A' },
    frames: [[
      '................',
      '................',
      '................',
      '..........kk....',
      '..........kkk...',
      '.........kkekk..',
      '.k.......kkkkkn.',
      '..k......kkkkt..',
      '..kkkkkkkkkk....',
      '...khhhhkkkk....',
      '...kkkkkkkkk....',
      '...kkkkkkkkk....',
      '...k.k...k.k....',
      '...k.k...k.k....',
      '...k.k...k.k....',
      '................'
    ]]
  },

  star: {
    palette: { y: '#F2C94C', h: '#FFF1B8', o: '#C99A1E' },
    frames: [[
      '................',
      '.......yy.......',
      '......yyyy......',
      '......yhyy......',
      '.yyyyyyhyyyyyyy.',
      '..yyyyhyyyyyyo..',
      '...yyyyyyyyyo...',
      '....yyyyyyyy....',
      '....yyyyyyyy....',
      '...yyyyyyyyyy...',
      '...yyyy..yyyy...',
      '..yyy......yyy..',
      '..yy........yy..',
      '................',
      '................',
      '................'
    ]]
  },

  tooth: {
    palette: { w: '#EDEBE6', h: '#FFFFFF', s: '#B9B4AA' },
    frames: [[
      '................',
      '................',
      '...wwww..wwww...',
      '..wwwwwwwwwwww..',
      '..whhwwwwwwwws..',
      '..whwwwwwwwwws..',
      '..wwwwwwwwwwws..',
      '..wwwwwwwwwwws..',
      '...wwwwwwwwws...',
      '...wwwwwwwwws...',
      '...wwww..wwws...',
      '...www....wws...',
      '....ww....ws....',
      '................',
      '................',
      '................'
    ]]
  }
};

/* Inline SVG for one frame; merges runs of same-color pixels into one rect. */
function spriteSvg(name, scale, frameIndex) {
  var sp = SPRITE_DATA[name];
  if (!sp) { return ''; }
  var rows = sp.frames[frameIndex || 0], size = 16 * scale, out = [];
  for (var y = 0; y < rows.length; y++) {
    var x = 0;
    while (x < 16) {
      var c = rows[y].charAt(x);
      if (c === '.') { x++; continue; }
      var run = 1;
      while (x + run < 16 && rows[y].charAt(x + run) === c) { run++; }
      out.push('<rect x="' + x + '" y="' + y + '" width="' + run + '" height="1" fill="' + sp.palette[c] + '"/>');
      x += run;
    }
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + size +
         '" viewBox="0 0 16 16" shape-rendering="crispEdges">' + out.join('') + '</svg>';
}

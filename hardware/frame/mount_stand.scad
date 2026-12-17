// DESK STAND: a slim easel leg. Slides into the lower slot; the frame leans back STAND_LEAN degrees.
// Prints on its side (no supports): it is exactly as wide as the tongue, so the tongue starts on the bed.
// World: x to the viewer's right, y = distance behind the frame's back-bottom edge, z = up.
include <params.scad>
use <tongue.scad>
PRINT = true;
PLATE_W = TONGUE_N + 2 * TONGUE_DEPTH; PLATE_H = TONGUE_L;
STRUT = 4;                                 // strut thickness at the plate
FOOT = 8;                                  // foot pad length on the table
B = SLOT_LOWER_Y - BOSS_L / 2;             // the boss's bottom edge, above the frame's bottom
s = sin(STAND_LEAN); c = cos(STAND_LEAN);
L2W = [[-1, 0, 0, 0], [0, s, c, B * s + BOSS_T * c], [0, c, -s, B * c - BOSS_T * s], [0, 0, 0, 1]];
W2L = [[-1, 0, 0, 0], [0, s, c, -B], [0, c, -s, -BOSS_T], [0, 0, 0, 1]];
module plate() { translate([-PLATE_W / 2, 0, 0]) cube([PLATE_W, PLATE_H, MOUNT_T]); }
module on_plate(y) multmatrix(L2W) translate([-PLATE_W / 2, y, 0]) cube([PLATE_W, STRUT, MOUNT_T]);
module foot() translate([-PLATE_W / 2, STAND_FOOT - FOOT, 0]) cube([PLATE_W, FOOT, MOUNT_T]);
module stand_world() {
  multmatrix(L2W) { mount_tongue(); plate(); }
  hull() { on_plate(PLATE_H - STRUT); foot(); }     // main strut from the top of the plate
  hull() { on_plate(0); foot(); }                   // brace from the bottom: makes a stiff triangle
}
if (PRINT) translate([0, 0, PLATE_W / 2 + 0.01]) rotate([0, -90, 0]) stand_world(); else multmatrix(W2L) stand_world();

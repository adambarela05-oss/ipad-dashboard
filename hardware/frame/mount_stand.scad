// DESK STAND: slides into the lower slot; the frame leans back STAND_LEAN degrees.
// Built as it stands on the table (the print orientation: flat base, no supports).
// World: x to the viewer's right, y = distance behind the frame's back-bottom edge, z = up.
include <params.scad>
use <tongue.scad>
PRINT = true;
PLATE_W = 60; PLATE_H = 45;
B = SLOT_LOWER_Y - BOSS_L / 2;             // the boss's bottom edge, above the frame's bottom
s = sin(STAND_LEAN); c = cos(STAND_LEAN);
L2W = [[-1, 0, 0, 0], [0, s, c, B * s + BOSS_T * c], [0, c, -s, B * c - BOSS_T * s], [0, 0, 0, 1]];
W2L = [[-1, 0, 0, 0], [0, s, c, -B], [0, c, -s, -BOSS_T], [0, 0, 0, 1]];
FRONT = B * s + BOSS_T * c;                // y of the plate's front-bottom edge
module plate() { translate([-PLATE_W / 2, 0, 0]) cube([PLATE_W, PLATE_H, MOUNT_T]); }
module stand_world() {
  multmatrix(L2W) mount_tongue();
  difference() {
    hull() {
      multmatrix(L2W) plate();
      translate([-PLATE_W / 2, FRONT, 0]) cube([PLATE_W, STAND_FOOT - FRONT, 0.01]);
    }
    // lightening holes: diamonds, so their roofs are 45 degrees (no supports)
    for (h = [[36, 20, STAND_HOLE], [68, 13, 9]])
      translate([0, h[0], h[1]]) rotate([45, 0, 0]) cube([PLATE_W + 2, h[2] * sqrt(2), h[2] * sqrt(2)], center = true);
  }
}
if (PRINT) stand_world(); else multmatrix(W2L) stand_world();

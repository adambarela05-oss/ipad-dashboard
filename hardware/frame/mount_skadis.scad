// SKADIS MOUNT: two hooks 40 mm apart plus a straight lower peg that stops it lifting off.
// Hang it: tilt the bottom out, put the hooks in, drop it, swing the bottom in.
// Prints standing up, as mounted (no supports: every underside is 45 degrees or less).
include <params.scad>
use <tongue.scad>
PRINT = true;
PLATE_W = 60; PLATE_H = 47;
HOOK_Y = 35;                         // centre of the Skadis slots the hooks use
Y_B = HOOK_Y - SKADIS_HOLE_H / 2 + HOOK_SEAT;   // shank's lowest point (rests on the slot's bottom edge)
Z0 = MOUNT_T; Z1 = MOUNT_T + SKADIS_T + 0.6;
module round_x(x, y0, y1) {   // round the x-edges so the part fits a round-ended slot
  intersection() {
    children();
    hull() for (y = [y0 + PEG_W / 2, y1 - PEG_W / 2]) translate([x, y, -1]) cylinder(d = PEG_W, h = 40, $fn = 32);
  }
}
module hook(x) round_x(x, Y_B, Y_B + HOOK_UP) {
  translate([x - PEG_W / 2, 0, 0]) rotate([90, 0, 90]) linear_extrude(PEG_W)
    polygon([[Y_B, Z0 - 0.01], [Y_B + (Z1 - Z0), Z1], [Y_B + (Z1 - Z0), Z1 + HOOK_DEPTH],
             [Y_B + HOOK_UP, Z1 + HOOK_DEPTH], [Y_B + HOOK_UP, Z1], [Y_B + (Z1 - Z0) + SHANK_H, Z1],
             [Y_B + SHANK_H + (Z1 - Z0), Z0 - 0.01]]);
}
LOCK_TOP = HOOK_Y - SKADIS_ROW + SKADIS_HOLE_H / 2 - LOCK_LIFT + HOOK_SEAT;
module lock_peg() round_x(0, LOCK_TOP - LOCK_H - (SKADIS_T - 0.5), LOCK_TOP) {
  top = LOCK_TOP;
  L = SKADIS_T - 0.5;
  translate([-PEG_W / 2, 0, 0]) rotate([90, 0, 90]) linear_extrude(PEG_W)
    polygon([[top - LOCK_H - L, Z0 - 0.01], [top - LOCK_H, Z0 + L], [top, Z0 + L], [top, Z0 - 0.01]]);
}
module skadis_mount() {
  mount_tongue();
  translate([-PLATE_W / 2, 0, 0]) cube([PLATE_W, PLATE_H, MOUNT_T]);
  for (x = [-SKADIS_PITCH / 2, SKADIS_PITCH / 2]) hook(x);
  lock_peg();
}
if (PRINT) rotate([90, 0, 0]) skadis_mount(); else skadis_mount();

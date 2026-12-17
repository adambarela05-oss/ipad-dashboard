// SKADIS MOUNT: two hooks 40 mm apart plus a straight lower peg that stops it lifting off.
// Hang it: tilt the bottom out, put the hooks in, drop it, swing the bottom in.
// Prints standing up, as mounted (no supports: every underside is 45 degrees or less).
include <params.scad>
use <tongue.scad>
PRINT = true;
PLATE_W = 60; PLATE_H = 47;
HOOK_Y = 35;                         // centre of the Skadis slots the hooks use
Y_B = HOOK_Y - SKADIS_HOLE_H / 2 + 0.2;   // shank's lowest point (rests on the slot's bottom edge)
Z0 = MOUNT_T; Z1 = MOUNT_T + SKADIS_T + 0.6;
module hook(x) {
  translate([x - PEG_W / 2, 0, 0]) rotate([90, 0, 90]) linear_extrude(PEG_W)
    polygon([[Y_B, Z0 - 0.01], [Y_B + (Z1 - Z0), Z1], [Y_B + (Z1 - Z0), Z1 + HOOK_DEPTH],
             [Y_B + HOOK_UP, Z1 + HOOK_DEPTH], [Y_B + HOOK_UP, Z1], [Y_B + (Z1 - Z0) + SHANK_H, Z1],
             [Y_B + SHANK_H + (Z1 - Z0), Z0 - 0.01]]);
}
module lock_peg() {
  top = HOOK_Y - SKADIS_ROW + SKADIS_HOLE_H / 2 - LOCK_LIFT;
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

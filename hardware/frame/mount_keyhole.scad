// WALL SCREW MOUNT: one screw (pan head up to 9 mm) left 4-5 mm proud of the wall.
// Hang it: put the screw head through the round hole, then let the frame drop so the
// head slides up the slot. Prints wall-face down, no supports.
include <params.scad>
use <tongue.scad>
PRINT = true;
PLATE_W = 60; PLATE_H = 45;
HOLE_Y = 14; SLOT_TOP = HOLE_Y + KEY_SLOT_L;
WALL = 2;                                  // the layer the screw head bears on
module keyhole_mount() {
  difference() {
    union() {
      mount_tongue();
      translate([-PLATE_W / 2, 0, 0]) cube([PLATE_W, PLATE_H, MOUNT_T]);
    }
    translate([0, HOLE_Y, -5]) cylinder(d = KEY_HEAD_D, h = 10, $fn = 48);
    hull() for (y = [HOLE_Y, SLOT_TOP]) translate([0, y, -1]) cylinder(d = KEY_SLOT_W, h = 5, $fn = 32);
    hull() for (y = [HOLE_Y, SLOT_TOP]) translate([0, y, -5]) cylinder(d = KEY_HEAD_D, h = 5 + MOUNT_T - WALL, $fn = 48);
  }
}
if (PRINT) translate([0, 0, MOUNT_T]) mirror([0, 0, 1]) keyhole_mount(); else keyhole_mount();

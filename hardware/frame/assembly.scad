// ASSEMBLY PREVIEW (not a print). Run ./build.sh first: it imports the part STLs.
// SCENE: "front", "back", "skadis" or "stand".
include <params.scad>
use <mount_skadis.scad>
use <mount_keyhole.scad>
use <mount_stand.scad>
SCENE = "front";
CX = OUT_W / 2; CY = OUT_H / 2;
FRAME_C = [0.93, 0.93, 0.9]; IPAD_C = [0.12, 0.12, 0.14]; SCREEN_C = [0.2, 0.17, 0.35];
// Frame coordinates: the front is z = 0, the back is +z, y is up, the Home button is on the viewer's right.
module ipad() {
  color(IPAD_C) translate([CX - IPAD_W / 2, CY - IPAD_H / 2, LIP])
    linear_extrude(IPAD_T) offset(IPAD_R) offset(-IPAD_R) square([IPAD_W, IPAD_H]);
  color(SCREEN_C) translate([CX - SCREEN_W / 2, CY - SCREEN_H / 2, LIP - 0.05]) cube([SCREEN_W, SCREEN_H, 0.1]);
}
module framed() {
  color(FRAME_C) import("stl/frame.stl");
  ipad();
  color(FRAME_C) translate([CX - IPAD_W / 2 + BTN_X, CY, BTN_LEN]) mirror([0, 0, 1]) import("stl/button.stl");
  // plug: its z (through the wall) -> frame x, its x -> frame y, its y -> frame z
  color(FRAME_C) multmatrix([[0, 0, 1, 0], [1, 0, 0, CY + NOTCH_DY], [0, 1, 0, (NOTCH_Z0 + NOTCH_Z1) / 2], [0, 0, 0, 1]])
    import("stl/notch_plug.stl");
  color([0.85, 0.85, 0.82]) translate([0, 0, Z_LEDGE]) import("stl/cover.stl");
}
// a mount's own coordinates: origin on the boss surface at the boss's bottom edge, z toward the wall
module on_slot(cy) { translate([CX, cy - BOSS_L / 2, FRAME_D + BOSS_T]) children(); }
module skadis_board() {      // a patch of pegboard behind the mount, slots centred on the hooks
  hook_y = SLOT_UPPER_Y - BOSS_L / 2 + 35;
  color([0.82, 0.7, 0.52]) difference() {
    translate([CX - 120, hook_y - 70, FRAME_D + BOSS_T + MOUNT_T]) cube([240, 140, SKADIS_T]);
    for (i = [-3:2], j = [-3:3])            // hooks sit in two holes of one row, 40 apart
      translate([CX + SKADIS_PITCH / 2 + i * SKADIS_PITCH + (j % 2 == 0 ? 0 : SKADIS_ROW) - SKADIS_HOLE_W / 2,
                 hook_y + j * SKADIS_ROW - SKADIS_HOLE_H / 2, FRAME_D + BOSS_T + MOUNT_T - 1])
        linear_extrude(SKADIS_T + 2) offset(SKADIS_HOLE_W / 2 - 0.01) offset(-(SKADIS_HOLE_W / 2 - 0.01))
          square([SKADIS_HOLE_W, SKADIS_HOLE_H]);
  }
}
s = sin(STAND_LEAN); c = cos(STAND_LEAN);
FR2W = [[-1, 0, 0, CX], [0, s, c, -FRAME_D * c], [0, c, -s, FRAME_D * s], [0, 0, 0, 1]];
if (SCENE == "front") rotate([0, 180, 0]) { framed(); color(FRAME_C) on_slot(SLOT_UPPER_Y) skadis_mount(); }
if (SCENE == "back") { framed(); color(FRAME_C) on_slot(SLOT_UPPER_Y) keyhole_mount(); }
if (SCENE == "skadis") { framed(); color(FRAME_C) on_slot(SLOT_UPPER_Y) skadis_mount(); skadis_board(); }
if (SCENE == "stand") {
  multmatrix(FR2W) framed();
  color(FRAME_C) stand_world();
  color([0.6, 0.6, 0.6]) translate([-150, -60, -1]) cube([300, 180, 1]);
}

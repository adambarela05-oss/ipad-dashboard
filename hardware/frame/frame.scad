// FRONT FRAME. Print face-down (as modelled: the front face is z = 0).
include <params.scad>
use <lib.scad>

CX = OUT_W / 2; CY = OUT_H / 2;
BTN_CX = CX - IPAD_W / 2 + BTN_X;   // print -x = the viewer's right (the frame prints face-down)

// Positions of the snap grooves: [x, y, side] where side is the wall's outward normal.
function snap_spots() = [
  [CX - IPAD_W / 4, 0, [0, -1]], [CX + IPAD_W / 4, 0, [0, -1]],
  [CX - IPAD_W / 4, OUT_H, [0, 1]], [CX + IPAD_W / 4, OUT_H, [0, 1]],
  [0, CY, [-1, 0]], [OUT_W, CY, [1, 0]]
];

module front_frame() {
  difference() {
    rbox(OUT_W, OUT_H, FRAME_D, OUT_R);
    // window, with a chamfer on the front edge
    translate([0, 0, -0.01]) hull() {
      rbox_at(CX - WIN_DX, CY + WIN_DY, WIN_W + 2 * WIN_CHAMFER, WIN_H + 2 * WIN_CHAMFER, 0.01, WIN_R + WIN_CHAMFER);
      translate([0, 0, WIN_CHAMFER]) rbox_at(CX - WIN_DX, CY + WIN_DY, WIN_W, WIN_H, 0.01, WIN_R);
    }
    translate([0, 0, -1]) rbox_at(CX - WIN_DX, CY + WIN_DY, WIN_W, WIN_H, LIP + 2, WIN_R);
    // iPad pocket
    translate([0, 0, LIP]) rbox_at(CX, CY, POCKET_W, POCKET_H, FRAME_D, POCKET_R);
    // rebate for the cover
    translate([0, 0, Z_LEDGE]) rbox_at(CX, CY, POCKET_W + 2 * REBATE, POCKET_H + 2 * REBATE, FRAME_D, POCKET_R + REBATE);
    // snap grooves in the rebate wall
    for (s = snap_spots()) snap_groove(s);
    // button hole and the recess for its rim
    translate([BTN_CX, CY + BTN_DY, -1]) cylinder(d = BTN_D, h = LIP + 2);
    translate([BTN_CX, CY + BTN_DY, LIP - BTN_RECESS]) cylinder(d = BTN_RECESS_D, h = BTN_RECESS + 0.01);
    // cable notch through the right wall (print -x)
    // rounded ends, the same pill shape as the charging port
    translate([CX - POCKET_W / 2 - BORDER - 1, CY + NOTCH_DY, (NOTCH_Z0 + NOTCH_Z1) / 2]) rotate([0, 90, 0])
      hull() for (s = [-1, 1]) translate([0, s * (NOTCH_W - (NOTCH_Z1 - NOTCH_Z0)) / 2, 0])
        cylinder(d = NOTCH_Z1 - NOTCH_Z0, h = BORDER + 2, $fn = 48);
  }
}

// A groove in the rebate wall: 45 degree lead-in on the cover side.
module snap_groove(s) {
  n = s[2];
  // the rebate wall is this far in from the outside edge (OUT_W already includes CLEAR)
  wall_in = BORDER - REBATE;
  px = s[0] + (n[0] == 0 ? 0 : -n[0] * wall_in);
  py = s[1] + (n[0] == 0 ? -n[1] * wall_in : 0);
  zc = Z_LEDGE + COVER_T / 2;
  translate([px, py, zc])
    rotate([0, 0, atan2(n[1], n[0])])
      // extends outward (local +X) past the bump tip by 0.2, length SNAP_LEN + 2 along local Y
      hull() {
        translate([-0.01, -(SNAP_LEN + 2) / 2, -COVER_T / 2 + 0.3]) cube([0.01, SNAP_LEN + 2, COVER_T - 0.6]);
        translate([SNAP_BUMP - COVER_CLEAR + 0.2 - 0.01, -(SNAP_LEN + 2) / 2, -0.4]) cube([0.01, SNAP_LEN + 2, 0.8]);
      }
}

front_frame();

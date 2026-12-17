// BACK COVER. Print inner face down (as modelled: z = 0 is the side that touches the iPad).
// Snaps into the frame's rebate; carries the two mount slots, vents and wall bumpers.
include <params.scad>
use <lib.scad>

CX = OUT_W / 2; CY = OUT_H / 2;
X0 = CX - COVER_W / 2; Y0 = CY - COVER_H / 2;

// same spots as the frame's grooves: [x, y on the cover edge, outward normal]
function cover_snaps() = [
  [CX - IPAD_W / 4, Y0, [0, -1]], [CX + IPAD_W / 4, Y0, [0, -1]],
  [CX - IPAD_W / 4, Y0 + COVER_H, [0, 1]], [CX + IPAD_W / 4, Y0 + COVER_H, [0, 1]],
  [X0, CY, [-1, 0]], [X0 + COVER_W, CY, [1, 0]]
];

// Place children in an edge's frame: origin on the edge, local -Y points outward, local +Y into the cover.
module at_edge(s) { translate([s[0], s[1], 0]) rotate([0, 0, atan2(s[2][1], s[2][0]) + 90]) children(); }

module finger_cut() {     // slit behind the finger and the gap at its free end
  half = SNAP_LEN / 2;
  translate([-half, SNAP_ARM, -1]) cube([SNAP_LEN + SNAP_SLIT, SNAP_SLIT, COVER_T + 2]);
  translate([half, -1, -1]) cube([SNAP_SLIT, SNAP_ARM + 1.01, COVER_T + 2]);
}
module finger_bump() {    // on the free end, pointing outward; ramps on both faces
  translate([SNAP_LEN / 2 - 5, 0, 0]) hull() {
    translate([0, 0, 0.3]) cube([4.5, 0.01, COVER_T - 0.6]);
    translate([0, -SNAP_BUMP, COVER_T / 2 - 0.2]) cube([4.5, 0.01, 0.4]);
  }
}

module slot_cut(cy) {     // open at the bottom, closed at the top, wedges tight at the top
  y0 = cy - BOSS_L / 2 - 1; y1 = cy + BOSS_L / 2 - STOP_L;
  zt = COVER_T + BOSS_T;
  translate([CX, 0, zt + 0.01]) {
    translate([0, y0, 0]) dovetail_prism(DT_N, SLOT_DEPTH, y1 - WEDGE_L - y0 + 0.5);  // overlaps the wedge: no shared faces
    hull() {
      translate([0, y1 - WEDGE_L, 0]) dovetail_prism(DT_N, SLOT_DEPTH, 0.01);
      translate([0, y1 - 0.01, 0]) dovetail_prism(DT_N - 2 * WEDGE, SLOT_DEPTH, 0.01);
    }
  }
}

module back_cover() {
  difference() {
    union() {
      translate([X0, Y0, 0]) rbox(COVER_W, COVER_H, COVER_T, COVER_R);
      for (cy = [SLOT_UPPER_Y, SLOT_LOWER_Y]) translate([CX - BOSS_W / 2, cy - BOSS_L / 2, COVER_T - 0.01]) rbox(BOSS_W, BOSS_L, BOSS_T + 0.01, 4);
      for (x = [X0 + 14, X0 + COVER_W - 14]) translate([x, Y0 + 14, COVER_T - 0.01]) cylinder(d = BUMPER_D, h = BUMPER_H + 0.01);
    }
    for (s = cover_snaps()) at_edge(s) finger_cut();
    for (cy = [SLOT_UPPER_Y, SLOT_LOWER_Y]) slot_cut(cy);
    // vents, both sides of the slots
    for (side = [-1, 1]) for (k = [0 : VENT_N - 1])
      translate([CX + side * (37 + k * VENT_PITCH) - VENT_W / 2, CY - VENT_L / 2, -1]) rbox(VENT_W, VENT_L, COVER_T + 2, VENT_W / 2 - 0.01);
    // pry notch at the bottom edge, for a coin or screwdriver
    translate([CX - 5, Y0 - 1, COVER_T - 1.5]) cube([10, 2.5, 2]);
  }
  for (s = cover_snaps()) at_edge(s) finger_bump();
}

back_cover();

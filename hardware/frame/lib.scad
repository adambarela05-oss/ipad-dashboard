// Shared shapes.
// Rounded rectangle w x h (X, Y), extruded d along Z from z = 0.
module rbox(w, h, d, r) {
  linear_extrude(d) offset(r) offset(-r) square([w, h]);
}
// Same, centered on (cx, cy).
module rbox_at(cx, cy, w, h, d, r) { translate([cx - w / 2, cy - h / 2, 0]) rbox(w, h, d, r); }

// Dovetail prism along +Y from y = 0 to y = len. Narrow side (width n) at z = 0,
// widening at 45 degrees to n + 2 * depth at z = -depth.
module dovetail_prism(n, depth, len) {
  rotate([-90, 0, 0]) linear_extrude(len)
    polygon([[-n / 2, 0], [n / 2, 0], [n / 2 + depth, depth], [-n / 2 - depth, depth]]);
}

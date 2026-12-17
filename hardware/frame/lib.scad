// Shared shapes.
// Rounded rectangle w x h (X, Y), extruded d along Z from z = 0.
module rbox(w, h, d, r) {
  linear_extrude(d) offset(r) offset(-r) square([w, h]);
}
// Same, centered on (cx, cy).
module rbox_at(cx, cy, w, h, d, r) { translate([cx - w / 2, cy - h / 2, 0]) rbox(w, h, d, r); }

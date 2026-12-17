// PUSH-BUTTON over the Home button. Print rim-down (as modelled). Drop it in from the back before the iPad.
include <params.scad>
CAP_H = BTN_LEN - BTN_FLANGE_T;
difference() {
  union() {
    cylinder(d = BTN_FLANGE_D, h = BTN_FLANGE_T);
    cylinder(d = BTN_CAP_D, h = BTN_LEN);
  }
  // touch texture: three rings in the cap face
  for (r = [1.5, 3, 4.5]) translate([0, 0, BTN_LEN - BTN_RING_DEPTH])
    difference() { cylinder(r = r + 0.3, h = 1); translate([0, 0, -0.1]) cylinder(r = r - 0.3, h = 1.2); }
}

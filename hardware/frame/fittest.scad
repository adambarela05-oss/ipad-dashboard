// FIT TEST: the right-hand 55 mm of the front frame, full height. Print face-down.
// Check on the real iPad: corners, window edge vs screen, button over the Home button, cable notch.
include <params.scad>
use <frame.scad>
FIT_W = 55;
translate([-(OUT_W - FIT_W), 0, 0]) intersection() {
  front_frame();
  translate([OUT_W - FIT_W, -1, -1]) cube([FIT_W + 1, OUT_H + 2, FRAME_D + 2]);
}

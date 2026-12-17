// FIT TEST: the 55 mm of the front frame at the Home-button end, full height. Print face-down.
// (Face-down, the viewer's right is print -x, so this is the left strip as printed.)
// Check on the real iPad: corners, window edge vs screen, button over the Home button, cable notch.
include <params.scad>
use <frame.scad>
FIT_W = 55;
intersection() {
  front_frame();
  translate([-1, -1, -1]) cube([FIT_W + 1, OUT_H + 2, FRAME_D + 2]);
}

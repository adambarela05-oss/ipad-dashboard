// The tongue every mount shares. Mounted coordinates: x across, y up (y = 0 at the boss's
// bottom edge), z toward the wall (z = 0 on the boss surface; the tongue sits in z < 0).
include <params.scad>
use <lib.scad>
module mount_tongue() {
  translate([0, 0, 0.01]) dovetail_prism(TONGUE_N, TONGUE_DEPTH + 0.01, TONGUE_L);
}

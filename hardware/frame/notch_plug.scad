// CABLE NOTCH PLUG: fills the notch in the right wall when no cable is used.
// Print lying flat as modelled. Two thin ribs make it a friction fit.
include <params.scad>
L = BORDER;                                   // through the wall, flush outside
W = NOTCH_W - 2 * PLUG_CLEAR;                 // along the wall
T = (NOTCH_Z1 - NOTCH_Z0) - 2 * PLUG_CLEAR;   // frame depth direction
RIB = 0.3;
cube([L, W, T]);
for (y = [-RIB, W]) translate([1, y, 1]) cube([L - 2, RIB, T - 2]);

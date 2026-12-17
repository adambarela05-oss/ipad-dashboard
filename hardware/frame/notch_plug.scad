// CABLE NOTCH PLUG: fills the rounded notch in the right wall when no cable is used.
// Print standing on its outside face (as modelled). Two thin ribs on the flat faces make it a friction fit.
include <params.scad>
L = BORDER;                                   // through the wall, flush outside
W = NOTCH_W - 2 * PLUG_CLEAR;                 // along the wall
T = (NOTCH_Z1 - NOTCH_Z0) - 2 * PLUG_CLEAR;   // frame depth direction
RIB = 0.3;
module pill(w, t) hull() for (s = [-1, 1]) translate([s * (w - t) / 2, 0]) circle(d = t, $fn = 48);
linear_extrude(L) pill(W, T);
for (s = [-1, 1]) translate([-(W - T) / 2 + 1, s > 0 ? T / 2 - 0.01 : -T / 2 - RIB + 0.01, 1])
  cube([W - T - 2, RIB, L - 2]);

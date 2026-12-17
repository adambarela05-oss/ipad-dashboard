// iPad mini 2 frame: every size lives here (mm). Change a number, run ./build.sh.
// Axes for the assembled frame: X across (left to right, seen from the front),
// Y up, Z from the front face (0) toward the wall.
ECHO_PARAMS = false;
$fn = 64;

// --- the iPad (measure yours with the fit test) ---
IPAD_W = 200;     // long side
IPAD_H = 134.7;   // short side
IPAD_T = 7.5;     // thickness
IPAD_R = 10;      // corner radius (fit test checks it)
SCREEN_W = 160.5; SCREEN_H = 120.6;   // active area, centered
BTN_X = 10;       // Home button center, in from the right edge
PORT_W = 12;      // right-angle Lightning plug: height (Y)
PORT_H = 7;       //   and thickness (Z)

// --- front frame ---
CLEAR = 0.4;      // gap around the iPad, each side
LIP = 2;          // front face thickness
BORDER = 7;       // wall outside the iPad pocket
WIN_W = 162; WIN_H = 122; WIN_R = 2;   // window: the screen only
WIN_CHAMFER = 1;
OUT_W = IPAD_W + 2 * (CLEAR + BORDER);
OUT_H = IPAD_H + 2 * (CLEAR + BORDER);
OUT_R = 12;
POCKET_W = IPAD_W + 2 * CLEAR; POCKET_H = IPAD_H + 2 * CLEAR; POCKET_R = IPAD_R + CLEAR;

// --- push-button over the Home button ---
BTN_D = 12;            // hole in the front face
BTN_CAP_D = 11.4;      // button cap
BTN_FLANGE_D = 15;     // rim that keeps it in
BTN_FLANGE_T = 0.8;
BTN_RECESS_D = 15.6;   // pocket for the rim, in the back of the front face
BTN_GAP = 0.3;         // air gap above the real Home button
BTN_LEN = LIP - BTN_GAP;                     // whole button thickness
BTN_RECESS = LIP - BTN_LEN + BTN_FLANGE_T;   // so the cap sits flush when the rim is seated
BTN_RING_DEPTH = 0.3;

// --- back cover ---
PRELOAD = 0.2;                   // cover presses the iPad this far into the lip (no rattle)
Z_LEDGE = LIP + IPAD_T - PRELOAD; // where the cover's inner face sits
COVER_T = 3;
REBATE = 2;                      // cover reaches this far past the pocket, into the wall
COVER_CLEAR = 0.25;
FRAME_D = Z_LEDGE + COVER_T;     // frame depth; cover is flush with its back

// --- cover snaps: flat fingers in the cover's edge, bumps catch a groove in the frame ---
SNAP_COUNT = 6;     // 2 per long side, 1 per short side
SNAP_LEN = 16; SNAP_ARM = 1.6; SNAP_SLIT = 1.2;
SNAP_BUMP = 0.8;    // how far a bump reaches into the groove

// --- cable notch (right wall) ---
NOTCH_W = PORT_W + 2;    // Y
NOTCH_Z0 = LIP + 0.3;    // from just behind the front face...
NOTCH_Z1 = Z_LEDGE;      // ...to the cover
PLUG_CLEAR = 0.25;

if (ECHO_PARAMS) echo(OUT_W = OUT_W, OUT_H = OUT_H, FRAME_D = FRAME_D, LIP = LIP,
  BTN_D = BTN_D, BTN_CAP_D = BTN_CAP_D, BTN_LEN = BTN_LEN, BTN_RECESS = BTN_RECESS,
  BTN_FLANGE_T = BTN_FLANGE_T, BTN_GAP = BTN_GAP, PRELOAD = PRELOAD, SNAP_COUNT = SNAP_COUNT,
  SNAP_BUMP = SNAP_BUMP, IPAD_T = IPAD_T, Z_LEDGE = Z_LEDGE, COVER_T = COVER_T,
  NOTCH_W = NOTCH_W, NOTCH_Z0 = NOTCH_Z0, NOTCH_Z1 = NOTCH_Z1, PLUG_CLEAR = PLUG_CLEAR, BORDER = BORDER, CLEAR = CLEAR);

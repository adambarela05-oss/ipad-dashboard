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
// Fit-test corrections, all as seen from the front (+ = right / up). Leave at 0 unless the fit test is off.
WIN_DX = 0; WIN_DY = 0;   // window offset
BTN_DY = 0;               // button hole offset
NOTCH_DY = 0;             // cable notch offset
PORT_W = 12;      // right-angle Lightning plug: height (Y)
PORT_H = 7;       //   and thickness (Z)

// --- front frame ---
CLEAR = 0.4;      // gap around the iPad, each side
LIP = 2;          // front face thickness
BORDER = 5;       // wall outside the iPad pocket (slimmed from 7 after the fit test)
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

// --- back cover outline and its mount slots ---
COVER_W = POCKET_W + 2 * REBATE - 2 * COVER_CLEAR;
COVER_H = POCKET_H + 2 * REBATE - 2 * COVER_CLEAR;
COVER_R = POCKET_R + REBATE - COVER_CLEAR;
BOSS_T = 3.5;            // raised pad that holds a slot
BOSS_W = 60; BOSS_L = 45;
STOP_L = 6;              // closed end of the slot (top)
SLOT_DEPTH = 3;          // dovetail depth into the boss
DT_N = 34;               // dovetail width at the surface; 45 degree flanks
DT_W = DT_N + 2 * SLOT_DEPTH;
DT_CLEAR = 0.25;         // tongue vs slot, each side
WEDGE = 0.3;             // slot narrows by this much per side over the last WEDGE_L: tongue wedges tight
WEDGE_L = 8;
SLOT_UPPER_Y = OUT_H * 0.72;   // hanging mounts
SLOT_LOWER_Y = OUT_H * 0.25;   // the stand
MOUNT_T = 3;             // mount plate thickness behind the boss
BUMPER_H = BOSS_T + MOUNT_T;   // pads at the lower corners: frame hangs parallel to the wall
BUMPER_D = 12;
VENT_W = 3; VENT_L = 95; VENT_PITCH = 7; VENT_N = 8;   // per side
VENT_AREA = 2 * VENT_N * VENT_W * VENT_L;
COVER_AREA = COVER_W * COVER_H;
DEPTH_TOTAL = FRAME_D + BOSS_T;

// --- mounts (all share the same tongue) ---
TONGUE_L = BOSS_L - STOP_L - 0.5;            // seated against the stop at the top
TONGUE_DEPTH = SLOT_DEPTH - 0.25;
TONGUE_N = DT_N - 2 * DT_CLEAR;
// IKEA Skadis, from community measurements (IKEA publishes no drawing):
//   slots 5 x 15 mm, 40 mm apart in a row, rows 20 mm apart and offset 20 mm; board 5 mm.
//   https://3dgo.app/models/printables/206256 , https://makerworld.com/en/models/2881396 ,
//   https://makerworld.com/en/models/485806-parameterized-ikea-skadis-pegboard
SKADIS_HOLE_W = 5; SKADIS_HOLE_H = 15; SKADIS_PITCH = 40; SKADIS_ROW = 20; SKADIS_T = 5;
PEG_W = 4.4;             // 0.6 under the hole width
SHANK_H = 4.5;
HOOK_UP = 18;            // hook height from the shank's underside: reaches 3 mm above the slot behind the board
HOOK_DEPTH = 3;
LOCK_H = 7;              // straight lower peg (plus a 45 degree underside): lets the mount lift only LOCK_LIFT
LOCK_LIFT = 1;
HOOK_SEAT = 0.2;         // the shank's low point sits this far above the slot's bottom when modelled
// keyhole for one wall screw
KEY_HEAD_D = 9.5; KEY_SLOT_W = 4.5; KEY_SLOT_L = 12; KEY_POCKET = 4;
// desk stand: frame leans back STAND_LEAN degrees (65 degrees from the table)
STAND_LEAN = 25;
STAND_FOOT = 120;        // foot distance behind the frame's back-bottom edge
STAND_HOLE = 13;          // half-diagonal of the diamond lightening hole (45 degree sides: no supports)

if (ECHO_PARAMS) echo(OUT_W = OUT_W, REBATE = REBATE, COVER_CLEAR = COVER_CLEAR, SNAP_LEN = SNAP_LEN, WIN_W = WIN_W, HOOK_SEAT = HOOK_SEAT, IPAD_W = IPAD_W, BTN_X = BTN_X, OUT_H = OUT_H, FRAME_D = FRAME_D, LIP = LIP,
  BTN_D = BTN_D, BTN_CAP_D = BTN_CAP_D, BTN_LEN = BTN_LEN, BTN_RECESS = BTN_RECESS,
  BTN_FLANGE_T = BTN_FLANGE_T, BTN_GAP = BTN_GAP, PRELOAD = PRELOAD, SNAP_COUNT = SNAP_COUNT,
  SNAP_BUMP = SNAP_BUMP, IPAD_T = IPAD_T, Z_LEDGE = Z_LEDGE, COVER_T = COVER_T,
  NOTCH_W = NOTCH_W, NOTCH_Z0 = NOTCH_Z0, NOTCH_Z1 = NOTCH_Z1, PLUG_CLEAR = PLUG_CLEAR, BORDER = BORDER, CLEAR = CLEAR,
  COVER_W = COVER_W, COVER_H = COVER_H, BOSS_T = BOSS_T, BUMPER_H = BUMPER_H, VENT_AREA = VENT_AREA,
  COVER_AREA = COVER_AREA, DEPTH_TOTAL = DEPTH_TOTAL, SNAP_SLIT = SNAP_SLIT, DT_N = DT_N, DT_W = DT_W,
  DT_CLEAR = DT_CLEAR, SLOT_DEPTH = SLOT_DEPTH, WEDGE = WEDGE, MOUNT_T = MOUNT_T, BOSS_L = BOSS_L, STOP_L = STOP_L,
  SLOT_UPPER_Y = SLOT_UPPER_Y, SLOT_LOWER_Y = SLOT_LOWER_Y, TONGUE_N = TONGUE_N, TONGUE_DEPTH = TONGUE_DEPTH,
  SKADIS_HOLE_W = SKADIS_HOLE_W, SKADIS_HOLE_H = SKADIS_HOLE_H, SKADIS_T = SKADIS_T, SKADIS_ROW = SKADIS_ROW, SKADIS_PITCH = SKADIS_PITCH, PEG_W = PEG_W,
  SHANK_H = SHANK_H, HOOK_UP = HOOK_UP, LOCK_H = LOCK_H, LOCK_LIFT = LOCK_LIFT, KEY_HEAD_D = KEY_HEAD_D,
  KEY_SLOT_W = KEY_SLOT_W, KEY_POCKET = KEY_POCKET, STAND_LEAN = STAND_LEAN, STAND_FOOT = STAND_FOOT, SLOT_LOWER_Y_ = SLOT_LOWER_Y, OUT_H_ = OUT_H);

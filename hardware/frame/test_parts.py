"""Checks for the iPad frame parts. Run: ./build.sh && pytest -q test_parts.py"""
import os, re, subprocess, glob
import pytest, trimesh

HERE = os.path.dirname(os.path.abspath(__file__))
STL = os.path.join(HERE, 'stl')
BED = 256.0


def params():
    """Every value params.scad echoes, as floats."""
    out = os.path.join(HERE, 'stl', '_params.echo')
    subprocess.run(['openscad', '-o', out, '-D', 'ECHO_PARAMS=true', os.path.join(HERE, 'params.scad')],
                   check=True, capture_output=True)
    vals = {}
    for line in open(out):
        for k, v in re.findall(r'(\w+) = (-?[\d.]+)', line):
            vals[k] = float(v)
    return vals


P = params()


def mesh(name):
    return trimesh.load(os.path.join(STL, name + '.stl'))


def bbox(name):
    return tuple(mesh(name).extents)


@pytest.mark.parametrize('path', sorted(p for p in glob.glob(os.path.join(STL, '*.stl')) if not os.path.basename(p).startswith('_')))
def test_every_part_is_solid_and_fits_the_p2s(path):
    m = trimesh.load(path)
    assert m.is_watertight, os.path.basename(path) + ' has holes'
    assert max(m.extents) <= BED


def test_fittest_size():
    x, y, z = bbox('fittest')
    assert x <= 60 and y <= 160 and z <= 14


def test_outer_size():
    # 5 mm side wall (owner asked for slimmer after the fit test): 200 + 2 * (0.4 + 5)
    assert 210 <= P['OUT_W'] <= 211.5
    assert 145 <= P['OUT_H'] <= 146.5
    # the wall outside each snap groove must stay printable (>= 2 mm)
    assert P['BORDER'] - P['REBATE'] - (P['SNAP_BUMP'] - P['COVER_CLEAR'] + 0.2) >= 2


def close(a, b, tol=0.05):
    return abs(a - b) <= tol


def test_frame_size():
    x, y, z = bbox('frame')
    assert close(x, P['OUT_W'], 0.5) and close(y, P['OUT_H'], 0.5) and close(z, P['FRAME_D'], 0.1)


def test_button_cap_is_flush_and_floats():
    # rim seated on the recess floor -> cap front lands on the frame's front face
    seated_front = (P['LIP'] - P['BTN_RECESS']) - (P['BTN_LEN'] - P['BTN_FLANGE_T'])
    assert close(seated_front, 0)
    assert 0.2 <= P['BTN_GAP'] <= 0.4
    assert close(P['BTN_LEN'] + P['BTN_GAP'], P['LIP'])


def test_button_fits_hole():
    assert 0.4 <= P['BTN_D'] - P['BTN_CAP_D'] <= 0.8
    x, y, z = bbox('button')
    assert close(z, P['BTN_LEN']) and x < 15.6 and y < 15.6


def test_plug_fits_notch():
    dims = sorted(bbox('notch_plug'))
    h = (P['NOTCH_Z1'] - P['NOTCH_Z0']) - 2 * P['PLUG_CLEAR']
    w = P['NOTCH_W'] - 2 * P['PLUG_CLEAR']
    want = sorted([P['BORDER'],                                        # through the wall, flush outside
                   h + 2 * 0.3,                                        # + friction ribs on the flat faces
                   w])
    assert all(close(a, b) for a, b in zip(dims, want)), (dims, want)
    # rounded ends (printed standing on its outside face): a corner of the old box is empty
    plug = mesh('notch_plug')
    assert not plug.contains([[w / 2 - 0.4, h / 2 - 0.4, 1]])[0]
    assert plug.contains([[0, 0, 1]])[0]


def test_notch_is_rounded():
    m, cy = mesh('frame'), P['OUT_H'] / 2
    z0, z1 = P['NOTCH_Z0'], P['NOTCH_Z1']
    x = P['BORDER'] / 2
    pts = [[x, cy, (z0 + z1) / 2],                                  # middle: open
           [x, cy + P['NOTCH_W'] / 2 - 0.5, z0 + 0.5],              # old square corner: now solid
           [x, cy + P['NOTCH_W'] / 2 - 0.5, (z0 + z1) / 2]]         # end of the slot at mid-height: open
    assert list(m.contains(pts)) == [False, True, False]


def test_cover_snaps():
    assert P['SNAP_COUNT'] == 6
    assert P['SNAP_BUMP'] >= 0.8
    assert P['SNAP_SLIT'] > P['SNAP_BUMP']          # room for the finger to flex in


def test_cover_holds_ipad():
    preload = (P['LIP'] + P['IPAD_T']) - P['Z_LEDGE']
    assert 0.1 <= preload <= 0.3


def test_cover_vents():
    assert P['VENT_AREA'] / P['COVER_AREA'] >= 0.15


def test_total_depth():
    assert 14 <= P['DEPTH_TOTAL'] <= 16


def test_cover_size():
    x, y, z = bbox('cover')
    assert close(x, P['COVER_W'] + 2 * P['SNAP_BUMP'], 0.1)
    assert close(y, P['COVER_H'] + 2 * P['SNAP_BUMP'], 0.1)
    assert close(z, P['COVER_T'] + P['BUMPER_H'], 0.1)


def solid_at(name, pts):
    return list(mesh(name).contains(pts))


def test_cover_slots_are_cut_and_undercut():
    cx, top = P['OUT_W'] / 2, P['COVER_T'] + P['BOSS_T']
    for y in (P['SLOT_UPPER_Y'], P['SLOT_LOWER_Y']):
        mid = y - 5
        pts = [[cx, mid, top - 1],                                   # inside the slot: empty
               [cx + P['DT_N'] / 2 + 1, mid, top - 2.5],             # under the overhang: empty (dovetail)
               [cx + P['DT_N'] / 2 + 1, mid, top - 0.3],             # the lip above it: solid
               [cx, y + 45 / 2 - 2, top - 1]]                        # the stop at the top: solid
        assert solid_at('cover', pts) == [False, False, True, True]


def test_cover_bumps_land_in_frame_grooves():
    # bottom long side, finger at x = center - IPAD_W/4; its bump sits near the free end (+x)
    cx = P['OUT_W'] / 2 - P['IPAD_W'] / 4
    wall_y = P['BORDER'] - P['REBATE']             # rebate wall, from the frame's bottom edge (OUT includes CLEAR)
    z = P['Z_LEDGE'] + P['COVER_T'] / 2
    bump_x = cx + P['SNAP_LEN'] / 2 - 2.75
    tip_y = wall_y - (P['SNAP_BUMP'] - P['COVER_CLEAR'])  # how far the bump reaches past the wall
    pts = [[bump_x, wall_y - 0.3, z],              # groove mouth: empty
           [bump_x, tip_y - 0.1, z],               # just past the bump tip: still groove, so the tip never bottoms
           [bump_x, wall_y + 0.1, z],              # inside the rebate: empty (cover side)
           [cx + 14, wall_y - 0.5, z]]             # past the groove's end: solid wall
    assert solid_at('frame', pts) == [False, False, False, True]


def test_tongue_fits_slot():
    side = (P['DT_N'] - P['TONGUE_N']) / 2
    assert 0.2 <= side <= 0.3
    assert P['TONGUE_DEPTH'] < P['SLOT_DEPTH']
    assert P['WEDGE'] > side                        # wedges tight at the top


def test_skadis_hooks():
    assert P['SKADIS_HOLE_W'] - P['PEG_W'] >= 0.4
    assert P['SHANK_H'] + 3 <= P['SKADIS_HOLE_H']   # shank goes through with room to tilt in
    reach = P['HOOK_UP'] - P['SKADIS_HOLE_H']       # how far the hook reaches above the slot, behind the board
    assert reach >= 2
    assert P['LOCK_LIFT'] < reach                   # the lower peg stops it lifting off
    x, y, z = sorted(bbox('mount_skadis'))
    assert z <= 256


def as_mounted(name):
    """The part in its mounted position (PRINT=false), origin at the slot's boss surface:
    x across, y up, z toward the wall (z = 0 boss surface, plate from 0 to MOUNT_T)."""
    out = os.path.join(STL, '_' + name + '_mounted.stl')
    subprocess.run(['openscad', '-o', out, '-D', 'PRINT=false', os.path.join(HERE, name + '.scad')],
                   check=True, capture_output=True)
    return trimesh.load(out)


def test_skadis_mount_has_two_hooks_40mm_apart_and_a_lock_peg():
    m = as_mounted('mount_skadis')
    behind = 3 + P['SKADIS_T'] + 0.6 + 1.5          # inside the uprights, behind the board
    y_tip = 35 - 7.5 + 0.2 + P["HOOK_UP"] - 1          # near the top of an upright (hook slots centred at y = 35)
    pts = [[-20, y_tip, behind], [20, y_tip, behind], [0, y_tip, behind],
           [0, 35 - 19, 3 + 2]]                       # lock peg, one row lower, between the hooks
    assert list(m.contains(pts)) == [True, True, False, True]


def test_keyhole():
    assert P['KEY_HEAD_D'] >= 9.5 and P['KEY_SLOT_W'] == 4.5 and P['KEY_POCKET'] >= 3


def test_stand_stable():
    import math
    t = math.radians(P['STAND_LEAN'])
    # world: origin at the frame's back-bottom edge, x = back, y = up
    front_face_back = -P['FRAME_D'] * math.cos(t)
    foot = P['STAND_FOOT']
    assert foot - front_face_back >= 70
    # a push straight into the top edge of the screen must not tip it back (500 g framed iPad)
    weight = 0.5 * 9.81
    top = P['OUT_H_'] * math.cos(t)
    com = (P['OUT_H_'] / 2) * math.sin(t)
    assert weight * (foot - com) / top >= 3.0      # newtons; a firm tap is about 1 N
    com_back = (P['OUT_H_'] / 2) * math.sin(t) + (6 - P['FRAME_D']) * math.cos(t)
    assert 0 < com_back < foot - 20                  # centre of mass well inside the support


def test_keyhole_mount_head_hole_slot_and_pocket():
    m = as_mounted('mount_keyhole')
    pts = [[0, 14, 2],      # head hole goes right through
           [0, 24, 2],      # slot (wall side) the screw shank slides up
           [3.5, 24, 2],    # beside the slot: solid wall layer the head bears on
           [3.5, 24, -0.5], # pocket behind it: room for the screw head
           [15, 24, 2]]     # plate
    assert list(m.contains(pts)) == [False, False, True, False, True]


def test_stand_is_a_slim_easel_printed_on_its_side():
    m = mesh('mount_stand')
    lo, hi = m.bounds
    assert abs(lo[2]) < 0.01
    width = P['TONGUE_N'] + 2 * P['TONGUE_DEPTH']        # as wide as the tongue, so the tongue starts on the bed
    assert hi[2] - lo[2] <= width + 0.05                 # (+ the 0.01 overlap the tongue uses to fuse)
    assert hi[1] >= P['STAND_FOOT'] - 0.5                 # print y = distance behind the frame
    assert m.volume < 50000                               # two struts: under a third of the old solid wedge (157 cm3)


def test_button_and_notch_are_on_the_right_seen_from_the_front():
    # The frame prints face-down (z = 0 is the front), so the viewer's right is print -x.
    m, cx, cy = mesh('frame'), P['OUT_W'] / 2, P['OUT_H'] / 2
    bx = P['IPAD_W'] / 2 - P['BTN_X']
    wall = P['OUT_W'] / 2 - P['BORDER'] / 2
    z_notch = (P['NOTCH_Z0'] + P['NOTCH_Z1']) / 2
    pts = [[cx - bx, cy, 1], [cx + bx, cy, 1], [cx - wall, cy, z_notch], [cx + wall, cy, z_notch]]
    assert list(m.contains(pts)) == [False, True, False, True]
    f = mesh('fittest')                                  # the fit test is the button end
    assert not f.contains([[P['BTN_X'] + P['BORDER'] + P['CLEAR'], cy, 1]])[0]


def render_with(name, defines):
    """Render a part with -D overrides; returns the mesh."""
    out = os.path.join(STL, '_' + name + '_variant.stl')
    cmd = ['openscad', '-o', out]
    for k, v in defines.items():
        cmd += ['-D', '%s=%s' % (k, v)]
    subprocess.run(cmd + [os.path.join(HERE, name + '.scad')], check=True, capture_output=True)
    return trimesh.load(out)


def test_window_button_and_notch_positions_are_parameters():
    # offsets are as seen from the front: + is right / up. Front right = print -x.
    m = render_with('frame', {'WIN_DX': 3, 'WIN_DY': 2, 'BTN_DY': 4, 'NOTCH_DY': -5})
    cx, cy = P['OUT_W'] / 2, P['OUT_H'] / 2
    edge_r = cx - P['WIN_W'] / 2 - 3             # window's right edge as seen from the front, moved 3 right
    bx = cx - P['IPAD_W'] / 2 + P['BTN_X']
    z_notch = (P['NOTCH_Z0'] + P['NOTCH_Z1']) / 2
    pts = [[edge_r + 0.5, cy + 2, 1],              # just inside the moved window: empty
           [edge_r + 6, cy, 1],                    # further into the window: empty
           [cx + P['WIN_W'] / 2 - 3 + 0.5, cy, 1], # left side moved 3 right: now frame
           [bx, cy + 4, 1],                        # button hole moved up 4
           [bx, cy - 4, 1],                        # old spot below: solid
           [P['BORDER'] / 2, cy - 5, z_notch],     # notch moved down 5
           [P['BORDER'] / 2, cy + 5, z_notch]]     # its old upper half: solid
    assert list(m.contains(pts)) == [False, False, True, False, True, False, True]


def test_skadis_mount_fits_round_ended_holes():
    """Mounted pose against a board with real (round-ended) slots: no overlap at all."""
    check = os.path.join(STL, '_skadis_check.scad')
    with open(check, 'w') as f:
        f.write("""use <../mount_skadis.scad>
include <../params.scad>
HOOK_Y = 35;
module board() difference() {
  translate([-60, -20, MOUNT_T]) cube([120, 90, SKADIS_T]);
  for (x = [-60:SKADIS_PITCH:60], j = [-1:1])
    translate([x + (j % 2 == 0 ? 0 : SKADIS_PITCH / 2), HOOK_Y + j * SKADIS_ROW, MOUNT_T - 1])
      hull() for (s = [-1, 1]) translate([0, s * (SKADIS_HOLE_H - SKADIS_HOLE_W) / 2, 0])
        cylinder(d = SKADIS_HOLE_W, h = SKADIS_T + 2, $fn = 48);
}
// the mount rests on its hooks: drop it until the hooks touch the slot bottoms
intersection() { translate([0, -REST_DROP, 0]) skadis_mount(); board(); }
""")
    rest = P['HOOK_SEAT']
    out = os.path.join(STL, '_skadis_check.stl')
    if os.path.exists(out):
        os.remove(out)
    r = subprocess.run(['openscad', '-o', out, '-D', 'REST_DROP=%s' % rest, check], capture_output=True, text=True)
    if 'empty' not in (r.stdout + r.stderr).lower():   # only the plate touching the board face is allowed
        assert abs(trimesh.load(out).volume) < 0.01

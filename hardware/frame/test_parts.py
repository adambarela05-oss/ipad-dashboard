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


@pytest.mark.parametrize('path', sorted(glob.glob(os.path.join(STL, '*.stl'))))
def test_every_part_is_solid_and_fits_the_p2s(path):
    m = trimesh.load(path)
    assert m.is_watertight, os.path.basename(path) + ' has holes'
    assert max(m.extents) <= BED


def test_fittest_size():
    x, y, z = bbox('fittest')
    assert x <= 60 and y <= 160 and z <= 14


def test_outer_size():
    assert 214 <= P['OUT_W'] <= 216
    assert 148 <= P['OUT_H'] <= 151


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
    want = sorted([P['BORDER'],                                        # through the wall, flush outside
                   (P['NOTCH_Z1'] - P['NOTCH_Z0']) - 2 * P['PLUG_CLEAR'],
                   P['NOTCH_W'] - 2 * P['PLUG_CLEAR'] + 2 * 0.3])     # + friction ribs on both sides
    assert all(close(a, b) for a, b in zip(dims, want)), (dims, want)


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
    cx = P['OUT_W'] / 2 - 200 / 4
    wall_y = P['BORDER'] + P['CLEAR'] - 2          # rebate wall, measured from the frame's bottom edge (REBATE = 2)
    z = P['Z_LEDGE'] + P['COVER_T'] / 2
    bump_x = cx + 16 / 2 - 2.75
    pts = [[bump_x, wall_y - 0.5, z],              # where the bump tip goes: groove, empty
           [cx + 14, wall_y - 0.5, z]]             # past the groove's end: solid wall
    assert solid_at('frame', pts) == [False, True]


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


def test_stand_prints_on_a_flat_base_and_reaches_the_foot():
    m = mesh('mount_stand')
    lo, hi = m.bounds
    assert abs(lo[2]) < 0.01
    on_bed = m.vertices[m.vertices[:, 2] < 0.01]
    assert on_bed[:, 1].max() >= P['STAND_FOOT'] - 0.5          # print y = distance behind the frame
    assert on_bed[:, 1].max() - on_bed[:, 1].min() >= 60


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

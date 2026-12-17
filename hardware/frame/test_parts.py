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

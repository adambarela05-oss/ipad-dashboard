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

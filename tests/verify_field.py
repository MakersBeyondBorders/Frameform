"""Validate Frameform Field Mode assemblies in their shared millimeter coordinates.

Python 3.10+, numpy, scipy, libigl==2.6.3 and manifold3d==4.0.0.
Run python3 verify_field.py assemblies.json [--details]. Stdin is accepted as -.
Input is an array of {"id": name, "parts": {name: {"v": [[x,y,z], ...],
"f": [[i,j,k], ...]}, ...}} with zero-based triangles. Only assembled coordinates
are tested. Rigid parts, test blanks and moving poses can use arbitrary names.
Touching at a face, edge or point is permitted. No vertices are welded or moved.
"""
from __future__ import annotations
import argparse
from collections import OrderedDict
from hashlib import blake2b
from itertools import combinations
import json
from pathlib import Path
import sys
from time import monotonic

import igl
import igl.copyleft.cgal as cgal
import manifold3d as m3
import numpy as np


def require(condition, message):
    if not condition:
        raise ValueError(message)


def coordinates(pts):
    return np.array2string(np.asarray(pts), precision=8, separator=', ', max_line_width=180)


def check_solid(v, f):
    """Validate triangulation, winding and vertex links before any solid Boolean."""
    n = len(v)
    require(np.isfinite(v).all(), 'nonfinite vertex coordinate')
    require(f.min() >= 0 and f.max() < n, 'out-of-range vertex index')
    count = np.bincount(f.ravel(), minlength=n)
    if not count.all():
        raise ValueError(f'unused vertex {count.argmin()}')
    _, ix, inverse, counts = np.unique(v, axis=0, return_index=True,
                                       return_inverse=True, return_counts=True)
    if len(ix) != n:
        pair = np.flatnonzero(inverse.ravel() == counts.argmax())[:2]
        raise ValueError(f'coincident vertices {pair.tolist()} at {coordinates(v[pair[0]])}')
    tri = v[f]
    normals = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
    areas = np.linalg.norm(normals, axis=1) / 2
    idx = int(areas.argmin())
    if areas[idx] <= 1e-12:
        raise ValueError(f'degenerate face {idx} ({areas[idx]:.2g} mm²) {coordinates(tri[idx])}')
    a, b = f.ravel(), f[:, [1, 2, 0]].ravel()
    directed = a * n + b
    ordered = np.sort(directed)
    repeated = np.flatnonzero(ordered[1:] == ordered[:-1])
    if len(repeated) or not np.array_equal(ordered, np.sort(b * n + a)):
        if len(repeated):
            edge, msg = ordered[repeated[0]], 'duplicate oriented'
        else:
            edge, msg = np.setdiff1d(ordered, b * n + a)[0], 'unpaired'
        faces = (np.flatnonzero(directed == edge) // 3).tolist()
        raise ValueError(f'{msg} edge {edge // n} -> {edge % n}, faces {faces}, '
                         f'endpoints {coordinates(v[[edge // n, edge % n]])}')
    bad = np.flatnonzero(~igl.is_vertex_manifold(f))
    if len(bad):
        raise ValueError(f'disconnected fan at vertex {bad[0]} {coordinates(v[bad[0]])}')
    components, _ = igl.facet_components(f)
    require(components == 1, f'{components} separate shells')
    hits = cgal.remesh_self_intersections(v, f, detect_only=True, first_only=True)[2]
    if len(hits):
        i, j = hits[0]
        raise ValueError(f'self-intersection, faces {i} and {j} (mm) {coordinates(tri[[i, j]])}')
    volume = float(np.einsum('ij,ij->', tri[:, 0] - v[0], normals)) / 6
    require(np.isfinite(volume) and volume > 0, f'nonpositive volume {volume:g} mm³')
    obj = m3.Manifold(m3.Mesh64(v, np.ascontiguousarray(f, dtype=np.uint64)))
    require(obj.status() == m3.Error.NoError, f'Manifold rejected mesh ({obj.status()})')
    require(np.isclose(volume, obj.volume(), rtol=1e-9, atol=1e-9),
            f'volume mismatch {volume:g} vs {obj.volume():g} mm³')
    return obj, obj.bounding_box(), f'{len(f)} triangles, {volume:.5f} mm³, min area {areas[idx]:.3g} mm²'


class Verifier:
    """Cache recent validated solids and clear pairs for repeated clearance trials."""
    def __init__(self):
        self.solids = OrderedDict()
        self.clear = set()
        self.meshes = self.pairs = self.booleans = self.unique = self.failures = 0

    def part(self, part, precision):
        v = np.asarray(part['v'], dtype=precision).astype(np.float64, order='C', copy=False)
        indices = np.asarray(part['f'])
        require(np.issubdtype(indices.dtype, np.integer), 'face indices must be integers')
        f = np.ascontiguousarray(indices, dtype=np.int64)
        require(v.ndim == f.ndim == 2 and v.shape[1] == f.shape[1] == 3
                and len(v) >= 4 and len(f) >= 4, 'invalid mesh dimensions')
        digest = blake2b(digest_size=24)
        digest.update(len(v).to_bytes(8, 'little'))
        digest.update(v)
        digest.update(f)
        key = digest.digest()
        if key not in self.solids:
            self.unique += 1
            self.solids[key] = check_solid(v, f)
            if len(self.solids) > 24:
                self.solids.popitem(last=False)
        self.solids.move_to_end(key)
        return key, *self.solids[key]

    def compare(self, first, second, limit):
        ka, a, aa, _ = first
        kb, b, bb, _ = second
        if any(aa[i + 3] <= bb[i] or bb[i + 3] <= aa[i] for i in range(3)):
            return
        key = (min(ka, kb), max(ka, kb), limit)
        if key in self.clear:
            return
        self.booleans += 1
        common = a ^ b
        require(common.status() == m3.Error.NoError, f'Boolean failed ({common.status()})')
        vol = common.volume()
        if not np.isfinite(vol) or abs(vol) > limit:
            raise ValueError(f'overlap {vol:.9g} mm³, bounds (mm) '
                             f'{coordinates(np.reshape(common.bounding_box(), (2, 3)))}')
        self.clear.add(key)

    def fail(self, label, exc):
        self.failures += 1
        print(f'FAIL {label}: {exc}', flush=True)

    def assembly(self, case, index, opts):
        label = str(case.get('id', index)) if isinstance(case, dict) else str(index)
        parts = case.get('parts') if isinstance(case, dict) else None
        if not isinstance(parts, dict) or not parts:
            self.fail(label, 'expected a nonempty parts object')
            return
        valid = {}
        for name, part in parts.items():
            self.meshes += 1
            try:
                valid[name] = self.part(part, opts.precision)
                if opts.details:
                    print(f'OK {label} {name} {valid[name][-1]}', flush=True)
            except Exception as err:
                self.fail(f'{label} {name}', err)
        for a, b in combinations(valid, 2):
            self.pairs += 1
            try:
                self.compare(valid[a], valid[b], opts.tolerance)
            except Exception as err:
                self.fail(f'{label} {a}/{b}', err)


def run():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('files', nargs='+', metavar='FILE', help='JSON case array or - for stdin')
    parser.add_argument('--details', action='store_true', help='Show successful solid measurements')
    parser.add_argument('--precision', choices=['float32', 'float64'], default='float32',
                        help='Quantize assembled vertices to STL precision (default) or retain JS precision')
    parser.add_argument('--tolerance', type=float, default=1e-7,
                        help='Largest allowed absolute pair intersection volume, in mm³ (default 1e-7)')
    opts = parser.parse_args()
    if not np.isfinite(opts.tolerance) or opts.tolerance < 0:
        parser.error('tolerance must be finite and nonnegative')
    start = monotonic()
    qa = Verifier()
    for path in opts.files:
        try:
            cases = json.load(sys.stdin) if path == '-' else json.loads(Path(path).read_bytes())
            require(isinstance(cases, list) and len(cases), 'expected a nonempty JSON case array')
            for i, item in enumerate(cases):
                qa.assembly(item, i, opts)
            del cases
        except Exception as err:
            qa.fail(path, err)
    print(f'{opts.precision}: {qa.meshes} mesh checks ({qa.unique} uncached), '
          f'{qa.pairs} pair checks ({qa.booleans} Booleans), '
          f'{qa.failures} failures ({monotonic() - start:.2f} s)')
    return int(qa.failures != 0)


if __name__ == '__main__':
    sys.exit(run())

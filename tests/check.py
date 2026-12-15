"""Independent mesh QA for Frameform. Supply a JSON case array or binary STL files.
Run "python3 check.py --help" for options. JSON can be supplied on stdin via -.
Dependencies: Python 3.10+, numpy, scipy, libigl 2.6.3, manifold3d 4.0.0.
"""
from __future__ import annotations
import argparse
import json
import sys
import itertools
import struct
from pathlib import Path
from time import monotonic

sys.path.insert(0, str(Path(__file__).resolve().parent/'vendor'))
import numpy as np
import igl
import igl.copyleft.cgal as cgal
import manifold3d as m3

def need(condition, message):
    if not condition:
        raise ValueError(message)

def volume3(tris):
    return float(np.einsum('ij,ij->', tris[:,0,:], np.cross(tris[:,1,:],tris[:,2,:]))) / 6.

def check(v, f, diagnostics=False):
    """Validate an indexed mesh without automatic welding or repair."""
    need(v.ndim == f.ndim == 2 and v.shape[1] == f.shape[1] == 3 and len(f) >= 4 and len(v) >= 4, 'invalid mesh dimensions')
    need(np.isfinite(v).all(), 'nonfinite coordinates')
    need(f.min()>=0 and f.max()<len(v), 'bad triangle index')
    need(len(np.unique(f))==len(v), 'unused vertices')
    count=len(np.unique(v,axis=0))
    need(count == len(v), f'{len(v)-count} duplicate vertex locations')
    tri=v[f]
    xyz=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0])
    areas=np.linalg.norm(xyz,axis=1)/2
    k=areas.argmin()
    need(areas[k]>1e-12, f'degenerate triangle {k} ({areas[k]:g} mm²)')
    a,b=f.ravel(), f[:,[1,2,0]].ravel()
    edges=np.sort(a*len(v)+b)
    need(not np.any(edges[:-1]==edges[1:]),'repeated oriented edges')
    need(np.array_equal(edges, np.sort(b*len(v)+a)), 'unpaired half edges')
    need(igl.is_vertex_manifold(f).all(), 'unconnected vertex fan')
    parts=igl.facet_components(f)[0]
    need(parts==1,f'{parts} connected components')
    volume=volume3(tri)
    hits=cgal.remesh_self_intersections(v,f,detect_only=True)[2]
    if len(hits):
        bad=hits[:3].tolist()
        extra=''
        if diagnostics:
            extra='\nFirst pair (mm): '+str(tri[hits[0]].tolist())
        raise ValueError(f'{len(hits)} self-intersections, face pairs e.g. {bad}'+extra)
    need(volume>0,f'signed volume {volume:g} mm³')
    solid=m3.Manifold(m3.Mesh64(np.ascontiguousarray(v),np.ascontiguousarray(f,dtype=np.uint64)))
    need(np.isclose(volume,solid.volume(),rtol=1e-9),f'volume inconsistent with Manifold ({volume} vs {solid.volume()})')
    return solid, f'{len(f)} tris, {volume:.3f} mm³, min area {areas[k]:.2e} mm², genus {solid.genus()}'

def read_stl(path):
    """Parse as little-endian binary STL, exactly weld and check supplied normals."""
    data=Path(path).read_bytes()
    n=struct.unpack_from('<I',data,80)[0]
    need(len(data)==84+50*n,'invalid binary STL length')
    attr=np.dtype([('n','<f4',(3,)),('v','<f4',(3,3)),('a','<u2')])
    rec=np.frombuffer(data,dtype=attr,offset=84,count=n)
    t=rec['v'].astype(np.float64)
    need(np.isfinite(t).all(),'nonfinite STL vertex')
    nn=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0])
    need((np.linalg.norm(nn,axis=1)>0).all(),'zero-area STL triangle')
    nn/=np.linalg.norm(nn,axis=1)[:,None]
    dp=(rec['n']*nn).sum(axis=1)
    need((dp>0.99).all() and np.allclose(np.linalg.norm(rec['n'],axis=1),1.,atol=1e-5),f'STL facet normals, minimum dot product {dp.min()}')
    v,source=np.unique(t.reshape(-1,3),axis=0,return_inverse=True)
    return v,source.reshape(-1,3).astype(np.int64)

def run():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('files',nargs='+',help='JSON [{id,front,left,right}, ...] where each part has v and f, or standalone binary .stl')
    parser.add_argument('--precision',choices=['float32','float64','both'],default='both',help='Float32 models STL quantization in assembled coordinates. Float64 matches JS numbers.')
    parser.add_argument('--details', action='store_true',help='Include points of first intersecting pair and statistics for successful meshes.')
    opts=parser.parse_args()
    count=0; failures=0; comparisons=0
    start=monotonic()
    for path in opts.files:
        if path.lower().endswith('.stl'):
            count+=1
            try:
                v,f=read_stl(path)
                obj,stat=check(v,f,opts.details)
                print(f'OK {path} {stat}')
            except Exception as e:
                failures+=1
                print(f'FAIL {path}: {e}',flush=True)
            continue
        cases=json.load(sys.stdin) if path=='-' else json.loads(Path(path).read_bytes())
        need(isinstance(cases,list) and len(cases)>0, 'expected a nonempty JSON array')
        for i,case in enumerate(cases):
            for prec in (['float32','float64'] if opts.precision=='both' else [opts.precision]):
                objs={}
                name=str(case.get('id',i))+' '+prec
                for part in ['front','left','right']:
                    key=f'{name} {part}'
                    count+=1
                    try:
                        v=np.asarray(case[part]['v'],dtype=prec).astype(np.float64,copy=False)
                        ff=np.asarray(case[part]['f'])
                        need(np.issubdtype(ff.dtype,np.integer),'indices must be integers')
                        obj,stat=check(v,ff.astype(np.int64,copy=False),opts.details)
                        objs[part]=obj
                        if opts.details: print(f'OK {key} {stat}')
                    except Exception as e:
                        print(f'FAIL {key}: {e}',flush=True)
                        failures+=1
                for a,b in itertools.combinations(objs,2):
                    comparisons+=1
                    try:
                        inter=objs[a]^objs[b]
                        vol=inter.volume()
                        need(np.isfinite(vol) and abs(vol)<1e-7,f'intersection volume {vol:.9g} mm³')
                    except Exception as e:
                        failures+=1
                        print(f'FAIL {name} {a}/{b}: {e}',flush=True)
    print(f'{count} mesh checks, {comparisons} pair checks, {failures} failures ({monotonic()-start:.2f} s)')
    return int(failures>0)

if __name__=='__main__':
    sys.exit(run())

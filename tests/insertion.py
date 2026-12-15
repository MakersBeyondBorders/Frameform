"""Sample a rear-ring insertion against assembled test-pocket and dummy lens meshes.
Usage: python3 tests/insertion.py assemblies.json
Inputs use Frameform's field-geometry.cjs list format, left-test-0 first.
Approximation: the flexible tongue bends toward the nose, represented by
translating the tip and its catch. The root stays fixed. This is not an FEA,
a contact-driven snap simulation, or a continuous collision sweep.
"""
import sys, json, math
import numpy as np
import manifold3d as m3

def first(path):
    # Test fixture has assembly as its first JSON list element.
    with open(path) as f:
        text=''
        while chunk := f.read(262144):
            text+=chunk
            try:return json.JSONDecoder().raw_decode(text.lstrip()[1:].lstrip())[0]
            except json.JSONDecodeError:pass
    raise ValueError('First fixture missing')

def solid(v,f):
    o=m3.Manifold(m3.Mesh64(np.ascontiguousarray(v,dtype=float), np.ascontiguousarray(f,dtype=np.uint64)))
    if o.status()!=m3.Error.NoError:raise ValueError(str(o.status()))
    return o

case=first(sys.argv[1])
parts=case['parts']
ring=parts.pop('left-retainer')
blank=parts['left-blank']
v=np.asarray(ring['v'],float)
pivot=min(x for x,y,z in blank['v'])-4.55
b=max(x for x,y,z in blank['v'])
flex=(v[:,0]>b+3.94)&(v[:,1]>-10)&(v[:,1]<3)
fixed={k:solid(q['v'],q['f']) for k,q in parts.items()}
def test(theta,dx,lift,push):
    a=math.radians(theta)
    c,s=math.cos(a),math.sin(a)
    x,y,z=v.T.copy()
    x[flex]-=push
    moved=np.stack([pivot+dx+(x-pivot)*c+z*s,y,z*c-(x-pivot)*s-lift],axis=1)
    o=solid(moved,ring['f'])
    hits={}
    for name,target in fixed.items():
        contact=o^target
        if contact.status()!=m3.Error.NoError:raise ValueError(str(contact.status()))
        overlap=contact.volume()
        if abs(overlap)>1e-7:
            hits[name]=(round(overlap,6),np.round(contact.bounding_box(),4).tolist())
    print(theta,dx,lift,push,hits if hits else 'clear',flush=True)
    return hits

def trial():
    # 6 degree tilt gives ~6.3 mm lift to the far end as hooks enter.
    # Lead the hooks slightly templeward. Drop first then slide noseward.
    for lift in [5.2,4.4,3.75,2.4,1,.4,.1,0]: yield (6,.36,lift,0)
    for dx in [.24,.12,0]:yield (6,dx,0,0)
    # Deflect at the outward catch only. Hold until the ring is flat.
    for theta,push in [(6,.9),(5,.9),(4.3,.9),(4,.9),(3,.9),(2,.9),
                       (1,.9),(.4,.9),(.2,.9),(.1,.9),(0,.9),(0,.6),(0,.3),(0,0)]:
        yield (theta,0,0,push)

print(case['id'],'theta_deg dx_mm lift_mm push_mm overlaps_mm3_and_bounds',flush=True)
bad=sum(bool(test(*args)) for args in trial())
print('Interference poses',bad)
print('Positive control. Attempt insertion without deflecting the latch.')
ctrl=test(2,0,0,0)
sys.exit(int(bad>0 or not ctrl))

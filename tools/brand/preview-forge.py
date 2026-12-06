"""Software-rasterise the forge GLB so it can be judged without a browser.

WebGL canvases do not screenshot reliably and a dev session can exhaust its
GL contexts, so this renders the model with numpy instead: same paint rule and
same viewpoints as the scene, flat shaded, written to a contact sheet.

Keep the paint rule here in step with src/components/forge3d/paintForge.ts —
this is a preview of that, and it is only useful while the two agree.

Usage: python tools/brand/preview-forge.py   (writes forge-views.png)
"""
import struct, json, pathlib, sys
import numpy as np
from PIL import Image

GLB = pathlib.Path(__file__).resolve().parents[2] / "public/models/lava-forge.glb"

def load():
    raw = GLB.read_bytes()
    jlen = struct.unpack_from("<I", raw, 12)[0]
    gj = json.loads(raw[20:20+jlen].decode())
    blob = raw[20+jlen+8:]
    def acc(i):
        a = gj["accessors"][i]; bv = gj["bufferViews"][a["bufferView"]]
        off = bv.get("byteOffset",0)+a.get("byteOffset",0)
        comp = {"VEC3":3,"SCALAR":1}[a["type"]]
        dt = {5126:"<f4",5125:"<u4"}[a["componentType"]]
        arr = np.frombuffer(blob, dtype=dt, count=a["count"]*comp, offset=off)
        return arr.reshape(-1,comp) if comp>1 else arr
    return acc(0).astype(float), acc(1).astype(int).reshape(-1,3)

PAL = {
    "core": ["#fbf948","#ffffc8","#ceceb5"],
    "ring": ["#baa315","#bda518","#d8b92a"],
    "molten": ["#74180d","#da2e1a","#d8491a","#d8841a"],
    "rock": ["#1d0000","#261a00","#2e1800","#3c1a00","#853b0e"],
}
hex2rgb = lambda h: np.array([int(h[i:i+2],16) for i in (1,3,5)], float)

def jitter(x,y,z):
    n = np.sin(x*12.9898 + y*78.233 + z*37.719)*43758.5453
    return n - np.floor(n)

BOWL_C = np.array([0.0144, 0.2433, 0.1965])
BOWL_A = np.array([-0.0836, 0.3883, 0.9177])
BOWL_R = 0.1316

def paint(P, I):
    v0,v1,v2 = P[I[:,0]],P[I[:,1]],P[I[:,2]]
    cent = (v0+v1+v2)/3
    n = np.cross(v1-v0, v2-v0)
    ln = np.linalg.norm(n,axis=1,keepdims=True); ln[ln==0]=1; n = n/ln
    span = float((P.max(0)-P.min(0)).max())
    bowl = BOWL_C*span
    mouth = BOWL_R*span
    miny = P[:,1].min(); spany = max(1e-6, P[:,1].max()-miny)
    reach = np.linalg.norm(cent-bowl, axis=1)/mouth
    facing = n @ (BOWL_A/np.linalg.norm(BOWL_A))
    h = (cent[:,1]-miny)/spany
    r = jitter(cent[:,0],cent[:,1],cent[:,2])
    cols = np.zeros((len(I),3))
    for i in range(len(I)):
        if reach[i] < 0.8 and facing[i] > -0.35:
            c = PAL["core"][0 if r[i]<0.5 else 1 if r[i]<0.82 else 2]
        elif reach[i] < 1.08:
            c = PAL["ring"][0] if r[i]<0.45 else PAL["molten"][3]
        elif reach[i] < 1.4:
            c = PAL["molten"][2] if r[i]<0.3 else PAL["molten"][0]
        elif r[i] < 0.07:
            c = PAL["molten"][1]
        elif h[i] < 0.1:
            c = PAL["rock"][0 if r[i]<0.6 else 1]
        else:
            lit = n[i,1] > 0.45
            c = PAL["rock"][(2 if r[i]<0.6 else 3) if lit else (0 if r[i]<0.55 else 1)]
        cols[i] = hex2rgb(c)
    return cols, n, cent

def look_at(eye, target, up=np.array([0,1,0.])):
    f = target-eye; f/=np.linalg.norm(f)
    s = np.cross(f,up); s/=np.linalg.norm(s)
    u = np.cross(s,f)
    M = np.eye(4); M[0,:3]=s; M[1,:3]=u; M[2,:3]=-f
    M[:3,3] = -M[:3,:3]@eye
    return M

def render(P, I, cols, normals, eye, target, W=430, H=330, fov=42.0, ambient=0.62):
    V = look_at(np.array(eye,float), np.array(target,float))
    hom = np.c_[P, np.ones(len(P))]
    cam = (V@hom.T).T[:,:3]
    f = 1/np.tan(np.radians(fov)/2)
    z = -cam[:,2]
    z[z<1e-4] = 1e-4
    sx = (cam[:,0]*f/z*0.5+0.5)*W
    sy = (1-(cam[:,1]*f*(W/H)/z*0.5+0.5))*H
    img = np.zeros((H,W,3)); zb = np.full((H,W), 1e9)
    order = np.argsort(-((P[I[:,0]]+P[I[:,1]]+P[I[:,2]])/3 - eye).__abs__().sum(1))
    lightdir = np.array([0.4,0.8,0.5]); lightdir/=np.linalg.norm(lightdir)
    for t in order:
        tri = I[t]
        xs, ys, zs = sx[tri], sy[tri], z[tri]
        lam = max(0.0, float(normals[t]@lightdir))
        shade = ambient + (1-ambient)*lam
        col = np.clip(cols[t]*shade, 0, 255)
        minx, maxx = int(max(0,np.floor(xs.min()))), int(min(W-1,np.ceil(xs.max())))
        miny, maxy = int(max(0,np.floor(ys.min()))), int(min(H-1,np.ceil(ys.max())))
        if minx>maxx or miny>maxy: continue
        yy, xx = np.mgrid[miny:maxy+1, minx:maxx+1]
        d = ((ys[1]-ys[2])*(xs[0]-xs[2]) + (xs[2]-xs[1])*(ys[0]-ys[2]))
        if abs(d) < 1e-9: continue
        w0 = ((ys[1]-ys[2])*(xx+0.5-xs[2]) + (xs[2]-xs[1])*(yy+0.5-ys[2]))/d
        w1 = ((ys[2]-ys[0])*(xx+0.5-xs[2]) + (xs[0]-xs[2])*(yy+0.5-ys[2]))/d
        w2 = 1-w0-w1
        m = (w0>=0)&(w1>=0)&(w2>=0)
        if not m.any(): continue
        zz = w0*zs[0]+w1*zs[1]+w2*zs[2]
        sub = zb[miny:maxy+1, minx:maxx+1]
        hit = m & (zz < sub)
        sub[hit] = zz[hit]
        img[miny:maxy+1, minx:maxx+1][hit] = col
    return Image.fromarray(img.astype(np.uint8))

P, I = load()
cols, normals, cent = paint(P, I)
size = max(P.max(0)-P.min(0))
P = P.copy()
P[:,0] -= (P[:,0].max()+P[:,0].min())/2
P[:,2] -= (P[:,2].max()+P[:,2].min())/2
P *= 1.7/size

VIEWS = [
    ("room  0,.62,2.5",   (0,0.62,2.5),   (0,0.34,0.1)),
    ("mouth .12,.52,1.15",(0.12,0.52,1.15),(0.024,0.414,0.334)),
    ("rake  2.05,.36,1.1",(2.05,0.36,1.1),(0,0.22,0.1)),
    ("back -.5,.75,-2.3", (-0.5,0.75,-2.3),(0,0.3,0)),
    ("wide  .35,1.25,3.7",(0.35,1.25,3.7),(0,0.28,0)),
    ("top    0,2.4,0.01", (0,2.4,0.01),   (0,0.2,0)),
]
tiles = [render(P, I, cols, normals, e, t) for _, e, t in VIEWS]
W,H = tiles[0].size
sheet = Image.new("RGB",(W*3, H*2),(11,8,6))
for k,im in enumerate(tiles):
    sheet.paste(im, ((k%3)*W, (k//3)*H))
out = pathlib.Path(__file__).parent / "forge-views.png"
sheet.save(out)
print("wrote", out, sheet.size)
print("labels:", " | ".join(v[0] for v in VIEWS))

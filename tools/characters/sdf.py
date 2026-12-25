"""Tiny SDF modelling kit: smooth primitives -> skinned, AO-shaded GLB. Y up, +Z forward."""
import numpy as np, json, struct
from skimage.measure import marching_cubes
import fast_simplification

V = lambda *a: np.array(a, dtype=np.float32)
def ell(p, c, r):
    q = p - V(*c); r = V(*r)
    k0 = np.linalg.norm(q / r, axis=1); k1 = np.linalg.norm(q / (r * r), axis=1)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
def cone(p, a, b, ra, rb, flat=None):
    a, b = V(*a), V(*b); ba = b - a
    t = np.clip((p - a) @ ba / (ba @ ba), 0, 1)
    d = p - (a + t[:, None] * ba)
    if flat is not None: d = d * V(*flat)
    return np.linalg.norm(d, axis=1) - (ra + (rb - ra) * t)
def curve(p, a, m, b, ra, rm, rb, n=6, k=.01):
    a, m, b = V(*a), V(*m), V(*b); ts = np.linspace(0, 1, n + 1); d = None
    P = [(1 - t) ** 2 * a + 2 * t * (1 - t) * m + t * t * b for t in ts]
    R = [(1 - t) ** 2 * ra + 2 * t * (1 - t) * rm + t * t * rb for t in ts]
    for i in range(n):
        e = cone(p, P[i], P[i + 1], R[i], R[i + 1]); d = e if d is None else smin(d, e, k)
    return d
def smin(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def box(p, c, h, r=.0):
    q = np.abs(p - V(*c)) - V(*h) + r
    return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r

def srgb(h):
    c = np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]); return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)

def grad(f, p, e=.0015):
    g = np.stack([f(p + V(e, 0, 0)) - f(p - V(e, 0, 0)), f(p + V(0, e, 0)) - f(p - V(0, e, 0)), f(p + V(0, 0, e)) - f(p - V(0, 0, e))], 1)
    return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)

def mesh(f, lo, hi, h, tris):
    lo, hi = V(*lo), V(*hi); n = np.ceil((hi - lo) / h).astype(int) + 1
    ax = [lo[i] + h * np.arange(n[i], dtype=np.float32) for i in range(3)]
    vol = np.empty(n, np.float32)
    yy, zz = np.meshgrid(ax[1], ax[2], indexing='ij')
    for s in range(0, n[0], 24):
        xs = ax[0][s:s + 24]; m = len(xs)
        P = np.empty((m, n[1], n[2], 3), np.float32)
        P[..., 0] = xs[:, None, None]; P[..., 1] = yy; P[..., 2] = zz
        vol[s:s + 24] = f(P.reshape(-1, 3)).reshape(m, n[1], n[2])
    v, t, _, _ = marching_cubes(vol, 0, spacing=(h, h, h)); v = (v + lo).astype(np.float32); t = t[:, ::-1]
    if len(t) > tris: v, t = fast_simplification.simplify(v, t.astype(np.int32), target_reduction=1 - tris / len(t), agg=4)
    nrm = grad(f, v)
    fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    if (fn * nrm[t[:, 0]]).sum() < 0: t = t[:, ::-1]
    return v, nrm, t.astype(np.uint32)

class Char:
    def __init__(s, bones):
        s.bones = bones; s.names = [b[0] for b in bones]; s.pos = {b[0]: V(*b[2]) for b in bones}; s.parent = {b[0]: b[1] for b in bones}
        s.parts = []; s.fs = []; s.face = None
    def seg(s, n, tips):
        a = s.pos[n]; return a, V(*tips[n]) if n in tips else next((s.pos[c] for c in s.names if s.parent[c] == n), a + V(0, .05, 0))
    def weights(s, v, allow, tips, sharp=.045):
        W = np.zeros((len(v), len(s.names)), np.float32)
        for n in allow:
            a, b = s.seg(n, tips); ba = b - a; t = np.clip((v - a) @ ba / max(ba @ ba, 1e-6), 0, 1)
            r = .105 if n in ('hips', 'spine', 'chest') else .035
            W[:, s.names.index(n)] = 1 / (np.maximum(np.linalg.norm(v - a - t[:, None] * ba, axis=1) - r, 0) + .016)
        W = (W / W.max(1, keepdims=True)) ** 3.2
        return W / W.sum(1, keepdims=True)
    def add(s, f, lo, hi, h, tris, color, weight, occl=True):
        v, n, t = mesh(f, lo, hi, h, tris); s.addraw(v, n, t, color, weight)
        if occl: s.fs.append(f)
        return v, n, t
    def addraw(s, v, n, t, color, weight):
        c = color(v) if callable(color) else np.tile(srgb(color), (len(v), 1))
        W = weight(v) if callable(weight) else np.eye(len(s.names), dtype=np.float32)[np.full(len(v), s.names.index(weight))]
        s.parts.append([v, n, t, c.astype(np.float32), W])
    def ao(s, v, n):
        o = np.zeros(len(v), np.float32)
        for h, k in ((.012, 14), (.03, 8), (.07, 4.5)):
            p = v + n * h; d = np.min([f(p) for f in s.fs], axis=0); o += np.clip(h - d, 0, h) * k
        return np.clip(1 - o, .28, 1)
    def write(s, path, scale=1., face=None):
        v, n, c, W, T = [], [], [], [], []; off = 0
        for pv, pn, pt, pc, pw in s.parts:
            v.append(pv); n.append(pn); c.append(pc); W.append(pw); T.append(pt + off); off += len(pv)
        v, n, c, W, T = map(np.concatenate, (v, n, c, W, T))
        c = c * s.ao(v, n)[:, None]
        blob = b''; bv, acc = [], []
        def push(a, typ, comp, target=34962, mm=False, norm=False):
            nonlocal blob
            blob += b'\0' * (-len(blob) % 4); raw = a.tobytes()
            bv.append(dict(buffer=0, byteOffset=len(blob), byteLength=len(raw), **({'target': target} if target else {}))); blob += raw
            d = dict(bufferView=len(bv) - 1, componentType=comp, count=len(a), type=typ)
            if norm: d['normalized'] = True
            if mm: d['min'] = a.min(0).tolist(); d['max'] = a.max(0).tolist()
            acc.append(d); return len(acc) - 1
        def prim(v, n, T, W, c=None, uv=None, mat=0):
            j = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, j, 1); w = w / w.sum(1, keepdims=True); j[w < 1e-4] = 0
            q = np.round(w * 65535).astype(np.int64); q[:, 0] += 65535 - q.sum(1)
            at = dict(POSITION=push((v * scale).astype('<f4'), 'VEC3', 5126, mm=True), NORMAL=push(n.astype('<f4'), 'VEC3', 5126),
                      JOINTS_0=push(j.astype('u1'), 'VEC4', 5121), WEIGHTS_0=push(q.astype('<u2'), 'VEC4', 5123, norm=True))
            if c is not None: at['COLOR_0'] = push(np.c_[np.round(np.clip(c, 0, 1) * 65535), np.full(len(c), 65535)].astype('<u2'), 'VEC4', 5123, norm=True)
            if uv is not None: at['TEXCOORD_0'] = push(uv.astype('<f4'), 'VEC2', 5126)
            return dict(attributes=at, indices=push(T.reshape(-1).astype('<u4'), 'SCALAR', 5125, 34963), material=mat)
        meshes = [dict(name='body', primitives=[prim(v, n, T, W, c)])]
        if face: 
            fv, fn, ft, uv = face; FW = np.eye(len(s.names), dtype=np.float32)[np.full(len(fv), s.names.index('head'))]
            meshes.append(dict(name='face', primitives=[prim(fv, fn, ft, FW, uv=uv, mat=1)]))
        ib = np.stack([np.eye(4, dtype=np.float32) for _ in s.names])
        for i, b in enumerate(s.names): ib[i, 3, :3] = -s.pos[b] * scale
        ibm = push(ib.reshape(len(ib), 16).astype('<f4'), 'MAT4', 5126, None)
        nodes = []
        for b in s.names:
            p = s.pos[b] - (s.pos[s.parent[b]] if s.parent[b] else 0)
            k = [s.names.index(c) for c in s.names if s.parent[c] == b]
            nodes.append(dict(name=b, translation=(p * scale).tolist(), **({'children': k} if k else {})))
        base = len(nodes)
        for i, m in enumerate(meshes): nodes.append(dict(name=m['name'], mesh=i, skin=0))
        g = dict(asset=dict(version='2.0'), scene=0, scenes=[dict(nodes=[0] + [base + i for i in range(len(meshes))])], nodes=nodes, meshes=meshes,
                 skins=[dict(joints=list(range(len(s.names))), inverseBindMatrices=ibm, skeleton=0)],
                 materials=[dict(name='body', pbrMetallicRoughness=dict(metallicFactor=0, roughnessFactor=.8)), dict(name='face', alphaMode='BLEND', pbrMetallicRoughness=dict(metallicFactor=0, roughnessFactor=.6))],
                 accessors=acc, bufferViews=bv, buffers=[dict(byteLength=len(blob))])
        js = json.dumps(g, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); blob += b'\0' * (-len(blob) % 4)
        with open(path, 'wb') as fh:
            fh.write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + blob)
        print(path, 'verts', len(v), 'tris', len(T), 'KB', (28 + len(js) + len(blob)) // 1024)

def facepatch(f, head, half=.15, cy=1.36, h=.004, ymin=1.2):
    v, n, t = mesh(f, (-half, cy - half, .02), (half, cy + half, .36), h, 5000)
    v = v + n * .0075
    keep = (n[t][:, :, 2].mean(1) > .12); t = t[keep]; u, inv = np.unique(t, return_inverse=True)
    v, n, t = v[u], n[u], inv.reshape(-1, 3).astype(np.uint32)
    return v, n, t, np.c_[(v[:, 0] + half) / (2 * half), 1 - (v[:, 1] - cy + half) / (2 * half)]

def flower(c, nrm, r, petals=6, col='#F06FA8', core='#F6D06A', up=(0, 1, 0)):
    """flat flower built from squashed low-poly ellipsoids; returns list of (v,n,t,colour)"""
    nrm = V(*nrm) / np.linalg.norm(nrm); a = np.cross(V(*up), nrm); a /= np.linalg.norm(a); b = np.cross(nrm, a); out = []
    def blob(cen, ax, sz, colr, seg=8, ring=5):
        th = np.linspace(0, np.pi, ring + 1); ph = np.linspace(0, 2 * np.pi, seg, endpoint=False)
        S = np.array([[np.sin(x) * np.cos(y), np.sin(x) * np.sin(y), np.cos(x)] for x in th for y in ph], np.float32)
        M = np.stack(ax); v = cen + (S * V(*sz)) @ M; n = (S / V(*sz)) @ M; n /= np.linalg.norm(n, axis=1, keepdims=True)
        t = []
        for i in range(ring):
            for j in range(seg):
                p, q = i * seg + j, i * seg + (j + 1) % seg; t += [[p, p + seg, q], [q, p + seg, q + seg]]
        out.append((v.astype(np.float32), n.astype(np.float32), np.array(t, np.uint32), np.tile(srgb(colr), (len(v), 1))))
    for i in range(petals):
        w = 2 * np.pi * i / petals; d = np.cos(w) * a + np.sin(w) * b; e = -np.sin(w) * a + np.cos(w) * b
        blob(V(*c) + d * r * .58 + nrm * r * .12, [d, e, nrm], (r * .5, r * .27, r * .12), col)
    blob(V(*c) + nrm * r * .2, [a, b, nrm], (r * .2, r * .2, r * .16), core)
    return out

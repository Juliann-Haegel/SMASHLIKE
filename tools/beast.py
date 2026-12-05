#!/usr/bin/env python3
# Sculpte Bako (bête velue) en un maillage continu, sans modèle externe : le corps est une surface implicite
# (masses fondues les unes dans les autres), découpée en polygones, puis habillée (matières, ombres de creux),
# attachée à un squelette et écrite dans src/models.js au même format que les modèles importés.
# Usage : python3 tools/beast.py [taille de maille, 0.018 par défaut]   puis node build.js
import sys, os, re, json, io, base64
import numpy as np
from PIL import Image

CELL = float(sys.argv[1]) if len(sys.argv) > 1 else 0.018
A3 = lambda *v: np.array(v, dtype=np.float64)
nrm_ = lambda v: v / np.linalg.norm(v)

# ---------- squelette (gauche du personnage = +x, face = +z, pieds à y = 0, hauteur ≈ 1,7) ----------
S, E, W = A3(0.37, 1.37, 0.0), A3(0.56, 1.05, -0.03), A3(0.70, 0.76, 0.05)          # épaule, coude, poignet
H, K, AN = A3(0.13, 0.85, 0.0), A3(0.17, 0.47, 0.035), A3(0.18, 0.11, -0.01)        # hanche, genou, cheville
AD = nrm_(W - E)
NAMES = ['Root', 'Hips', 'Spine', 'Neck', 'LeftArm', 'LeftForeArm', 'LeftHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot',
         'RightArm', 'RightForeArm', 'RightHand', 'RightUpLeg', 'RightLeg', 'RightFoot']
PARENT = [-1, 0, 1, 2, 2, 4, 5, 1, 7, 8, 2, 10, 11, 1, 13, 14]
MX = A3(-1, 1, 1)
BIND = np.array([A3(0, 0, 0), A3(0, 0.86, 0), A3(0, 0.98, 0), A3(0, 1.43, 0.01), S, E, W, H, K, AN, S * MX, E * MX, W * MX, H * MX, K * MX, AN * MX])

# ---------- briques de la surface implicite ----------
def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def ell(P, c, r):
    q = (P - c) / r; k0 = np.linalg.norm(q, axis=1); k1 = np.linalg.norm(q / r, axis=1); return k0 * (k0 - 1) / np.maximum(k1, 1e-9)
def cap(P, a, b, ra, rb):
    pa = P - a; ba = b - a; h = np.clip(pa @ ba / (ba @ ba), 0, 1); return np.linalg.norm(pa - h[:, None] * ba, axis=1) - (ra + (rb - ra) * h)
def sstep(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

# doigts et orteils : (base, milieu, pointe de griffe)
FING = []
for zo in (-0.036, 0.0, 0.036):
    b = W + AD * 0.14 + A3(0, 0, zo * 1.2); fd = nrm_(AD + A3(0, 0, zo * 4)); m = b + fd * 0.08; FING.append((b, m, m + nrm_(fd + A3(-0.6, -0.1, 0)) * 0.125))
TB = W + AD * 0.055 + A3(-0.012, 0, 0.05); TM = TB + nrm_(A3(-0.2, -0.5, 0.8)) * 0.065; TT = TM + nrm_(A3(-0.5, -0.6, 0.5)) * 0.09
TOES = [(A3(0.19 + dx, 0.036, 0.165), A3(0.19 + dx * 1.5, 0.034, 0.235), A3(0.19 + dx * 1.8, 0.01, 0.335)) for dx in (-0.047, 0.0, 0.047)]
EYE = A3(0.052, 1.572, 0.19); FACE_C, FACE_R = A3(0, 1.525, 0.2), A3(0.118, 0.125, 0.14); CHEST_C, CHEST_R = A3(0, 1.13, 0.2), A3(0.2, 0.27, 0.17)
MOUTH_C, MOUTH_R = A3(0, 1.474, 0.215), A3(0.078, 0.018, 0.075)

def clump(P):                                                                        # mèches de poil : crêtes qui descendent
    x, y, z = P[:, 0], P[:, 1], P[:, 2]
    a = np.sin(x * 60 + 1.7 * np.sin(y * 9 + z * 13)) * np.sin(z * 56 + 1.9 * np.sin(y * 11 + x * 17) + 1.0)
    b = np.sin(x * 31 + y * 6 + 2 * np.sin(z * 24 + y * 4))
    return 0.62 * (1 - np.abs(a)) + 0.38 * (0.5 + 0.5 * b)

def parts(P):
    """Distances aux grandes régions (côté gauche replié sur le droit par symétrie)."""
    Q = P.copy(); Q[:, 0] = np.abs(Q[:, 0])
    k = 0.045
    body = ell(Q, A3(0, 0.88, 0.0), A3(0.205, 0.15, 0.15))
    for c, r in [((0, 1.03, 0.02), (0.2, 0.17, 0.16)), ((0, 1.22, 0.02), (0.265, 0.19, 0.185)), ((0.11, 1.255, 0.105), (0.13, 0.1, 0.09)),
                 ((0, 1.385, -0.055), (0.24, 0.12, 0.15)), ((0.2, 1.15, -0.045), (0.1, 0.17, 0.12)), ((0, 1.45, 0.0), (0.115, 0.1, 0.115)),
                 ((0.365, 1.375, 0.0), (0.12, 0.11, 0.115)), ((0.1, 0.86, -0.07), (0.12, 0.12, 0.11))]:
        body = smin(body, ell(Q, A3(*c), A3(*r)), k)
    arm = smin(cap(Q, S, E, 0.088, 0.078), cap(Q, S + (E - S) * 0.25, S + (E - S) * 0.7, 0.096, 0.09), 0.03)
    arm = smin(arm, smin(cap(Q, E, W, 0.082, 0.058), cap(Q, E, E + (W - E) * 0.62, 0.092, 0.074), 0.03), 0.03)
    leg = smin(cap(Q, H, K, 0.122, 0.088), cap(Q, K, AN, 0.088, 0.062), 0.035)
    leg = smin(leg, ell(Q, A3(0.175, 0.33, -0.035), A3(0.07, 0.105, 0.072)), 0.03)
    # main : paume, trois doigts griffus, pouce
    hand = ell(Q, W + AD * 0.075, A3(0.046, 0.088, 0.064)); claw = np.full(len(Q), 9.0)
    for b, m, t in FING + [(TB, TM, TT)]:
        hand = smin(hand, cap(Q, b - AD * 0.03, m, 0.031, 0.027), 0.012); claw = np.minimum(claw, cap(Q, m, t, 0.025, 0.005))
    # pied : semelle, talon, trois orteils griffus
    foot = smin(ell(Q, A3(0.19, 0.052, 0.075), A3(0.075, 0.052, 0.13)), ell(Q, A3(0.18, 0.058, -0.035), A3(0.06, 0.058, 0.065)), 0.03)
    for b, m, t in TOES:
        foot = smin(foot, cap(Q, b - A3(0, 0, 0.05), m, 0.031, 0.027), 0.014); claw = np.minimum(claw, cap(Q, m, t, 0.027, 0.005))
    # tête : crâne, arcade, mufle, mâchoire, nez, pommettes, poils qui encadrent la face
    head = ell(Q, A3(0, 1.57, 0.045), A3(0.125, 0.14, 0.14))
    for c, r in [((0, 1.604, 0.16), (0.118, 0.036, 0.06)), ((0, 1.497, 0.15), (0.09, 0.064, 0.09)), ((0, 1.45, 0.13), (0.08, 0.042, 0.082)),
                 ((0, 1.538, 0.222), (0.038, 0.026, 0.03)), ((0.08, 1.535, 0.135), (0.044, 0.038, 0.046))]:
        head = smin(head, ell(Q, A3(*c), A3(*r)), 0.025)
    hair = smin(ell(Q, A3(0.12, 1.5, -0.01), A3(0.05, 0.14, 0.1)), ell(Q, A3(0, 1.5, -0.07), A3(0.13, 0.15, 0.1)), 0.04)
    return Q, dict(body=body, arm=arm, leg=leg, hand=hand, foot=foot, claw=claw, head=head, hair=hair)

def masks(Q, d):
    face = sstep(0.0, 0.3, 1 - np.linalg.norm((Q - FACE_C) / FACE_R, axis=1))
    hand = 1 - sstep(0.0, 0.03, np.minimum(d['hand'], d['claw'])); foot = 1 - sstep(0.0, 0.025, np.minimum(d['foot'], d['claw'] + 0.0))
    foot = foot * (Q[:, 1] < 0.3); hand = hand * (Q[:, 1] > 0.3)
    n = np.sin(Q[:, 0] * 41 + Q[:, 1] * 23) * np.sin(Q[:, 1] * 37 + 1.3)
    chest = sstep(0.0, 0.24, 1 - np.linalg.norm((Q - CHEST_C) / CHEST_R, axis=1) + n * 0.05)
    return face, hand, foot, chest

def sdf(P, fur=True):
    Q, d = parts(P)
    f = smin(d['body'], d['arm'], 0.045); f = smin(f, d['leg'], 0.045)
    f = smin(f, smin(d['head'], d['hair'], 0.03), 0.035)
    if fur:
        face, hand, foot, chest = masks(Q, d)
        fm = np.clip(1 - face * 1.3 - chest * 0.55, 0, 1)
        f = f - fm * 0.017 * (clump(P) - 0.3)
    f = smin(f, smin(d['hand'], d['claw'], 0.006), 0.03); f = smin(f, smin(d['foot'], d['claw'], 0.006), 0.035)
    f = smax(f, -(np.linalg.norm(Q - EYE, axis=1) - 0.03), 0.014)                        # orbites creusées
    f = smax(f, -ell(Q, MOUTH_C, MOUTH_R), 0.008)                                        # gueule entrouverte
    return f

# ---------- découpe en polygones (filet de surface) ----------
lo = A3(-0.9, -0.04, -0.36); hi = A3(0.9, 1.78, 0.44)
n = np.ceil((hi - lo) / CELL).astype(int) + 1
ax = [lo[i] + np.arange(n[i]) * CELL for i in range(3)]
G = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3)
F = np.concatenate([sdf(G[i:i + 200000]) for i in range(0, len(G), 200000)]).reshape(n)
nx, ny, nz = n
C = lambda di, dj, dk: F[di:nx - 1 + di, dj:ny - 1 + dj, dk:nz - 1 + dk]
corners = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]
ins = sum((C(*c) < 0).astype(np.int32) for c in corners)
active = (ins > 0) & (ins < 8)
acc = np.zeros(active.shape + (3,)); cnt = np.zeros(active.shape)
for a in corners:
    for axis in range(3):
        if a[axis]: continue
        b = list(a); b[axis] = 1; fa, fb = C(*a), C(*b); cr = (fa < 0) != (fb < 0)
        t = np.where(cr, fa / np.where(cr, fa - fb, 1), 0); p = np.array(a, dtype=np.float64)[None, None, None, :] * np.ones(active.shape + (3,)); p[..., axis] += t
        acc += p * cr[..., None]; cnt += cr
ci = np.argwhere(active); V = lo + (ci + acc[active] / cnt[active][:, None]) * CELL
vid = -np.ones(active.shape, dtype=np.int64); vid[active] = np.arange(len(ci))
quads = []
inside = F < 0
for axis in range(3):
    o1, o2 = [a for a in range(3) if a != axis]
    sl = [slice(None)] * 3; sl[axis] = slice(0, n[axis] - 1); sl[o1] = slice(1, n[o1] - 1); sl[o2] = slice(1, n[o2] - 1)
    su = list(sl); su[axis] = slice(1, n[axis])
    cr = inside[tuple(sl)] != inside[tuple(su)]; e = np.argwhere(cr); e[:, o1] += 1; e[:, o2] += 1
    def cell(d1, d2): q = e.copy(); q[:, o1] += d1; q[:, o2] += d2; return vid[q[:, 0], q[:, 1], q[:, 2]]
    quads.append(np.stack([cell(-1, -1), cell(0, -1), cell(0, 0), cell(-1, 0)], 1))
quads = np.concatenate(quads); assert quads.min() >= 0
T = np.concatenate([quads[:, [0, 1, 2]], quads[:, [0, 2, 3]]])

def grad(P, h=0.004):
    g = np.stack([sdf(P + A3(*d) * h) - sdf(P - A3(*d) * h) for d in ((1, 0, 0), (0, 1, 0), (0, 0, 1))], 1)
    return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
N = grad(V)
fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); flip = np.einsum('ij,ij->i', fn, N[T].mean(1)) < 0
T[flip] = T[flip][:, [0, 2, 1]]

# ---------- matières : coordonnée u = rampe de couleurs, v = clarté (creux assombris, mèches) ----------
Q, d = parts(V); face, hand, foot, chest = masks(Q, d)
lowf = np.sin(V[:, 0] * 13 + V[:, 1] * 7) * np.sin(V[:, 2] * 11 + V[:, 1] * 5 + 1)
u = 0.36 + 0.07 * lowf + 0.05 * (N[:, 1] > 0.3)
u = u + (0.79 - u) * chest
u = u + (0.63 - u) * np.clip(face * 1.2, 0, 1)
u = u + (0.67 - u) * np.maximum(hand, foot)
tip = np.clip(-d['claw'] / 0.012, 0, 1)
u = np.where((d['claw'] < 0.012) & (d['claw'] < np.minimum(d['hand'], d['foot']) + 0.003), 0.9, u)
u = np.where(np.linalg.norm(Q - EYE, axis=1) < 0.036, 0.08, u)
u = np.where(ell(Q, MOUTH_C, MOUTH_R * A3(1.05, 1.5, 1.0)) < 0.004, 0.02, u)
ao = 0.5 * np.clip(sdf(V + N * 0.05, False) / 0.05, 0, 1) + 0.5 * np.clip(sdf(V + N * 0.14, False) / 0.14, 0, 1)
v = np.clip(0.25 + 0.6 * ao + 0.12 * (clump(V) - 0.5) * (1 - np.maximum(face, np.maximum(hand, foot))), 0.02, 0.98)
v = np.where(u > 0.86, np.clip(0.42 + 0.4 * ao + 0.25 * tip, 0, 0.98), v)

# ---------- yeux et crocs : petites pièces nettes ajoutées au maillage ----------
def sphere(c, r, uu, vv, m=8):
    P_, T_ = [], []
    for i in range(m + 1):
        for j in range(m * 2): th, ph = np.pi * i / m, np.pi * j / m; P_.append([np.sin(th) * np.cos(ph), np.cos(th), np.sin(th) * np.sin(ph)])
    for i in range(m):
        for j in range(m * 2): a, b = i * m * 2 + j, i * m * 2 + (j + 1) % (m * 2); T_ += [[a, b, a + m * 2], [b, b + m * 2, a + m * 2]]
    P_ = np.array(P_); return c + P_ * r, P_, np.array(T_), uu, vv
def cone(base, tipp, r, uu, vv, m=8):
    dv = tipp - base; ax_ = nrm_(dv); s1 = nrm_(np.cross(ax_, A3(0.3, 0.2, 1))); s2 = np.cross(ax_, s1)
    ring = [base + (s1 * np.cos(a) + s2 * np.sin(a)) * r for a in np.arange(m) * 2 * np.pi / m]; P_ = np.array(ring + [tipp, base])
    N_ = np.array([nrm_(p - base) for p in ring] + [ax_, -ax_]); T_ = []
    for j in range(m): T_ += [[j, (j + 1) % m, m], [(j + 1) % m, j, m + 1]]
    return P_, N_, np.array(T_), uu, vv
extra = []
for sx in (1, -1):
    extra.append(sphere(EYE * A3(sx, 1, 1) + A3(0, 0, -0.014), 0.0115, 0.93, 0.8))
    extra.append(sphere(EYE * A3(sx, 1, 1) + A3(-0.002 * sx, 0, -0.0045), 0.006, 0.08, 0.2, 6))
    for x, ln in ((0.052, 0.04), (0.02, 0.02)): b = A3(x * sx, 1.49, 0.225 - x * 0.55); extra.append(cone(b, b + A3(0, -ln, 0.004), 0.009, 0.95, 0.9))
    b = A3(0.036 * sx, 1.458, 0.208); extra.append(cone(b, b + A3(0, 0.028, 0.004), 0.008, 0.95, 0.9))
nb = len(V); UV = np.stack([u, v], 1); neck_only = [False] * nb
for P_, N_, T_, uu, vv in extra:
    T_ = T_.copy(); fnn = np.cross(P_[T_[:, 1]] - P_[T_[:, 0]], P_[T_[:, 2]] - P_[T_[:, 0]]); fl = np.einsum('ij,ij->i', fnn, N_[T_].mean(1)) < 0; T_[fl] = T_[fl][:, [0, 2, 1]]
    T = np.concatenate([T, T_ + len(V)]); V = np.concatenate([V, P_]); N = np.concatenate([N, N_]); UV = np.concatenate([UV, np.tile([uu, vv], (len(P_), 1))])

# ---------- attaches au squelette ----------
def wdist(P):
    out = np.full((len(P), len(NAMES)), 9.0); x = P[:, 0]
    out[:, 1] = ell(P, A3(0, 0.86, 0), A3(0.24, 0.2, 0.18)); out[:, 2] = ell(P, A3(0, 1.2, 0), A3(0.3, 0.25, 0.21)); out[:, 3] = ell(P, A3(0, 1.57, 0.04), A3(0.14, 0.17, 0.16))
    for side, sgn, o in (('Left', 1, 4), ('Right', -1, 10)):
        m = A3(sgn, 1, 1); pen = np.where(x * sgn < -0.015, 9.0, 0.0)
        out[:, o] = cap(P, S * m, E * m, 0.1, 0.085) + pen; out[:, o + 1] = cap(P, E * m, W * m, 0.085, 0.06) + pen; out[:, o + 2] = cap(P, W * m, (W + AD * 0.22) * m, 0.06, 0.07) + pen
        out[:, o + 3] = cap(P, H * m, K * m, 0.12, 0.09) + pen; out[:, o + 4] = cap(P, K * m, AN * m, 0.09, 0.065) + pen; out[:, o + 5] = ell(P, A3(0.19 * sgn, 0.05, 0.08), A3(0.09, 0.07, 0.2)) + pen
    return out
D = wdist(V); D[nb:, :] = 9.0; D[nb:, 3] = 0.0
Wt = np.exp(-(D - D.min(1, keepdims=True)) / 0.028); Wt[Wt < 0.03] = 0
order = np.argsort(-Wt, 1)[:, :4]; JN = order.astype(np.uint8); WT = np.take_along_axis(Wt, order, 1); WT = WT / WT.sum(1, keepdims=True)

# ---------- texture : rampe de matières × clarté ----------
STOPS = [(0.0, (46, 9, 12)), (0.08, (20, 12, 9)), (0.25, (36, 23, 16)), (0.4, (64, 41, 27)), (0.5, (94, 62, 40)), (0.63, (136, 108, 88)),
         (0.79, (198, 181, 158)), (0.9, (228, 214, 180)), (1.0, (246, 249, 255))]
xs_ = np.linspace(0, 1, 256); ramp = np.stack([np.interp(xs_, [s[0] for s in STOPS], [s[1][c] for s in STOPS]) for c in range(3)], 1)
tex = np.clip(ramp[None, :, :] * (0.3 + 0.95 * np.linspace(0, 1, 256))[:, None, None], 0, 255).astype(np.uint8)
buf = io.BytesIO(); Image.fromarray(tex, 'RGB').save(buf, 'JPEG', quality=92)

# ---------- écriture ----------
V[:, 1] -= V[:, 1].min(); plo, phi = V.min(0), V.max(0)
qp = np.round((V - plo) / (phi - plo) * 65535).astype(np.uint16); qn = np.round(N / np.maximum(1e-6, np.linalg.norm(N, axis=1, keepdims=True)) * 127).astype(np.int8)
quv = np.round(np.clip(UV, 0, 1) * 65535).astype(np.uint16); qw = np.round(WT * 255).astype(np.uint8)
assert len(V) < 65536
b64 = lambda a: base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
entry = {'lo': [round(float(x), 5) for x in plo], 'hi': [round(float(x), 5) for x in phi], 'nv': int(len(V)), 'ni': int(T.size), 'names': NAMES, 'parent': PARENT,
         'bind': [round(float(x), 5) for x in BIND.reshape(-1)], 'pos': b64(qp), 'nrm': b64(qn), 'uv': b64(quv), 'jn': b64(JN), 'wt': b64(qw), 'idx': b64(T.astype(np.uint16).reshape(-1)),
         'tex': 'data:image/jpeg;base64,' + base64.b64encode(buf.getvalue()).decode(), 'fur': 1}
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../src/models.js')
cur = json.loads(re.search(r'const MODELS = (\{.*\});', open(out).read(), re.S).group(1))
cur['ape'] = entry
open(out, 'w').write('// Fichier généré par tools/model.py et tools/beast.py — ne pas modifier à la main.\nconst MODELS = ' + json.dumps(cur, separators=(',', ':')) + ';\n')
print('ape : sommets', len(V), 'triangles', len(T), 'maille', CELL, '→ models.js', os.path.getsize(out) // 1024, 'Ko')

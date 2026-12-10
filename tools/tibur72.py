# Texture peinte de Tibur (modèle « Pirate », Quaternius, CC0). Le modèle d'origine n'a que huit aplats de couleur :
# chaque sommet pointe sur une pastille unie. Ici le modèle est redéplié (tête, chapeau, manteau, manches, jambes, pilon,
# sabre… chacun sa case dans la texture) puis peint : visage, bandeau sur l'œil, barbe naissante, chemise rayée, boutons,
# revers de manche, pantalon de toile, botte, bois du pilon, lame, garde et fusée du sabre.
# La tenue de base et les trois tenues de rechange sont écrites dans src/models.js (seul le modèle « pirate » y change).
#   python3 -I tools/tibur72.py <models.js d'avant la v72, où le pirate est encore en aplats> [dossier d'aperçus]
# Le fichier d'entrée doit être la version d'avant ce redépliage (git show 95866ea:src/models.js) : l'outil y lit
# quel sommet porte quelle couleur. Le résultat est écrit dans src/models.js à côté de ce script.
import sys, json, io, base64, os, math
import numpy as np
from PIL import Image

SRC = sys.argv[1]; PREV = sys.argv[2] if len(sys.argv) > 2 else None
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'models.js')
S = 1024; SS = 2                                    # taille de la texture, suréchantillonnage à la peinture
TAU = 2 * math.pi

def load(path):
    s = open(path).read(); a = s.index('const MODELS = ') + len('const MODELS = ')
    return s[:a], json.loads(s[a:s.rindex(';')])
_, M0 = load(SRC); m = M0['pirate']; nv = m['nv']
raw = lambda k: base64.b64decode(m[k])
qpos = np.frombuffer(raw('pos'), '<u2').reshape(nv, 3); qnrm = np.frombuffer(raw('nrm'), 'i1').reshape(nv, 3)
quv = np.frombuffer(raw('uv'), '<u2').reshape(nv, 2); jn = np.frombuffer(raw('jn'), 'u1').reshape(nv, 4); qwt = np.frombuffer(raw('wt'), 'u1').reshape(nv, 4)
idx = np.frombuffer(raw('idx'), '<u2').reshape(-1, 3)
lo = np.array(m['lo']); hi = np.array(m['hi']); P = lo + qpos / 65535 * (hi - lo); NR = qnrm / 127.0
uv0 = quv / 65535
assert uv0[:, 1].max() > 0.95 and len(set(np.round(uv0[uv0[:, 1] > 0.93, 0] * 16 - 0.5).astype(int))) <= 8, 'ce fichier est déjà redéplié : donner la version d’avant la v72'
body = uv0[:, 1] > 0.93; mat = np.where(body, np.floor(uv0[:, 0] * 16).astype(int), -1)   # 0 manteau 1 écru 2 peau 3 or 4 brun 5 blanc 6 noir 7 rouge, -1 sabre
NAMES = m['names']; ARMB = [NAMES.index(b) for b in ('UpperArmL', 'LowerArmL', 'FistL', 'UpperArmR', 'LowerArmR', 'FistR')]
armw = (np.isin(jn, ARMB) * qwt).sum(1) / 255.0

# ---------- cases de la texture : (x, y, largeur, hauteur) en pixels, cyc = la coordonnée u fait le tour ----------
G = 8; EXT = 1.3                                     # marge de chaque case ; une case « qui fait le tour » est peinte jusqu'à u = 1,3
TILES = {
    'head': (0, 0, 448, 256, True), 'hat': (448, 0, 320, 256, True), 'eyes': (768, 0, 256, 112, False), 'band': (768, 112, 256, 144, True),
    'coat': (0, 256, 512, 384, True), 'legs': (512, 256, 256, 384, True), 'shirt': (768, 256, 128, 384, False), 'peg': (896, 256, 128, 384, True),
    'sleeve': (0, 640, 256, 192, True), 'arm': (256, 640, 256, 192, True), 'cuff': (512, 640, 128, 192, True), 'gold': (640, 640, 64, 192, False),
    'belt': (704, 640, 320, 64, False), 'sword': (0, 832, 1024, 192, False),
}
cl = lambda x: np.clip(x, 0, 1)
HEAD_Y = (1.42, 0.90); HAT_Y = (1.71, 1.27); BAND_Y = (1.37, 1.09); COAT_Y = (0.95, 0.37); LEG_Y = (0.42, 0.0); PEG_Y = (0.26, 0.0)
ARM_AX = (0.85, -0.005); LEG_AX = (0.117, -0.01); COAT_AX = -0.03
SW_Z = (-0.33, 0.99); SW_X = (-0.80, -0.42)
def uv_of(chart, p, n, sgn):
    x, y, z = p; span = lambda v, r: (r[0] - v) / (r[0] - r[1])
    if chart == 'head': return math.atan2(x, z) / TAU + 0.5, span(y, HEAD_Y)
    if chart == 'hat': return math.atan2(x, z) / TAU + 0.5, span(y, HAT_Y)
    if chart == 'band': return math.atan2(x, z) / TAU + 0.5, span(y, BAND_Y)
    if chart == 'eyes': return (x + 0.18) / 0.36, (1.26 - y) / 0.15
    if chart == 'coat': return math.atan2(x, z - COAT_AX) / TAU + 0.5, span(y, COAT_Y)
    if chart == 'shirt': return (x + 0.08) / 0.16, (0.92 - y) / 0.38
    if chart == 'belt': return (x + 0.09) / 0.18, (0.565 - y) / 0.05
    ang = math.atan2(z - ARM_AX[1], y - ARM_AX[0]) / TAU + 0.5
    if chart == 'sleeve': return ang, (abs(x) - 0.16) / (0.54 - 0.16)
    if chart == 'cuff': return ang, (abs(x) - 0.50) / 0.07
    if chart == 'arm': return ang, (abs(x) - 0.53) / (0.74 - 0.53)
    if chart == 'legs': return math.atan2(x - sgn * LEG_AX[0], z - LEG_AX[1]) / TAU + 0.5, span(y, LEG_Y)
    if chart == 'peg': return math.atan2(x - LEG_AX[0], z - LEG_AX[1]) / TAU + 0.5, span(y, PEG_Y)
    if chart == 'gold': return 0.5, 0.5 - 0.45 * n[1]
    if chart == 'sword': return (z - SW_Z[0]) / (SW_Z[1] - SW_Z[0]), (x - SW_X[0]) / (SW_X[1] - SW_X[0])
    raise KeyError(chart)
def chart_of(t):
    k = mat[t[0]]; c = P[t].mean(0); aw = armw[t].mean()
    if k == -1: return 'sword'
    if k == 0: return 'sleeve' if aw > 0.5 else 'coat'
    if k == 1: return 'shirt' if abs(c[0]) < 0.25 else 'cuff'
    if k == 2: return 'arm' if aw > 0.5 else 'legs' if c[1] < 0.72 else 'head'      # le bassin, sous le manteau, est du pantalon lui aussi
    if k == 3: return 'gold'
    if k == 4: return 'peg' if c[1] < 0.3 else 'belt'
    return {5: 'eyes', 6: 'hat', 7: 'band'}[k]

# ---------- nouveau dépliage : un sommet par (sommet d'origine, case, jambe, côté de la couture) ----------
verts = {}; new_idx = []; new_uv = []; src_of = []
for t in idx:
    ch = chart_of(t); cyc = TILES[ch][4]; sgn = 1 if P[t, 0].mean() >= 0 else -1
    uvs = [list(uv_of(ch, P[i], NR[i], sgn)) for i in t]
    shift = [0, 0, 0]
    if cyc and max(u for u, _ in uvs) - min(u for u, _ in uvs) > 0.5: shift = [1 if u < 0.5 else 0 for u, _ in uvs]
    for i, (u, v), sh in zip(t, uvs, shift):
        key = (int(i), ch, sgn if ch == 'legs' else 0, sh)
        if key not in verts:
            x0, y0, w, h, _ = TILES[ch]; uu = cl((u + sh) / (EXT if cyc else 1.0)); vv = cl(v)
            verts[key] = len(src_of); src_of.append(int(i)); new_uv.append(((x0 + G + uu * (w - 2 * G)) / S, (y0 + G + vv * (h - 2 * G)) / S))
        new_idx.append(verts[key])
src_of = np.array(src_of); NV = len(src_of); assert NV < 65536
b64 = lambda a: base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
new = dict(m); new['nv'] = NV
new['pos'] = b64(qpos[src_of]); new['nrm'] = b64(qnrm[src_of]); new['jn'] = b64(jn[src_of]); new['wt'] = b64(qwt[src_of])
new['uv'] = b64(np.round(np.array(new_uv) * 65535).astype('<u2')); new['idx'] = b64(np.array(new_idx, '<u2'))

# ---------- peinture ----------
rng = np.random.default_rng(72)
def hexc(h): return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255.0
def sm(x, a, b): t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t)
def mix(a, b, k): k = k[..., None] if isinstance(k, np.ndarray) and k.ndim == 2 else k; return a * (1 - k) + b * k
def shade(c, k): k = k[..., None] if isinstance(k, np.ndarray) else k; return np.where(k > 1, c + (1 - c) * (k - 1), c * k)
def lum(c): return float(np.dot(c, [0.3, 0.59, 0.11]))
_nz = {}
def noise(U, V, fx, fy, seed=0):                    # bruit doux, périodique en u
    key = (fx, fy, seed)
    if key not in _nz: _nz[key] = np.random.default_rng(1000 + seed * 7 + fx * 31 + fy).random((fy + 2, fx))
    g = _nz[key]; x = (U % 1.0) * fx; y = cl(V) * fy; x0 = np.floor(x).astype(int); y0 = np.floor(y).astype(int); fxr = x - x0; fyr = y - y0
    fxr = fxr * fxr * (3 - 2 * fxr); fyr = fyr * fyr * (3 - 2 * fyr); x1 = (x0 + 1) % fx; x0 %= fx
    return (g[y0, x0] * (1 - fxr) + g[y0, x1] * fxr) * (1 - fyr) + (g[y0 + 1, x0] * (1 - fxr) + g[y0 + 1, x1] * fxr) * fyr
def wrap(d): return (d + 0.5) % 1.0 - 0.5             # écart sur une coordonnée qui fait le tour
def fill(c, U): return np.broadcast_to(np.asarray(c, float), U.shape + (3,)).copy()

def paint_head(U, V, p):
    th = wrap(U - 0.5) * TAU; y = HEAD_Y[0] - V * (HEAD_Y[0] - HEAD_Y[1]); R = 0.22; ax = th * R       # ax : distance le long du tour de tête
    skin = p['skin']; c = fill(skin, U)
    c = shade(c, 1.07 - 0.16 * sm(y, 1.22, 0.96) + 0.05 * (noise(U, V, 9, 6, 1) - 0.5))                # plus clair au front, plus chaud vers le menton
    c = shade(c, 1 - 0.10 * sm(np.abs(th), 1.9, 2.9))                                                  # nuque un peu plus sombre
    for s in (-1, 1): c = mix(c, skin * np.array([1.0, 0.72, 0.66]), 0.42 * cl(1 - np.hypot((ax - s * 0.135) / 0.055, (y - 1.085) / 0.04)))   # pommettes
    stub = sm(y, 1.135, 1.07) * (1 - sm(np.abs(th), 1.75, 2.25)) * (0.75 + 0.25 * noise(U, V, 48, 40, 2))
    c = mix(c, skin * 0.50 + np.array([0.10, 0.09, 0.10]), 0.46 * stub)                                 # barbe de trois jours
    my = 1.045 - 0.020 * np.cos(cl(np.abs(ax + 0.01) / 0.085) * math.pi / 2) + 0.022 * sm(ax, -0.02, 0.085)   # bouche : un sourire en coin
    mouth = (1 - sm(np.abs(y - my), 0.006, 0.011)) * (1 - sm(np.abs(ax + 0.005), 0.075, 0.09))
    c = mix(c, np.array([0.30, 0.10, 0.09]), 0.9 * mouth)
    ex = 0.50 * R; d = np.hypot((ax - ex) / 0.075, (y - 1.158) / 0.07)                                  # bandeau sur l'œil gauche
    ys = np.where(ax < ex, 1.185 + 0.085 * cl((ex - ax) / 0.26), 1.185 + 0.05 * cl((ax - ex) / 0.40))    # la lanière monte sous le foulard
    strap = (1 - sm(np.abs(y - ys), 0.011, 0.016))
    c = mix(c, np.array([0.09, 0.08, 0.09]), 0.95 * strap)
    c = mix(c, np.array([0.08, 0.07, 0.08]), 1 - sm(d, 0.92, 1.0)); c = mix(c, np.array([0.22, 0.21, 0.24]), 0.6 * cl(1 - np.hypot((ax - ex + 0.02) / 0.03, (y - 1.185) / 0.022)))
    sc = (1 - sm(np.abs((ax + 0.155) - (y - 1.10) * 0.35), 0.004, 0.008)) * sm(y, 1.035, 1.06) * (1 - sm(y, 1.14, 1.165))   # balafre sur l'autre joue
    c = mix(c, skin * np.array([0.80, 0.52, 0.50]), 0.75 * sc)
    return c
def paint_eyes(U, V, p):
    x = U * 0.36 - 0.18; y = 1.26 - V * 0.15
    c = fill([0.16, 0.10, 0.07], U)                                                                      # sourcils bruns
    c = mix(c, np.array([0.07, 0.06, 0.07]), (y < 1.21).astype(float))                                   # œil sombre
    hl = cl(1 - np.hypot((x + 0.093) / 0.011, (y - 1.185) / 0.014)); c = mix(c, np.array([1, 1, 1.0]), sm(hl, 0.0, 0.5) * (x < 0) * (y < 1.21))
    return c
def paint_hat(U, V, p):
    th = wrap(U - 0.5) * TAU; y = HAT_Y[0] - V * (HAT_Y[0] - HAT_Y[1]); ax = th * 0.27
    c = fill(p['felt'], U); c = shade(c, 0.82 + 0.55 * sm(y, 1.30, 1.66) + 0.16 * (noise(U, V, 40, 30, 3) - 0.5))
    c = mix(c, p['band'] * 0.85, 1 - sm(np.abs(y - 1.325), 0.018, 0.024))                                  # galon au pied de la calotte
    bone = np.array([0.93, 0.90, 0.80]); cy = 1.485                                                       # tête de mort devant
    for s in (-1, 1):
        t = (ax * s + (y - cy + 0.012)) / 1.414; n_ = (ax * s - (y - cy + 0.012)) / 1.414
        c = mix(c, bone, (1 - sm(np.abs(n_), 0.007, 0.011)) * (1 - sm(np.abs(t), 0.062, 0.07)))
        c = mix(c, bone, 1 - sm(np.hypot(np.abs(t) - 0.066, n_), 0.011, 0.016))
    sk = np.minimum(np.hypot(ax / 0.036, (y - cy - 0.012) / 0.034), np.maximum(np.abs(ax) / 0.021, np.abs(y - cy + 0.022) / 0.018))
    c = mix(c, bone, 1 - sm(sk, 0.9, 1.05))
    for s in (-1, 1): c = mix(c, p['felt'] * 0.5, 1 - sm(np.hypot((ax - s * 0.015) / 0.010, (y - cy - 0.010) / 0.011), 0.85, 1.05))
    return c
def paint_band(U, V, p):
    th = wrap(U - 0.5) * TAU; y = BAND_Y[0] - V * (BAND_Y[0] - BAND_Y[1])
    c = fill(p['band'], U); c = shade(c, 0.80 + 0.30 * sm(y, 1.20, 1.33) + 0.10 * (noise(U, V, 30, 8, 4) - 0.5))
    c = shade(c, 1 - 0.14 * (1 - sm(np.abs(np.sin(th * 7 + y * 30)), 0.0, 0.35)) * sm(y, 1.30, 1.22))      # plis du nœud et des pans
    row = np.floor((y - 1.09) / 0.045); dx = wrap((th / TAU) * 14 + 0.5 * (row % 2)) / 14 * TAU * 0.24; dy = (y - 1.09) % 0.045 - 0.0225
    c = mix(c, p['dot'], 1 - sm(np.hypot(dx, dy), 0.009, 0.013))                                           # pois
    return c
def paint_coat(U, V, p):
    th = wrap(U - 0.5) * TAU; y = COAT_Y[0] - V * (COAT_Y[0] - COAT_Y[1]); coat = p['coat']
    c = fill(coat, U); c = shade(c, 0.84 + 0.20 * sm(y, 0.40, 0.92) + 0.10 * (noise(U, V, 22, 16, 5) - 0.5))
    fold = (0.5 + 0.5 * np.cos(th * 11 + 2.0 * noise(U, V, 6, 3, 6))) ** 3 * sm(y, 0.66, 0.42)           # plis de la basque
    c = shade(c, 1 - 0.30 * fold)
    c = shade(c, 1 - 0.22 * (1 - sm(np.abs(np.abs(th) - math.pi), 0.0, 0.07)) * sm(y, 0.62, 0.50))          # fente du dos
    c = shade(c, 1 - 0.18 * (1 - sm(np.abs(y - 0.585), 0.004, 0.012)) * sm(np.abs(th), 0.9, 1.1))            # couture de taille
    lap = sm(np.abs(th), 1.12, 1.02) * sm(y, 0.60, 0.64)                                                    # revers du col, plus sombre
    c = mix(c, p['coat2'], 0.85 * lap)
    for s in (-1, 1):
        for by in (0.61, 0.69, 0.77):                                                                       # boutons
            d = np.hypot((th - s * 1.26) * 0.16, y - by); c = mix(c, p['trim'] * 0.55, 1 - sm(d, 0.017, 0.021)); c = mix(c, p['trim'], 1 - sm(d, 0.012, 0.016))
            c = mix(c, np.ones(3), 0.7 * (1 - sm(np.hypot((th - s * 1.26) * 0.16 + 0.004, y - by - 0.005), 0.002, 0.006)))
        px = (th - s * 1.75) * 0.16; fl = np.maximum(np.abs(px) / 0.05, np.abs(y - 0.515 + 0.012 * np.cos(px / 0.05 * 1.4)) / 0.022)   # rabat de poche
        c = mix(c, p['trim'], (1 - sm(fl, 0.96, 1.08)) * sm(fl, 0.74, 0.86)); c = mix(c, p['coat2'], 0.6 * (1 - sm(fl, 0.74, 0.86)))
    return c
def paint_sleeve(U, V, p):
    ang = wrap(U - 0.5) * TAU; ax = 0.16 + V * (0.54 - 0.16)                                                # ang = 0 : dessus du bras
    c = fill(p['coat'], U); c = shade(c, 1.03 + (0.13 * np.cos(ang) - 0.08) * sm(ax, 0.20, 0.30) + 0.10 * (noise(U, V, 12, 10, 7) - 0.5))   # à l'épaule, même ton que le manteau
    c = shade(c, 1 - 0.22 * (0.5 + 0.5 * np.cos((ax - 0.30) * 95)) ** 4 * sm(ax, 0.22, 0.27) * (1 - sm(ax, 0.38, 0.42)))   # plis du coude
    cuff = sm(ax, 0.468, 0.474); c = mix(c, shade(fill(p['coat2'], U), 0.95 + 0.18 * np.cos(ang)), cuff)     # revers de manche
    for k in range(3):
        d = np.hypot(wrap(U - 0.5 - (k - 1) * 0.12) * TAU * 0.07, ax - 0.502); c = mix(c, p['trim'], (1 - sm(d, 0.010, 0.014)) * cuff)
    return c
def paint_shirt(U, V, p):
    x = U * 0.16 - 0.08; y = 0.92 - V * 0.38
    st = sm(np.abs(((y - 0.555) / 0.052) % 1.0 - 0.5), 0.20, 0.27)                                          # marinière
    c = mix(fill(p['stripe'], U), p['cream'], st); c = shade(c, 0.86 + 0.16 * sm(np.abs(x), 0.075, 0.02) + 0.05 * sm(y, 0.55, 0.9))
    lace = (1 - sm(np.abs(np.abs(x) - (y - 0.80) * 0.35), 0.004, 0.008)) * sm(y, 0.80, 0.815)                # échancrure lacée
    c = mix(c, p['cream'] * 0.45, 0.8 * lace)
    return c
def paint_cuff(U, V, p):
    ang = wrap(U - 0.5) * TAU
    c = fill(p['cream'], U); c = shade(c, 0.84 + 0.16 * np.cos(ang) - 0.16 * (0.5 + 0.5 * np.cos(ang * 9)) ** 3 * sm(V, 0.1, 0.9))   # dentelle plissée
    return c
def paint_arm(U, V, p):
    ang = wrap(U - 0.5) * TAU; ax = 0.53 + V * (0.74 - 0.53); skin = p['skin']
    c = fill(skin, U); c = shade(c, 0.90 + 0.14 * np.cos(ang) + 0.05 * (noise(U, V, 10, 8, 8) - 0.5))
    br = sm(ax, 0.565, 0.570) * (1 - sm(ax, 0.622, 0.627))                                                  # bracelet de cuir clouté
    c = mix(c, shade(fill(p['leather'], U), 0.85 + 0.25 * np.cos(ang)), br)
    c = mix(c, p['leather'] * 0.55, 0.8 * br * (1 - sm(np.abs(np.abs(ax - 0.596) - 0.022), 0.002, 0.005)))
    for k in range(6):
        d = np.hypot(wrap(U - (k + 0.5) / 6) * TAU * 0.06, ax - 0.596); c = mix(c, p['trim'], (1 - sm(d, 0.007, 0.010)) * br)
    c = shade(c, 1 - 0.12 * (0.5 + 0.5 * np.cos(ang * 4 + 0.6)) ** 6 * sm(ax, 0.685, 0.70))                  # doigts
    return c
def paint_legs(U, V, p):
    ps = wrap(U - 0.5) * TAU; y = LEG_Y[0] - V * (LEG_Y[0] - LEG_Y[1])
    pant = fill(p['pant'], U); pant = shade(pant, 0.82 + 0.22 * np.cos(ps * 0.5) ** 2 + 0.10 * (noise(U, V, 16, 20, 9) - 0.5))
    pant = mix(pant, p['pant2'], 0.55 * (1 - sm(np.abs(wrap(U * 6)), 0.10, 0.16)))                           # fines rayures de toile
    pant = shade(pant, 1 - 0.20 * (0.5 + 0.5 * np.cos((y - 0.23) * 120)) ** 4 * (1 - sm(y, 0.25, 0.29)))     # la toile bouffe au-dessus de la botte
    patch = np.maximum(np.abs(ps - 0.5) * 0.06 / 0.028, np.abs(y - 0.315) / 0.026)                            # une pièce cousue au genou
    pant = mix(pant, p['pant2'] * 0.9, 0.9 * (1 - sm(patch, 0.9, 1.0))); pant = mix(pant, p['pant'] * 0.45, 0.8 * (1 - sm(np.abs(patch - 1.0), 0.05, 0.12)) * (np.abs(wrap(ps * 4 + y * 60)) < 0.3))
    lea = p['leather']; boot = fill(lea, U); boot = shade(boot, 0.70 + 0.45 * np.cos((ps - 0.6) * 0.5) ** 6 + 0.08 * (noise(U, V, 12, 14, 10) - 0.5))
    boot = mix(boot, shade(fill(lea, U), 1.25 + 0.12 * np.cos(ps)), sm(y, 0.150, 0.156))                       # revers de la botte, plus clair
    boot = shade(boot, 1 - 0.45 * (1 - sm(np.abs(y - 0.150), 0.003, 0.008)))
    boot = shade(boot, 1 - 0.40 * (1 - sm(y, 0.012, 0.022)))                                                  # semelle
    bk = np.maximum(np.abs(ps) * 0.05 / 0.016, np.abs(y - 0.105) / 0.014)                                      # boucle
    boot = mix(boot, lea * 0.5, (1 - sm(np.abs(y - 0.105), 0.008, 0.012)) * 0.8); boot = mix(boot, p['trim'], (1 - sm(bk, 0.9, 1.05)) * sm(bk, 0.45, 0.6))
    return mix(boot, pant, sm(y, 0.196, 0.204))
def paint_peg(U, V, p):
    y = PEG_Y[0] - V * (PEG_Y[0] - PEG_Y[1]); wood = p['wood']
    g = noise(U * 1.0, V * 0.15, 26, 3, 11); c = fill(wood, U); c = shade(c, 0.74 + 0.5 * g + 0.10 * np.cos(wrap(U - 0.62) * TAU))   # fil du bois
    c = shade(c, 1 - 0.35 * (1 - sm(np.abs(noise(U, V * 0.3, 9, 2, 12) - 0.5), 0.0, 0.035)))
    iron = np.array([0.30, 0.31, 0.35])
    for by, hw in ((0.185, 0.016), (0.03, 0.02)):                                                            # frettes de fer
        k = 1 - sm(np.abs(y - by), hw, hw + 0.004); c = mix(c, shade(fill(iron, U), 0.8 + 0.5 * np.cos(wrap(U - 0.62) * TAU) ** 2), k)
    return c
def paint_gold(U, V, p):
    c = fill(p['trim'], U); return shade(c, 1.32 - 0.62 * V)
def paint_belt(U, V, p):
    x = U * 0.18 - 0.09; c = fill(p['leather'], U); c = shade(c, 1.1 - 0.35 * V)
    bk = np.maximum(np.abs(x) / 0.022, np.abs(V - 0.5) / 0.42); c = mix(c, p['trim'], (1 - sm(bk, 0.9, 1.0)) * sm(bk, 0.5, 0.62))
    return c
def paint_sword(U, V, p):
    z = SW_Z[0] + U * (SW_Z[1] - SW_Z[0]); x = SW_X[0] + V * (SW_X[1] - SW_X[0]); cx = -0.585; w = np.abs(x - cx)
    steel = np.array([0.74, 0.78, 0.84]); c = fill(steel, U)
    edge = sm(x, cx + 0.02, cx + 0.115)                                                                      # le tranchant, clair ; le dos, plus sombre
    c = shade(c, 0.78 + 0.42 * edge - 0.22 * sm(x, cx - 0.03, cx - 0.115) + 0.10 * (noise(U * 1.0, V, 60, 4, 13) - 0.5))
    c = shade(c, 1 - 0.30 * (1 - sm(np.abs(x - cx + 0.035), 0.010, 0.022)) * sm(z, 0.24, 0.30) * (1 - sm(z, 0.74, 0.84)))   # gorge
    c = shade(c, 1 + 0.25 * sm(z, 0.80, 0.97))
    gold = p['trim']; guard = shade(fill(gold, U), 0.72 + 0.6 * (1 - sm(np.abs(z - 0.10), 0.0, 0.07)))
    c = mix(c, guard, 1 - sm(z, 0.185, 0.195))
    grip = shade(fill(p['leather'], U), 0.62 + 0.55 * (0.5 + 0.5 * np.cos((z + x * 0.9) * 170)) ** 2)           # fusée gainée de cuir tressé
    c = mix(c, grip, 1 - sm(z, 0.022, 0.030))
    c = mix(c, shade(fill(gold, U), 0.8 + 0.5 * (1 - sm(np.abs(z + 0.23), 0.0, 0.09))), 1 - sm(z, -0.145, -0.135))   # pommeau
    return c
PAINT = dict(head=paint_head, hat=paint_hat, eyes=paint_eyes, band=paint_band, coat=paint_coat, sleeve=paint_sleeve, shirt=paint_shirt, cuff=paint_cuff,
             arm=paint_arm, legs=paint_legs, peg=paint_peg, gold=paint_gold, belt=paint_belt, sword=paint_sword)

def palette(main, dark, accent, skin, hair, pant, felt='#23232b'):
    main, dark, accent, skin, hair = map(hexc, (main, dark, accent, skin, hair)); cream = np.array([0.93, 0.89, 0.78])
    stripe = accent if lum(accent) < 0.6 else main                                                          # rayures de la chemise : la couleur du foulard, sauf s'il est clair
    dot = cream if lum(accent) < 0.6 else main * 0.8
    wood = dark * 0.5 + np.array([0.60, 0.40, 0.22]) * 0.62
    leather = np.clip(dark * 0.9, 0, 1) if lum(dark) > 0.12 else dark + 0.10
    return dict(coat=main, coat2=main * 0.62, band=accent, dot=dot, stripe=stripe, cream=cream, skin=skin, trim=hair, leather=leather, wood=wood,
                pant=hexc(pant), pant2=hexc(pant) * 0.74 + accent * 0.10, felt=hexc(felt))
# tenue de base, puis les trois de rechange (dans l'ordre du jeu : look.alt, puis les deux de SKINS_EXTRA)
SETS = [palette('#27457a', '#6a4426', '#c0392b', '#d9a27a', '#e2b23a', '#b9a57e'),
        palette('#8c2f2f', '#3b2a1a', '#1f2937', '#d9a27a', '#e5e7eb', '#8d8a80'),
        palette('#3f7d4f', '#3b2a1a', '#f8fafc', '#c58f66', '#fbbf24', '#c4a66e'),
        palette('#3a3340', '#16131a', '#a78bfa', '#e8c39e', '#e5e7eb', '#6f6a7c', '#19171d')]
def texture(pal):
    out = np.zeros((S * SS, S * SS, 3))
    for name, (x0, y0, w, h, cyc) in TILES.items():
        xs = (np.arange(w * SS) + 0.5) / SS; ys = (np.arange(h * SS) + 0.5) / SS
        U = (xs - G) / (w - 2 * G) * (EXT if cyc else 1.0); V = (ys - G) / (h - 2 * G)
        if not cyc: U = cl(U)
        U, V = np.meshgrid(U, cl(V))
        out[y0 * SS:(y0 + h) * SS, x0 * SS:(x0 + w) * SS] = PAINT[name](U, V, pal)
    return Image.fromarray((cl(out) * 255).astype(np.uint8)).resize((S, S), Image.LANCZOS)
def url(im): buf = io.BytesIO(); im.save(buf, 'JPEG', quality=86, optimize=True); return 'data:image/jpeg;base64,' + base64.b64encode(buf.getvalue()).decode()
ims = [texture(p) for p in SETS]
new['tex'] = url(ims[0]); new['texs'] = [url(i) for i in ims[1:]]

# ---------- aperçu (pose de repos, sans le jeu) ----------
if PREV:
    Pn = P[src_of]; UVn = np.array(new_uv); T = np.array(new_idx).reshape(-1, 3); Nn = NR[src_of]
    def view(im, yaw, W=420, H=560, sc=310):
        tex = np.asarray(im).astype(float) / 255; c, s = math.cos(yaw), math.sin(yaw)
        X = Pn[:, 0] * c + Pn[:, 2] * s; Z = -Pn[:, 0] * s + Pn[:, 2] * c; Y = Pn[:, 1]; nz = -Nn[:, 0] * s + Nn[:, 2] * c
        sx = W / 2 + X * sc; sy = H - 20 - Y * sc; img = np.full((H, W, 3), 0.42); zb = np.full((H, W), -9.0)
        for t in T:
            x, y = sx[t], sy[t]; x0, x1 = int(max(0, math.floor(x.min()))), int(min(W - 1, math.ceil(x.max()))); y0, y1 = int(max(0, math.floor(y.min()))), int(min(H - 1, math.ceil(y.max())))
            if x1 < x0 or y1 < y0: continue
            den = (y[1] - y[2]) * (x[0] - x[2]) + (x[2] - x[1]) * (y[0] - y[2])
            if abs(den) < 1e-9: continue
            gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
            a = ((y[1] - y[2]) * (gx - x[2]) + (x[2] - x[1]) * (gy - y[2])) / den; b = ((y[2] - y[0]) * (gx - x[2]) + (x[0] - x[2]) * (gy - y[2])) / den; g_ = 1 - a - b
            ok = (a >= -1e-3) & (b >= -1e-3) & (g_ >= -1e-3); z = a * Z[t[0]] + b * Z[t[1]] + g_ * Z[t[2]]; ok &= z > zb[y0:y1 + 1, x0:x1 + 1]
            if not ok.any(): continue
            u = a * UVn[t[0], 0] + b * UVn[t[1], 0] + g_ * UVn[t[2], 0]; v = a * UVn[t[0], 1] + b * UVn[t[1], 1] + g_ * UVn[t[2], 1]
            col = tex[np.clip((v * S).astype(int), 0, S - 1), np.clip((u * S).astype(int), 0, S - 1)] * (0.72 + 0.28 * max(0.0, float(nz[t].mean())))
            sub = img[y0:y1 + 1, x0:x1 + 1]; sub[ok] = col[ok]; zb[y0:y1 + 1, x0:x1 + 1][ok] = z[ok]
        return img
    for k, im in enumerate(ims): im.save(os.path.join(PREV, f'tibur-tex{k}.png'))
    row = np.concatenate([view(ims[0], a) for a in (0.0, 0.9, -0.9, math.pi / 2, math.pi)], 1)
    Image.fromarray((cl(row) * 255).astype(np.uint8)).save(os.path.join(PREV, 'tibur-apercu.png'))
    row = np.concatenate([view(i, 0.75) for i in ims], 1); Image.fromarray((cl(row) * 255).astype(np.uint8)).save(os.path.join(PREV, 'tibur-tenues.png'))

head, M = load(OUT); M['pirate'] = new
open(OUT, 'w').write(head + json.dumps(M, separators=(',', ':')) + ';\n')
print('pirate :', nv, '→', NV, 'sommets, 4 textures de', S, 'px,', sum(len(new[k]) for k in ('tex',)) // 1024 + sum(len(t) for t in new['texs']) // 1024, 'Ko →', os.path.getsize(OUT) // 1024, 'Ko')

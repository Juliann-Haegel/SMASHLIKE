# Convertit un modèle .glb riggé en données compactes intégrées au jeu (src/models.js).
# Usage : python3 tools/model.py <genre> <fichier.glb> [options]   — relancer pour chaque modèle, puis node build.js
#   Nom=Os   pièce rigide (épée…) qui suit un os        anim   embarque aussi les animations du fichier (30 images/s)
#   fit      ramène le modèle à 1,7 de haut, pieds à 0    tex=768   taille de la texture
#   more=a.glb,b.glb   animations prises aussi dans d'autres fichiers du même squelette (os appariés par leur nom)
#   clips=Nom1,Nom2    ne garde que ces animations        texfile=image.png   texture fournie à part
import sys, json, struct, base64, io, os, re
import numpy as np
from PIL import Image

kind, path = sys.argv[1], sys.argv[2]
OPT = sys.argv[3:]; WANT_ANIM = 'anim' in OPT; FIT = 'fit' in OPT
tex_size = next((int(a[4:]) for a in OPT if a.startswith('tex=')), 1024)
opt = lambda k: next((a[len(k) + 1:] for a in OPT if a.startswith(k + '=')), None)
MORE = [x for x in (opt('more') or '').split(',') if x]; CLIPS = set(x for x in (opt('clips') or '').split(',') if x); TEXFILE = opt('texfile')
OPT = [a for a in OPT if not a.startswith(('more=', 'clips=', 'texfile='))]
b = open(path, 'rb').read()
jl = struct.unpack_from('<I', b, 12)[0]
j = json.loads(b[20:20 + jl]); bo = 20 + jl + 8
CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
def acc(i):
    a = j['accessors'][i]; bv = j['bufferViews'][a['bufferView']]; n = NC[a['type']]; dt = np.dtype(CT[a['componentType']])
    off = bo + bv.get('byteOffset', 0) + a.get('byteOffset', 0); stride = bv.get('byteStride', 0)
    if stride and stride != dt.itemsize * n:
        return np.array([np.frombuffer(b, dt, n, off + k * stride) for k in range(a['count'])])
    return np.frombuffer(b, dt, a['count'] * n, off).reshape(a['count'], n)

# toutes les pièces du modèle sont fusionnées en un seul maillage ; une pièce rigide (épée…) se déclare avec  Nom=Os  et suit cet os
attach = dict(a.split('=') for a in OPT if '=' in a and not a.startswith('tex='))
skin = j['skins'][0]; joints = skin['joints']; ibm = acc(skin['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1)   # colonnes → lignes
bind = np.array([np.linalg.inv(m)[:3, 3] for m in ibm])                       # position de chaque articulation en pose de repos
rawnames = [j['nodes'][n].get('name', '') for n in joints]
P, N, U, J, W, I = [], [], [], [], [], []; base = 0; palette = []; texmat = None
for node in j['nodes']:
    if 'mesh' not in node: continue
    mesh = j['meshes'][node['mesh']]
    for prim in mesh['primitives']:
        at = prim['attributes']; p = acc(at['POSITION']).astype(np.float32); n = acc(at['NORMAL']).astype(np.float32); mat = j['materials'][prim['material']]
        if 'JOINTS_0' in at:
            w = acc(at['WEIGHTS_0']); w = w.astype(np.float32) / (1 if w.dtype == np.float32 else np.iinfo(w.dtype).max); jn_ = acc(at['JOINTS_0']).astype(np.int32)
        else:                                                               # pièce rigide : posée sur son os, à 100 %
            bone = rawnames.index(attach[mesh['name']]); p = p + bind[bone]; jn_ = np.zeros((len(p), 4), np.int32); jn_[:, 0] = bone; w = np.zeros((len(p), 4), np.float32); w[:, 0] = 1
        if 'TEXCOORD_0' in at and ('baseColorTexture' in mat['pbrMetallicRoughness'] or TEXFILE): u = acc(at['TEXCOORD_0']).astype(np.float32); texmat = mat; u = u - np.floor(u.min(0)); assert u.max() <= 1.0001
        else:                                                               # couleur unie : une pastille dans la bande de palette, sous la texture
            col = tuple(int(round(255 * (c ** (1 / 2.2)))) for c in mat['pbrMetallicRoughness'].get('baseColorFactor', [1, 1, 1, 1])[:3])
            if col not in palette: palette.append(col)
            u = np.full((len(p), 2), -1 - palette.index(col), np.float32)
        P.append(p); N.append(n); U.append(u); J.append(jn_); W.append(w); I.append(acc(prim['indices']).astype(np.uint32).reshape(-1) + base); base += len(p)
pos, nrm, uv, jn, wt, idx = [np.concatenate(x) for x in (P, N, U, J, W, I)]
TEXH = 960 if palette else 1024                                             # avec palette : texture dans les 960 lignes du haut, pastilles de 64 px dessous
sw = uv[:, 0] < 0; k = (-uv[sw, 0] - 1); uv[~sw, 1] *= TEXH / 1024; uv[sw, 1] = (960 + 32) / 1024; uv[sw, 0] = (k * 64 + 32) / 1024
# noms d'os ramenés à ceux qu'attend le jeu (Mixamo) ; les autres os suivent leur parent
ALIAS = {'Pelvis': 'Hips', 'Bassin': 'Hips', 'Torse': 'Spine'}
bare = [re.sub(r'^mixamorig:?', '', n) for n in rawnames]
if 'Spine' not in bare: ALIAS['Chest'] = 'Spine'
if 'Neck' not in bare: ALIAS['Head'] = 'Neck'
for a, bn in (('L', 'Left'), ('R', 'Right')):
    ALIAS.update({'Bras.' + a: bn + 'Arm', 'AvantBras.' + a: bn + 'ForeArm', 'Main.' + a: bn + 'Hand', 'Cuisse.' + a: bn + 'UpLeg', 'Tibia.' + a: bn + 'Leg', 'Pied.' + a: bn + 'Foot'})
    ALIAS.update({'UpperArm.' + a: bn + 'Arm', 'Forearm.' + a: bn + 'ForeArm', 'Palm.' + a: bn + 'Hand', 'Hand.' + a: bn + 'Hand', 'Thigh.' + a: bn + 'UpLeg', 'Shin.' + a: bn + 'Leg', 'Foot.' + a: bn + 'Foot'})
names = [re.sub(r'^mixamorig:?', '', j['nodes'][n]['name']) for n in joints]; names = [ALIAS.get(n, n) for n in names]
parent = [-1] * len(joints)
for k, n in enumerate(joints):
    for c in j['nodes'][n].get('children', []):
        if c in joints: parent[joints.index(c)] = k
assert len(pos) < 65536 and len(joints) < 256
b64 = lambda a: base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
# mise à l'échelle : p' = K (p - OFF)
K, OFF = 1.0, np.zeros(3)
if FIT: OFF = np.array([0, pos[:, 1].min(), 0]); K = 1.7 / (pos[:, 1].max() - pos[:, 1].min()); pos = ((pos - OFF) * K).astype(np.float32); bind = (bind - OFF) * K

def reader(path):                                                          # un autre .glb : son JSON et un lecteur d'accesseurs
    b2 = open(path, 'rb').read(); l2 = struct.unpack_from('<I', b2, 12)[0]; j2 = json.loads(b2[20:20 + l2]); o2 = 20 + l2 + 8
    def acc2(i):
        a = j2['accessors'][i]; bv = j2['bufferViews'][a['bufferView']]; n = NC[a['type']]; dt = np.dtype(CT[a['componentType']])
        off = o2 + bv.get('byteOffset', 0) + a.get('byteOffset', 0); stride = bv.get('byteStride', 0)
        if stride and stride != dt.itemsize * n: return np.array([np.frombuffer(b2, dt, n, off + k * stride) for k in range(a['count'])])
        return np.frombuffer(b2, dt, a['count'] * n, off).reshape(a['count'], n)
    return j2, acc2

# ---------- animations : rotations locales des os à 30 images/s, déplacement des os qui en ont un ----------
anim = None
if WANT_ANIM:
    nodes = j['nodes']; nj = len(joints); FPS = 30
    def trs(n): return np.array(n.get('translation', [0, 0, 0]), float), np.array(n.get('rotation', [0, 0, 0, 1]), float)
    for n in nodes: assert 'matrix' not in n and np.abs(np.array(n.get('scale', [1, 1, 1])) - 1).max() < 1e-3, 'échelle ou matrice sur un nœud'
    par_node = {c: i for i, n in enumerate(nodes) for c in n.get('children', [])}
    for k, n in enumerate(joints):                                          # les nœuds au-dessus du squelette doivent être neutres
        if parent[k] < 0:
            a = par_node.get(n)
            while a is not None: t_, r_ = trs(nodes[a]); assert np.abs(t_).max() < 1e-5 and abs(abs(r_[3]) - 1) < 1e-5; a = par_node.get(a)
    order = []; seen = set()
    def visit(k):
        if k in seen: return
        if parent[k] >= 0: visit(parent[k])
        seen.add(k); order.append(k)
    for k in range(nj): visit(k)
    fixT = lambda k, t: (t - OFF) * K if parent[k] < 0 else t * K
    restT = np.array([fixT(k, trs(nodes[n])[0]) for k, n in enumerate(joints)]); restQ = np.array([trs(nodes[n])[1] for n in joints])
    B = np.array([np.linalg.inv(m) for m in ibm])                           # matrices de repos (monde) ; leur partie linéaire doit être une rotation
    dev = max(np.abs(b_[:3, :3] @ b_[:3, :3].T - np.eye(3)).max() for b_ in B); assert dev < 2e-3, dev
    IB = []
    for b_ in B: b2 = b_.copy(); b2[:3, 3] = (b_[:3, 3] - OFF) * K; IB.append(np.linalg.inv(b2)[:3, :4])
    def slerp(q0, q1, f):
        d = (q0 * q1).sum(-1, keepdims=True); q1 = np.where(d < 0, -q1, q1); q = q0 * (1 - f) + q1 * f; return q / np.linalg.norm(q, axis=-1, keepdims=True)
    def sample(t, v, times, quat):
        i = np.clip(np.searchsorted(t, times, 'right') - 1, 0, len(t) - 2); f = np.clip((times - t[i]) / np.maximum(1e-9, t[i + 1] - t[i]), 0, 1)[:, None]
        return slerp(v[i], v[i + 1], f) if quat else v[i] * (1 - f) + v[i + 1] * f
    raw = []; rotJ = set(); trJ = set(); sources = [(j, acc, {n: k for k, n in enumerate(joints)})]
    for path2 in MORE:                                                      # mêmes os, retrouvés par leur nom
        j2, acc2 = reader(path2); sources.append((j2, acc2, {i: rawnames.index(n.get('name')) for i, n in enumerate(j2['nodes']) if n.get('name') in rawnames and 'mesh' not in n}))
    done = set()
    for jj, accf, jmap in sources:
      for a in jj.get('animations', []):
        if a['name'] in done or (CLIPS and a['name'] not in CLIPS): continue
        done.add(a['name'])
        tmax = max(float(accf(s['input']).max()) for s in a['samplers']); n = max(2, int(round(tmax * FPS)) + 1); times = np.arange(n) / FPS
        R, T = {}, {}
        for c in a['channels']:
            if c['target']['node'] not in jmap: continue
            k = jmap[c['target']['node']]; s = a['samplers'][c['sampler']]; assert s.get('interpolation', 'LINEAR') in ('LINEAR', 'STEP'), s.get('interpolation')
            t = accf(s['input'])[:, 0].astype(float); v = accf(s['output']).astype(float)
            if len(t) == 1: t = np.array([0, 1.0]); v = np.vstack([v, v])
            if c['target']['path'] == 'rotation':
                q = sample(t, v, times, True)
                if np.abs(np.abs((q * restQ[k]).sum(1)) - 1).max() > 1e-5: R[k] = q
            elif c['target']['path'] == 'translation':
                tr = fixT(k, sample(t, v, times, False))
                if np.abs(tr - restT[k]).max() > 1e-4 * max(1, K): T[k] = tr
        rotJ |= set(R); trJ |= set(T); raw.append((a['name'], n, R, T))
    assert not CLIPS or CLIPS <= done, CLIPS - done
    rotJ = sorted(rotJ); trJ = sorted(trJ); clips = {}
    for name, n, R, T in raw:
        q = np.stack([R.get(k, np.repeat(restQ[k][None], n, 0)) for k in rotJ], 1)                    # n × os × 4
        for i in range(1, n): flip = (q[i] * q[i - 1]).sum(-1) < 0; q[i][flip] *= -1
        t = np.stack([T.get(k, np.repeat(restT[k][None], n, 0)) for k in trJ], 1) if trJ else np.zeros((n, 0, 3))
        clips[name] = {'n': n, 'q': b64(np.round(q * 32767).astype(np.int16)), 't': b64(t.astype(np.float32))}
        print('  animation', name, n, 'images')
    r5 = lambda a: [round(float(x), 5) for x in np.asarray(a).reshape(-1)]
    anim = {'fps': FPS, 'order': order, 'restT': r5(restT), 'restQ': r5(restQ), 'ibm': r5(np.array(IB)), 'rot': rotJ, 'tr': trJ, 'clips': clips}
# quantification
lo, hi = pos.min(0), pos.max(0)
qp = np.round((pos - lo) / (hi - lo) * 65535).astype(np.uint16)
qn = np.round(nrm / np.maximum(1e-6, np.linalg.norm(nrm, axis=1, keepdims=True)) * 127).astype(np.int8)
quv = np.round(uv * 65535).astype(np.uint16)
wt = wt / wt.sum(1, keepdims=True); qw = np.round(wt * 255).astype(np.uint8)
# texture
if TEXFILE: im = Image.open(TEXFILE).convert('RGB')
else:
    img = j['images'][j['textures'][texmat['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]
    bv = j['bufferViews'][img['bufferView']]; im = Image.open(io.BytesIO(b[bo + bv.get('byteOffset', 0): bo + bv.get('byteOffset', 0) + bv['byteLength']])).convert('RGB')
im = im.resize((1024, TEXH), Image.LANCZOS)
if tex_size != 1024 and not palette: im = im.resize((tex_size, tex_size), Image.LANCZOS)
if palette:
    full = Image.new('RGB', (1024, 1024)); full.paste(im, (0, 0))
    for i, c in enumerate(palette): full.paste(c, (i * 64, 960, i * 64 + 64, 1024))
    im = full
buf = io.BytesIO(); im.save(buf, 'JPEG', quality=88, optimize=True)
entry = {'lo': [round(float(x), 5) for x in lo], 'hi': [round(float(x), 5) for x in hi], 'nv': int(len(pos)), 'ni': int(len(idx)),
         'names': names, 'parent': parent, 'bind': [round(float(x), 5) for x in bind.reshape(-1)],
         'pos': b64(qp), 'nrm': b64(qn), 'uv': b64(quv), 'jn': b64(jn.astype(np.uint8)), 'wt': b64(qw), 'idx': b64(idx.astype(np.uint16)),
         'tex': 'data:image/jpeg;base64,' + base64.b64encode(buf.getvalue()).decode()}
out = os.path.join(os.path.dirname(__file__), '../src/models.js')
cur = {}
if os.path.exists(out):
    m = re.search(r'const MODELS = (\{.*\});', open(out).read(), re.S)
    if m: cur = json.loads(m.group(1))
if anim: entry['anim'] = anim
cur[kind] = entry
open(out, 'w').write('// Fichier généré par tools/model.py et tools/beast.py — ne pas modifier à la main.\nconst MODELS = ' + json.dumps(cur, separators=(',', ':')) + ';\n')
print(kind, 'sommets', len(pos), 'triangles', len(idx) // 3, 'os', len(joints), 'texture', im.size, len(buf.getvalue()) // 1024, 'Ko', '→ models.js', os.path.getsize(out) // 1024, 'Ko')
for k, n in enumerate(names): print(k, n, parent[k], np.round(bind[k], 3))

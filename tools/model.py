# Convertit un modèle .glb riggé en données compactes intégrées au jeu (src/models.js).
# Usage : python3 tools/model.py <genre> <fichier.glb> [taille de texture]   — relancer pour chaque modèle, puis node build.js
import sys, json, struct, base64, io, os, re
import numpy as np
from PIL import Image

kind, path = sys.argv[1], sys.argv[2]
tex_size = 1024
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
attach = dict(a.split('=') for a in sys.argv[3:] if '=' in a)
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
        if 'TEXCOORD_0' in at and 'baseColorTexture' in mat['pbrMetallicRoughness']: u = acc(at['TEXCOORD_0']).astype(np.float32); texmat = mat; u = u - np.floor(u.min(0)); assert u.max() <= 1.0001
        else:                                                               # couleur unie : une pastille dans la bande de palette, sous la texture
            col = tuple(int(round(255 * (c ** (1 / 2.2)))) for c in mat['pbrMetallicRoughness'].get('baseColorFactor', [1, 1, 1, 1])[:3])
            if col not in palette: palette.append(col)
            u = np.full((len(p), 2), -1 - palette.index(col), np.float32)
        P.append(p); N.append(n); U.append(u); J.append(jn_); W.append(w); I.append(acc(prim['indices']).astype(np.uint32).reshape(-1) + base); base += len(p)
pos, nrm, uv, jn, wt, idx = [np.concatenate(x) for x in (P, N, U, J, W, I)]
TEXH = 960 if palette else 1024                                             # avec palette : texture dans les 960 lignes du haut, pastilles de 64 px dessous
sw = uv[:, 0] < 0; k = (-uv[sw, 0] - 1); uv[~sw, 1] *= TEXH / 1024; uv[sw, 1] = (960 + 32) / 1024; uv[sw, 0] = (k * 64 + 32) / 1024
# noms d'os ramenés à ceux qu'attend le jeu (Mixamo) ; les autres os suivent leur parent
ALIAS = {'Pelvis': 'Hips'}
if 'Spine' not in rawnames: ALIAS['Chest'] = 'Spine'
if 'Neck' not in rawnames: ALIAS['Head'] = 'Neck'
for a, bn in (('L', 'Left'), ('R', 'Right')):
    ALIAS.update({'UpperArm.' + a: bn + 'Arm', 'Forearm.' + a: bn + 'ForeArm', 'Palm.' + a: bn + 'Hand', 'Hand.' + a: bn + 'Hand', 'Thigh.' + a: bn + 'UpLeg', 'Shin.' + a: bn + 'Leg', 'Foot.' + a: bn + 'Foot'})
names = [re.sub(r'^mixamorig:?', '', j['nodes'][n]['name']) for n in joints]; names = [ALIAS.get(n, n) for n in names]
parent = [-1] * len(joints)
for k, n in enumerate(joints):
    for c in j['nodes'][n].get('children', []):
        if c in joints: parent[joints.index(c)] = k
assert len(pos) < 65536 and len(joints) < 256
# quantification
lo, hi = pos.min(0), pos.max(0)
qp = np.round((pos - lo) / (hi - lo) * 65535).astype(np.uint16)
qn = np.round(nrm / np.maximum(1e-6, np.linalg.norm(nrm, axis=1, keepdims=True)) * 127).astype(np.int8)
quv = np.round(uv * 65535).astype(np.uint16)
wt = wt / wt.sum(1, keepdims=True); qw = np.round(wt * 255).astype(np.uint8)
b64 = lambda a: base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
# texture
img = j['images'][j['textures'][texmat['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]
bv = j['bufferViews'][img['bufferView']]; im = Image.open(io.BytesIO(b[bo + bv.get('byteOffset', 0): bo + bv.get('byteOffset', 0) + bv['byteLength']])).convert('RGB')
im = im.resize((1024, TEXH), Image.LANCZOS)
if palette:
    full = Image.new('RGB', (1024, 1024)); full.paste(im, (0, 0))
    for i, c in enumerate(palette): full.paste(c, (i * 64, 960, i * 64 + 64, 1024))
    im = full
buf = io.BytesIO(); im.save(buf, 'JPEG', quality=84, optimize=True)
entry = {'lo': [round(float(x), 5) for x in lo], 'hi': [round(float(x), 5) for x in hi], 'nv': int(len(pos)), 'ni': int(len(idx)),
         'names': names, 'parent': parent, 'bind': [round(float(x), 5) for x in bind.reshape(-1)],
         'pos': b64(qp), 'nrm': b64(qn), 'uv': b64(quv), 'jn': b64(jn.astype(np.uint8)), 'wt': b64(qw), 'idx': b64(idx.astype(np.uint16)),
         'tex': 'data:image/jpeg;base64,' + base64.b64encode(buf.getvalue()).decode()}
out = os.path.join(os.path.dirname(__file__), '../src/models.js')
cur = {}
if os.path.exists(out):
    m = re.search(r'const MODELS = (\{.*\});', open(out).read(), re.S)
    if m: cur = json.loads(m.group(1))
cur[kind] = entry
open(out, 'w').write('// Fichier généré par tools/model.py — ne pas modifier à la main.\nconst MODELS = ' + json.dumps(cur, separators=(',', ':')) + ';\n')
print(kind, 'sommets', len(pos), 'triangles', len(idx) // 3, 'os', len(joints), 'texture', im.size, len(buf.getvalue()) // 1024, 'Ko', '→ models.js', os.path.getsize(out) // 1024, 'Ko')
for k, n in enumerate(names): print(k, n, parent[k], np.round(bind[k], 3))

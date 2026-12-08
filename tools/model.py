# Convertit un modèle .glb riggé en données compactes intégrées au jeu (src/models.js).
# Usage : python3 tools/model.py <genre> <fichier.glb> [options]   — relancer pour chaque modèle, puis node build.js
#   Nom=Os   pièce rigide (épée…) qui suit un os        anim   embarque aussi les animations du fichier (30 images/s)
#   x2=A,B   avec anim : les animations A et B sont échantillonnées à 60 images/s (une image du jeu = une image de l'animation)
#   fit      ramène le modèle à 1,7 de haut, pieds à 0    tex=768   taille de la texture
#   more=a.glb,b.glb   animations prises aussi dans d'autres fichiers du même squelette (os appariés par leur nom)
#   clips=Nom1,Nom2    ne garde que ces animations        texfile=image.png   texture fournie à part
#   rig=genre          même squelette qu'un modèle déjà converti : ses os, son échelle et ses animations sont repris tels quels
#   prop=a.gltf@os     accessoire rigide (hache, bouclier…) posé sur un os ; plusieurs séparés par des virgules
#   retarget=a.glb     animations d'un autre squelette aux mêmes noms d'os mais aux proportions différentes (reportées os par os)
#   skip=regex         os laissés au repos (doigts…)      grip=Anim:image   ces os gardent la pose de cette image (poing fermé)
#   alt=a.png,b.png    textures de rechange (tenues)      emis=image.png    lueurs ajoutées par-dessus la texture
#   gamma=0.75         éclaircit les textures (les tons sombres surtout)
#   weld               fusionne les sommets en double (modèles exportés sommet par face)
#   borrow=a.glb bclips=Nom1,Nom2 bmap=os=os_source,…   animations empruntées à un squelette aux noms d'os différents (même pose de repos, bras en croix)
#   follow=Pied=Tibia,…   avec borrow, pour un squelette dont les pieds sont des os à part (cibles de cinématique inverse, enfants de la racine) :
#                         dans les animations empruntées, l'os « Pied » reste accroché au bout de l'os « Tibia »
import sys, json, struct, base64, io, os, re
import numpy as np
from PIL import Image

kind, path = sys.argv[1], sys.argv[2]
OPT = sys.argv[3:]; WANT_ANIM = 'anim' in OPT; FIT = 'fit' in OPT
X2 = set(n for o in OPT if o.startswith('x2=') for n in o[3:].split(','))      # x2=Clip1,Clip2 : ces animations sont échantillonnées à 60 images/s (coups très rapides)
tex_size = next((int(a[4:]) for a in OPT if a.startswith('tex=')), 1024)
opt = lambda k: next((a[len(k) + 1:] for a in OPT if a.startswith(k + '=')), None)
MORE = [x for x in (opt('more') or '').split(',') if x]; CLIPS = set(x for x in (opt('clips') or '').split(',') if x); TEXFILE = opt('texfile')
RIG = opt('rig'); PROPS = [x.split('@') for x in (opt('prop') or '').split(',') if x]; RETARGET = opt('retarget'); SKIP = re.compile(opt('skip')) if opt('skip') else None; GRIP = opt('grip')
ALT = [x for x in (opt('alt') or '').split(',') if x]; EMIS = opt('emis'); SCALE = float(opt('scale') or 0); GAMMA = float(opt('gamma') or 0)
FOLLOW = dict(x.split('=') for x in (opt('follow') or '').split(',') if x)
BORROW = opt('borrow'); BCLIPS = [x for x in (opt('bclips') or '').split(',') if x]; BMAP = dict(x.split('=') for x in (opt('bmap') or '').split(',') if x)
OPT = [a for a in OPT if not a.startswith(('more=', 'clips=', 'texfile=', 'rig=', 'prop=', 'retarget=', 'skip=', 'grip=', 'alt=', 'emis=', 'scale=', 'gamma=', 'borrow=', 'bclips=', 'bmap=', 'follow='))]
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
BW = np.array([np.linalg.inv(m) for m in ibm])                              # matrices de repos des os (monde)
def qmat(q):
    x, y, z, w = q; return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
def rigid(p, n, bone, node):                                                # pièce rigide enfant d'un os : repos de l'os × transformation du nœud
    R = qmat(node.get('rotation', [0, 0, 0, 1])) * np.array(node.get('scale', [1, 1, 1]))[None, :]; M = BW[bone][:3, :3] @ R
    return (p @ M.T + BW[bone][:3, :3] @ np.array(node.get('translation', [0, 0, 0])) + BW[bone][:3, 3]).astype(np.float32), (n @ (BW[bone][:3, :3] @ qmat(node.get('rotation', [0, 0, 0, 1]))).T).astype(np.float32)
node_parent = {c: i for i, nd in enumerate(j['nodes']) for c in nd.get('children', [])}
for ni_, node in enumerate(j['nodes']):
    if 'mesh' not in node: continue
    mesh = j['meshes'][node['mesh']]
    for prim in mesh['primitives']:
        at = prim['attributes']; p = acc(at['POSITION']).astype(np.float32); n = acc(at['NORMAL']).astype(np.float32); mat = j['materials'][prim['material']]
        if 'JOINTS_0' in at and 'skin' in node:
            w = acc(at['WEIGHTS_0']); w = w.astype(np.float32) / (1 if w.dtype == np.float32 else np.iinfo(w.dtype).max); jn_ = acc(at['JOINTS_0']).astype(np.int32)
        else:                                                               # pièce rigide : posée sur son os, à 100 %
            if mesh.get('name') in attach: bone = rawnames.index(attach[mesh['name']]); p = p + bind[bone]
            else: bone = joints.index(node_parent[ni_]); p, n = rigid(p, n, bone, node)
            jn_ = np.zeros((len(p), 4), np.int32); jn_[:, 0] = bone; w = np.zeros((len(p), 4), np.float32); w[:, 0] = 1
        if 'TEXCOORD_0' in at and ('baseColorTexture' in mat['pbrMetallicRoughness'] or TEXFILE): u = acc(at['TEXCOORD_0']).astype(np.float32); texmat = mat; u = u - np.floor(u.min(0)); assert u.max() <= 1.0001
        else:                                                               # couleur unie : une pastille dans la bande de palette, sous la texture
            col = tuple(int(round(255 * (c ** (1 / 2.2)))) for c in (mat['emissiveFactor'] if max(mat.get('emissiveFactor', [0])) > 0 else mat['pbrMetallicRoughness'].get('baseColorFactor', [1, 1, 1, 1]))[:3])
            if col not in palette: palette.append(col)
            u = np.full((len(p), 2), -1 - palette.index(col), np.float32)
        ix = acc(prim['indices']).astype(np.uint32).reshape(-1) if 'indices' in prim else np.arange(len(p), dtype=np.uint32)
        used, ix = np.unique(ix, return_inverse=True); ix = ix.astype(np.uint32)     # ne garde que les sommets de cette pièce (certains exports partagent un seul tampon entre toutes)
        P.append(p[used]); N.append(n[used]); U.append(u[used]); J.append(jn_[used]); W.append(w[used]); I.append(ix + base); base += len(used)
def load(path):                                                            # .glb ou .gltf (+ .bin) : JSON et lecteur d'accesseurs
    raw_ = open(path, 'rb').read()
    if raw_[:4] == b'glTF':
        l2 = struct.unpack_from('<I', raw_, 12)[0]; j2 = json.loads(raw_[20:20 + l2]); bufs = [raw_[20 + l2 + 8:]]
    else:
        j2 = json.loads(raw_); bufs = [base64.b64decode(bf['uri'].split(',', 1)[1]) if bf['uri'].startswith('data:') else open(os.path.join(os.path.dirname(path), bf['uri']), 'rb').read() for bf in j2['buffers']]
    def acc2(i):
        a = j2['accessors'][i]; bv = j2['bufferViews'][a['bufferView']]; n = NC[a['type']]; dt = np.dtype(CT[a['componentType']]); b2 = bufs[bv.get('buffer', 0)]
        off = bv.get('byteOffset', 0) + a.get('byteOffset', 0); stride = bv.get('byteStride', 0)
        if stride and stride != dt.itemsize * n: return np.array([np.frombuffer(b2, dt, n, off + k * stride) for k in range(a['count'])])
        return np.frombuffer(b2, dt, a['count'] * n, off).reshape(a['count'], n)
    return j2, acc2
for pr in PROPS:                                                            # accessoire : son origine est la prise en main, posée sur l'os
    j2, acc2 = load(pr[0]); bone = rawnames.index(pr[1]); extra = {'translation': [float(x) for x in pr[2].split('/')]} if len(pr) > 2 else {}
    if len(pr) > 3: a_ = [float(x) * np.pi / 180 for x in pr[3].split('/')]; cx, cy, cz = [np.cos(v / 2) for v in a_]; sx, sy, sz = [np.sin(v / 2) for v in a_]; extra['rotation'] = [sx * cy * cz - cx * sy * sz, cx * sy * cz + sx * cy * sz, cx * cy * sz - sx * sy * cz, cx * cy * cz + sx * sy * sz]
    if len(pr) > 4: extra['scale'] = [float(pr[4])] * 3
    for node in j2['nodes']:
        if 'mesh' not in node: continue
        for prim in j2['meshes'][node['mesh']]['primitives']:
            at = prim['attributes']; p = acc2(at['POSITION']).astype(np.float32); n = acc2(at['NORMAL']).astype(np.float32)
            p, n = rigid(p, n, bone, extra); u = acc2(at['TEXCOORD_0']).astype(np.float32); u = u - np.floor(u.min(0))
            jn_ = np.zeros((len(p), 4), np.int32); jn_[:, 0] = bone; w = np.zeros((len(p), 4), np.float32); w[:, 0] = 1
            P.append(p); N.append(n); U.append(u); J.append(jn_); W.append(w); I.append(acc2(prim['indices']).astype(np.uint32).reshape(-1) + base); base += len(p)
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
if RIG or RETARGET: ALIAS = {}
names = [re.sub(r'^mixamorig:?', '', j['nodes'][n]['name']) for n in joints]; names = [ALIAS.get(n, n) for n in names]
parent = [-1] * len(joints)
for k, n in enumerate(joints):
    for c in j['nodes'][n].get('children', []):
        if c in joints: parent[joints.index(c)] = k
assert len(pos) < 65536 and len(joints) < 256
b64 = lambda a: base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
# mise à l'échelle : p' = K (p - OFF)
K, OFF = 1.0, np.zeros(3)
OUT = os.path.join(os.path.dirname(__file__), '../src/models.js')
def stored():
    if not os.path.exists(OUT): return {}
    m = re.search(r'const MODELS = (\{.*\});', open(OUT).read(), re.S); return json.loads(m.group(1)) if m else {}
if RIG:                                                                     # squelette d'un modèle déjà converti : mêmes os dans le même ordre, même échelle
    ref = stored()[RIG]; rn = ref['names']; rb = np.array(ref['bind']).reshape(-1, 3); assert sorted(rn) == sorted(names), 'os différents'
    mp = np.array([rn.index(n) for n in names]); hi_, lo_ = int(np.argmax(bind[:, 1])), int(np.argmin(bind[:, 1]))
    K = np.linalg.norm(rb[mp[hi_]] - rb[mp[lo_]]) / np.linalg.norm(bind[hi_] - bind[lo_]); OFF = bind[hi_] - rb[mp[hi_]] / K
    assert np.abs((bind - OFF) * K - rb[mp]).max() < 2e-3, 'pose de repos différente'
    jn = mp[jn]; names = rn; parent = ref['parent']; bind = rb; pos = ((pos - OFF) * K).astype(np.float32); WANT_ANIM = False
elif FIT: OFF = np.array([0, pos[:, 1].min(), 0]); K = 1.7 / (pos[:, 1].max() - pos[:, 1].min()); pos = ((pos - OFF) * K).astype(np.float32); bind = (bind - OFF) * K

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
        tmax = max(float(accf(s['input']).max()) for s in a['samplers']); fps_ = FPS * 2 if a['name'] in X2 else FPS; n = max(2, int(round(tmax * fps_)) + 1); times = np.arange(n) / fps_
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
    if RETARGET or BORROW:
        # Les deux squelettes ont les mêmes noms d'os et la même pose de repos (bras en croix), mais pas les mêmes proportions ni les mêmes axes :
        # on reporte, os par os, la rotation « monde » depuis le repos, puis on revient aux rotations locales du squelette d'arrivée.
        def qmul(a, b):
            ax, ay, az, aw = np.moveaxis(a, -1, 0); bx, by, bz, bw = np.moveaxis(b, -1, 0)
            return np.stack([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz], -1)
        qconj = lambda a: a * np.array([-1, -1, -1, 1.0])
        rq = lambda nd: np.array(nd.get('rotation', [0, 0, 0, 1]), float)
        def worlds(nds, par, local):                                        # rotations monde de tous les nœuds, à partir des rotations locales
            W_ = {}
            def get(i):
                if i not in W_: W_[i] = qmul(get(par[i]), local(i)) if i in par else local(i)
                return W_[i]
            return get
        def qrot(q, v): return qmul(qmul(q, np.concatenate([v, np.zeros(v.shape[:-1] + (1,))], -1)), qconj(q))[..., :3]
        wt_rest = worlds(nodes, par_node, lambda i: rq(nodes[i]))
        def source(path2, bmap):                                            # bmap : os d'arrivée → os de la source, quand les noms diffèrent
          j2, acc2 = load(path2); n2 = j2['nodes']; sk2 = j2['skins'][0]['joints']; par2 = {c: i for i, nd in enumerate(n2) for c in nd.get('children', [])}; name2 = {n2[i]['name']: i for i in sk2}
          ws_rest = worlds(n2, par2, lambda i: rq(n2[i]))
          ibm2 = acc2(j2['skins'][0]['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1); y2 = {n2[i]['name']: np.linalg.inv(ibm2[k])[1, 3] for k, i in enumerate(sk2)}
          tall = BW[:, 1, 3].max() / max(y2.values())
          if bmap:                                                          # proportions différentes : on compare la hauteur des hanches
              legs = [(BW[k][1, 3], y2[bmap[nm]]) for k, nm in enumerate(rawnames) if nm in bmap and re.search('thigh|upperleg', nm, re.I)]
              if legs: tall = legs[0][0] / legs[0][1]
          def carry(a, times, skip):
              n = len(times); L2 = {}; T2 = {}
              for c in a['channels']:
                  s_ = a['samplers'][c['sampler']]; t = acc2(s_['input'])[:, 0].astype(float); v = acc2(s_['output']).astype(float)
                  if len(t) == 1: t = np.array([0, 1.0]); v = np.vstack([v, v])
                  if c['target']['path'] == 'rotation': L2[c['target']['node']] = sample(t, v, times, True)
                  elif c['target']['path'] == 'translation': T2[c['target']['node']] = sample(t, v, times, False)
              ws = worlds(n2, par2, lambda i: L2[i] if i in L2 else np.repeat(rq(n2[i])[None], n, 0)); Wt = {}; R = {}; T = {}; rawT = {}
              for k in order:
                  nm = rawnames[k]; sn = bmap.get(nm, None if bmap else nm); src = name2.get(sn); up = Wt[parent[k]] if parent[k] >= 0 else (np.repeat(wt_rest(par_node[joints[k]])[None], n, 0) if joints[k] in par_node else np.repeat(np.array([[0, 0, 0, 1.0]]), n, 0))
                  if src is None or (skip and SKIP and SKIP.search(nm)): Wt[k] = qmul(up, np.repeat(restQ[k][None], n, 0))
                  else: Wt[k] = qmul(qmul(ws(src), qconj(ws_rest(src))), np.repeat(wt_rest(joints[k])[None], n, 0))
                  q = qmul(qconj(up), Wt[k]); q /= np.linalg.norm(q, axis=-1, keepdims=True)
                  if np.abs(np.abs((q * restQ[k]).sum(1)) - 1).max() > 1e-5: R[k] = q
                  if src in T2:
                      d = T2[src] - np.array(n2[src].get('translation', [0, 0, 0]), float); ratio = tall if bmap else BW[k][1, 3] / y2[nm] if y2[nm] > 0.2 else tall
                      if bmap:                                              # repères parents différents : on passe par le monde
                          d = qrot(ws_rest(par2[src]), d) if src in par2 else d
                          if joints[k] in par_node: d = qrot(qconj(wt_rest(par_node[joints[k]])), d)
                      if np.abs(d).max() > 1e-4: rawT[k] = trs(nodes[joints[k]])[0] + d * ratio; T[k] = fixT(k, rawT[k])
              if bmap and FOLLOW:                                           # pieds à part : replacés au bout du tibia, dans le repère de leur parent
                  PW = {}
                  def pw(k):
                      if k not in PW:
                          loc = rawT[k] if k in rawT else np.repeat(trs(nodes[joints[k]])[0][None], n, 0)
                          PW[k] = loc if parent[k] < 0 else pw(parent[k]) + qrot(Wt[parent[k]], loc)
                      return PW[k]
                  for fn, ln in FOLLOW.items():
                      kf, kl = rawnames.index(fn), rawnames.index(ln); off = qrot(qconj(wt_rest(joints[kl])), BW[kf][:3, 3] - BW[kl][:3, 3])
                      tgt = pw(kl) + qrot(Wt[kl], np.repeat(off[None], n, 0)); T[kf] = fixT(kf, qrot(qconj(Wt[parent[kf]]), tgt - pw(parent[kf])))
              return R, T
          return carry, {a['name']: a for a in j2.get('animations', [])}, acc2
        carry, anims2, acc2 = source(RETARGET, {}) if RETARGET else (None, {}, None)
        if GRIP:                                                            # les os laissés de côté (doigts) gardent la pose d'une image donnée
            gname, gf = GRIP.split(':'); Rg, _ = carry(anims2[gname], np.array([float(gf) / FPS, float(gf) / FPS + 1e-3]), False)
            for k in Rg:
                if SKIP and SKIP.search(rawnames[k]): restQ[k] = Rg[k][0]
        for name, a in anims2.items():
            if name in done or (CLIPS and name not in CLIPS): continue
            done.add(name); tmax = max(float(acc2(s_['input']).max()) for s_ in a['samplers']); n = max(2, int(round(tmax * FPS)) + 1)
            R, T = carry(a, np.arange(n) / FPS, True); rotJ |= set(R); trJ |= set(T); raw.append((name, n, R, T))
        left = list(BCLIPS)
        for bpath in (BORROW or '').split(','):                             # emprunts : plusieurs fichiers possibles, chaque animation prise dans celui qui la contient
            if not bpath: continue
            carry, anims3, acc3 = source(bpath, BMAP)
            for name in [x for x in left if x in anims3]:
                left.remove(name); a = anims3[name]; done.add(name); tmax = max(float(acc3(s_['input']).max()) for s_ in a['samplers']); n = max(2, int(round(tmax * FPS)) + 1)
                R, T = carry(a, np.arange(n) / FPS, True); rotJ |= set(R); trJ |= set(T); raw.append((name, n, R, T))
        assert not left, left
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
    if trJ and parent[trJ[0]] >= 0:                                         # squelette dont la racine est couchée (Z vers le haut) : axe vertical des déplacements du bassin
        up = int(np.argmax(np.abs(BW[parent[trJ[0]]][1, :3])))
        if up != 1: anim['up'] = up
if 'weld' in OPT:                                                           # sommets en double (même position, normale, UV, os) fusionnés
    key = np.hstack([np.round(pos * 2e4), np.round(nrm / np.maximum(1e-6, np.linalg.norm(nrm, axis=1, keepdims=True)) * 60), np.round(uv * 4096), jn, np.round(wt * 100)]).astype(np.int64)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1)
    print('weld', len(pos), '→', len(first)); pos, nrm, uv, jn, wt = pos[first], nrm[first], uv[first], jn[first], wt[first]; idx = inv[idx]
# quantification
lo, hi = pos.min(0), pos.max(0)
qp = np.round((pos - lo) / (hi - lo) * 65535).astype(np.uint16)
qn = np.round(nrm / np.maximum(1e-6, np.linalg.norm(nrm, axis=1, keepdims=True)) * 127).astype(np.int8)
quv = np.round(uv * 65535).astype(np.uint16)
wt = wt / wt.sum(1, keepdims=True); qw = np.round(wt * 255).astype(np.uint8)
# texture
if TEXFILE: im = Image.open(TEXFILE).convert('RGB')
elif not globals().get('texmat'): im = Image.new('RGB', (64, 64), (128, 128, 128))   # modèle sans image : seules les pastilles de couleur comptent
else:
    img = j['images'][j['textures'][texmat['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]
    bv = j['bufferViews'][img['bufferView']]; im = Image.open(io.BytesIO(b[bo + bv.get('byteOffset', 0): bo + bv.get('byteOffset', 0) + bv['byteLength']])).convert('RGB')
from PIL import ImageChops
def prep(im):
    im = im.resize((1024, TEXH), Image.LANCZOS)
    if GAMMA: im = im.point(lambda v: int(round(255 * (v / 255) ** GAMMA)))
    if EMIS: im = ImageChops.add(im, Image.open(EMIS).convert('RGB').resize(im.size, Image.LANCZOS))
    if tex_size != 1024 and not palette: im = im.resize((tex_size, tex_size), Image.LANCZOS)
    return im
im = prep(im)
if palette:
    full = Image.new('RGB', (1024, 1024)); full.paste(im, (0, 0))
    for i, c in enumerate(palette): full.paste(c, (i * 64, 960, i * 64 + 64, 1024))
    im = full
def jpeg(im): buf = io.BytesIO(); im.save(buf, 'JPEG', quality=88, optimize=True); return buf
buf = jpeg(im)
entry = {'lo': [round(float(x), 5) for x in lo], 'hi': [round(float(x), 5) for x in hi], 'nv': int(len(pos)), 'ni': int(len(idx)),
         'names': names, 'parent': parent, 'bind': [round(float(x), 5) for x in bind.reshape(-1)],
         'pos': b64(qp), 'nrm': b64(qn), 'uv': b64(quv), 'jn': b64(jn.astype(np.uint8)), 'wt': b64(qw), 'idx': b64(idx.astype(np.uint16)),
         'tex': 'data:image/jpeg;base64,' + base64.b64encode(buf.getvalue()).decode()}
out = OUT; cur = stored()
if anim: entry['anim'] = anim
if RIG: entry['anim'] = {'from': RIG}
if ALT: entry['texs'] = ['data:image/jpeg;base64,' + base64.b64encode(jpeg(prep(Image.open(a).convert('RGB'))).getvalue()).decode() for a in ALT]
cur[kind] = entry
open(out, 'w').write('// Fichier généré par tools/model.py et tools/beast.py — ne pas modifier à la main.\nconst MODELS = ' + json.dumps(cur, separators=(',', ':')) + ';\n')
print(kind, 'sommets', len(pos), 'triangles', len(idx) // 3, 'os', len(joints), 'texture', im.size, len(buf.getvalue()) // 1024, 'Ko', '→ models.js', os.path.getsize(out) // 1024, 'Ko')
for k, n in enumerate(names): print(k, n, parent[k], np.round(bind[k], 3))

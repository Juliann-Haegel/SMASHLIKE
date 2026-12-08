# Change la couleur de matériaux unis d'un .glb : python3 -I glbcol.py entrée.glb sortie.glb Nom=#rrggbb,Nom2=#rrggbb
import sys, json, struct
src, dst, spec = sys.argv[1:4]
d = open(src, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); rest = d[20 + n:]
want = dict(x.split('=') for x in spec.split(','))
for m in j['materials']:
    h = want.pop(m.get('name'), None)
    if h: m.setdefault('pbrMetallicRoughness', {})['baseColorFactor'] = [(int(h[i:i + 2], 16) / 255) ** 2.2 for i in (1, 3, 5)] + [1]; m.pop('emissiveFactor', None)
assert not want, want
b = json.dumps(j, separators=(',', ':')).encode(); b += b' ' * (-len(b) % 4)
open(dst, 'wb').write(d[:8] + struct.pack('<I', 12 + 8 + len(b) + len(rest)) + struct.pack('<I', len(b)) + b'JSON' + b + rest)
print('ok', dst.split('/')[-1], [m.get('name') for m in j['materials']])

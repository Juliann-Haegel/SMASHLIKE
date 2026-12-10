# Textures de Senn retravaillées (modèle « Monk », Quaternius, CC0) : la texture d'origine est presque d'une seule teinte brune ;
# ici la peau s'éclaircit, la robe et la ceinture prennent de vraies couleurs, la barbe et les bandages blanchissent, le chapelet fonce.
# La tenue de base et les trois tenues de rechange sont réécrites dans src/models.js (rien d'autre n'y change).
#   python3 -I tools/senn70.py <Monk_Texture.png> [taille=512, une puissance de deux] [dossier d'aperçus]
import sys, re, json, io, base64, os
import numpy as np
from PIL import Image
src = sys.argv[1]; size = int(sys.argv[2]) if len(sys.argv) > 2 else 512; prev = sys.argv[3] if len(sys.argv) > 3 else None
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'models.js')
im = np.asarray(Image.open(src).convert('RGB').resize((1024, 1024), Image.LANCZOS)).astype(np.float32) / 255
mx = im.max(2); mn = im.min(2); d = mx - mn; sat = np.where(mx > 0, d / np.maximum(mx, 1e-6), 0); L = im @ np.array([0.3, 0.59, 0.11])
r, g, b = im[..., 0], im[..., 1], im[..., 2]
hue = np.where(mx == r, ((g - b) / np.maximum(d, 1e-6)) % 6, np.where(mx == g, (b - r) / np.maximum(d, 1e-6) + 2, (r - g) / np.maximum(d, 1e-6) + 4)) / 6
step = lambda x, a, c: np.clip((x - a) / (c - a), 0, 1)
vivid = step(sat, 0.33, 0.39)                                  # peau et ceinture : couleurs franches ; le reste est du tissu terne
warm = 1 - step(hue, 0.094, 0.102)                             # peau (orangée) d'un côté, ceinture (ocre jaune) de l'autre
skin = vivid * warm * step(L, 0.24, 0.29); sash = vivid * (1 - warm)
dull = 1 - vivid
robe = dull * (1 - step(L, 0.25, 0.29)) * (1 - warm * step(sat, 0.30, 0.34))   # la robe sombre
beads = dull * (1 - step(L, 0.25, 0.29)) * warm * step(sat, 0.30, 0.34) + vivid * warm * (1 - step(L, 0.24, 0.29))   # le chapelet de bois
wrap = dull * step(L, 0.25, 0.29) * (1 - step(L, 0.36, 0.41))  # bandages gris
white = dull * step(L, 0.36, 0.41)                             # barbe, sourcils, toile claire
Lg = L ** 0.72                                                 # même éclaircissement des tons sombres que la conversion d'origine
def tex(robe_c, sash_c):
    sh = lambda ref, lo=0.55, hi=1.5: np.clip(Lg / ref, lo, hi)[..., None]         # le relief peint d'origine est gardé
    out = (im ** 0.72) * np.clip(1 - skin - sash - robe - beads - wrap - white, 0, 1)[..., None]
    out += skin[..., None] * sh(0.47) * np.array([0.86, 0.63, 0.46])
    out += sash[..., None] * sh(0.54) * np.array(sash_c)
    out += robe[..., None] * sh(0.325, 0.6, 1.6) * np.array(robe_c)
    out += beads[..., None] * sh(0.31) * np.array([0.30, 0.17, 0.11])
    out += wrap[..., None] * sh(0.42) * np.array([0.80, 0.76, 0.68])
    out += white[..., None] * sh(0.60, 0.6, 1.25) * np.array([0.95, 0.94, 0.90])
    return Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8)).resize((size, size), Image.LANCZOS)
SETS = [((0.93, 0.50, 0.13), (0.56, 0.13, 0.12)),              # base : robe safran, ceinture grenat
        ((0.24, 0.42, 0.86), (0.96, 0.80, 0.34)),              # bleu et or
        ((0.74, 0.16, 0.22), (0.98, 0.90, 0.62)),              # rouge et crème
        ((0.24, 0.56, 0.35), (0.95, 0.62, 0.56))]              # vert et rose
def url(i): buf = io.BytesIO(); i.save(buf, 'JPEG', quality=88, optimize=True); return 'data:image/jpeg;base64,' + base64.b64encode(buf.getvalue()).decode()
ims = [tex(*s) for s in SETS]
if prev:
    for k, i in enumerate(ims): i.save(os.path.join(prev, f'senn-tex{k}.png'))
s = open(OUT).read(); M = json.loads(re.search(r'const MODELS = (\{.*\});', s, re.S).group(1))
M['monk']['tex'] = url(ims[0]); M['monk']['texs'] = [url(i) for i in ims[1:]]
open(OUT, 'w').write(s[:s.index('const MODELS = ')] + 'const MODELS = ' + json.dumps(M, separators=(',', ':')) + ';\n')
print('monk : 4 textures', size, 'px →', os.path.getsize(OUT) // 1024, 'Ko')

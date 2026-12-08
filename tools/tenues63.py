# Tenues de rechange : python3 -I alts63.py monk|mech <texture.png> <dossier de sortie>
import sys, colorsys
import numpy as np
from PIL import Image
kind, src, out = sys.argv[1:4]
im = np.asarray(Image.open(src).convert('RGB').resize((1024, 1024), Image.LANCZOS)).astype(np.float32) / 255
L = im @ np.array([0.3, 0.59, 0.11]); mx = im.max(2); mn = im.min(2); sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
def save(a, name): Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).save(f'{out}/{kind}{name}.png')
if kind == 'monk':                                  # la tunique sombre et l'écharpe ocre changent de couleur ; peau, barbe et toile claire ne bougent pas
    k = np.clip((0.285 - L) / 0.05, 0, 1)[..., None]; e = np.clip((sat - 0.50) / 0.08, 0, 1)[..., None] * (1 - k)
    for i, (tint, sash) in enumerate([((0.26, 0.42, 0.85), (0.95, 0.80, 0.35)), ((0.80, 0.20, 0.26), (0.98, 0.90, 0.60)), ((0.26, 0.58, 0.36), (0.95, 0.60, 0.55))]):
        save(im * (1 - k - e) + (0.10 + L[..., None] * 2.6) * np.array(tint) * k + (L[..., None] * 1.7 * np.array(sash)) * e, i)
else:                                               # la peinture change de teinte ; le métal nu et la rouille ne bougent pas
    h = np.zeros_like(L); d = mx - mn; r, g, b = im[..., 0], im[..., 1], im[..., 2]
    h = np.where(mx == r, ((g - b) / np.maximum(d, 1e-6)) % 6, np.where(mx == g, (b - r) / np.maximum(d, 1e-6) + 2, (r - g) / np.maximum(d, 1e-6) + 4)) / 6
    paint = np.clip((sat - 0.3) / 0.15, 0, 1) * (np.abs(h - 0.46) < 0.09)
    for i, (hue, sm, vm) in enumerate([(0.02, 1.0, 1.05), (0.13, 1.0, 1.15), (0.62, 0.9, 1.0)]):
        hs = np.full_like(h, hue); s2 = np.clip(sat * sm, 0, 1); v2 = np.clip(mx * vm, 0, 1)
        i6 = np.floor(hs * 6).astype(int) % 6; f = hs * 6 - np.floor(hs * 6); p_ = v2 * (1 - s2); q_ = v2 * (1 - f * s2); t_ = v2 * (1 - (1 - f) * s2)
        rgb = np.stack([np.choose(i6, [v2, q_, p_, p_, t_, v2]), np.choose(i6, [t_, v2, v2, q_, p_, p_]), np.choose(i6, [p_, p_, t_, v2, v2, q_])], -1)
        save(im * (1 - paint[..., None]) + rgb * paint[..., None], i)
print('ok')

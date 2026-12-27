"""One drooping spray of deodar needles, seen from above, for the trees of the gorge.   python needle.py out_dir"""
import sys, math, numpy as np
from PIL import Image, ImageDraw, ImageFilter
S = 1024; im = Image.new('RGBA', (S, S // 2), (0, 0, 0, 0)); d = ImageDraw.Draw(im); r = np.random.default_rng(4)
def twig(x, y, a, l, w, dep):
    n = max(3, int(l / 7)); px, py = x, y
    for i in range(n):
        t = i / n; a2 = a + math.sin(t * 3) * .12; nx, ny = px + math.cos(a2) * l / n, py + math.sin(a2) * l / n; d.line([px, py, nx, ny], fill=(74, 58, 38, 255), width=max(1, int(w * (1 - t * .7))))
        if dep and i > 0 and i % (3 if dep == 2 else 4) == 0:
            for s in (-1, 1): twig(nx, ny, a2 + s * (.75 + r.random() * .25), l * (.42 if dep == 2 else .3) * (1.06 - t) * (.8 + .4 * r.random()), w * .5, dep - 1)
        for k in range(5):
            b = a2 + (1 if k % 2 else -1) * (.45 + r.random() * .75); q = 13 + r.random() * 13; g = r.random(); d.line([nx, ny, nx + math.cos(b) * q, ny + math.sin(b) * q], fill=(int(34 + 44 * g), int(66 + 58 * g), int(38 + 26 * g), 255), width=3)
        px, py = nx, ny
twig(8, S // 4, 0, S * .93, 11, 2)
a = np.asarray(im, float); al = a[..., 3:] / 255; b = np.asarray(im.filter(ImageFilter.GaussianBlur(9)), float); fill = b[..., :3] / np.maximum(b[..., 3:] / 255, .02); rgb = a[..., :3] * al + np.clip(fill, 0, 255) * (1 - al); Image.fromarray(np.concatenate([np.where(b[..., 3:] > .5, rgb, [48, 84, 48]), a[..., 3:]], 2).astype('u1')).resize((512, 256), Image.LANCZOS).save(sys.argv[1] + '/needle.webp', quality=86)

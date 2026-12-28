"""Лист портретов для стен ателье: assets/textures/paris/studio-prints.webp, серый, 6×5 карточек 208×288.
Портреты снимает sh tools/blender/run.sh decora --only=- --prints=all (qa/tmp/prints), виды Парижа — CC0, см. docs/ASSETS.md.
Старение здесь: кривая пластины, затемнённые края, зерно, пылинки. Тон накладывает игра. Порядок карточек повторён в src/decor/studio-prints.ts."""
import glob
import os

import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
W, H, COLS = 208, 288, 6
ORDER = '''perrin dame soldat jumelles baryton grandmere
mariee capitaine cuisinier marin lutteur bouge
famille noces professeur cycliste fillette colonel
poete modiste etudiant commis veuve soeur
cheval pigeon chapeau'''.split()
VIEWS = ['impasse-briare', 'statue-industrie', 'hotel-de-cluny']
rng = np.random.default_rng(1896)


def grey(f):
    return np.asarray(Image.open(f).convert('L').resize((W, H), Image.LANCZOS), float) / 255


def load(n):
    if n in VIEWS:
        return grey(f'{ROOT}/assets/photos/paris/{n}.webp')
    a = [grey(q) for q in sorted(glob.glob(f'{ROOT}/qa/tmp/prints/{n}-?.png')) or [f'{ROOT}/qa/tmp/prints/{n}.png']]
    # вертелся: выдержка сложила все положения, дольше всего он просидел в середине
    k = np.array([.16, .2, .3, .2, .14][: len(a)])
    return sum(x * q for x, q in zip(a, k / k.sum()))


def melt(a, r):
    """Виньетка по моде: портрет тает в светлой бумаге."""
    k = np.clip((r - .36) / .15, 0, 1)
    k = k * k * (3 - 2 * k)
    return a * (1 - k) + .93 * k


def age(a, i, view):
    lo, hi = np.percentile(a, .6), np.percentile(a, 99.4)
    a = np.clip((a - lo) / (hi - lo), 0, 1)
    if not view:
        a = a ** 1.22
        a = a + .55 * (a - .5) * (1 - np.abs(2 * a - 1))  # крутая середина
        soft = np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(5)), float) / 255
        a = 1 - (1 - a) * (1 - .1 * soft)  # ореол в светах
    y, x = np.mgrid[0:H, 0:W]
    r = np.hypot((x / W - .5) * 1.05, y / H - .46)
    a = a * (1 - .42 * np.clip((r - .33) / .34, 0, 1) ** 1.6) if i % 3 or view else melt(a, r)
    a = a + rng.normal(0, .018, a.shape)
    for _ in range(rng.integers(2, 6)):
        cx, cy, q = rng.uniform(0, W), rng.uniform(0, H), rng.uniform(.5, 1.3)
        a = np.where(np.hypot(x - cx, y - cy) < q, a + rng.choice((-.35, .4)), a)
    return np.clip(a * .9 + .045, 0, 1)


names = ORDER + VIEWS
S = np.zeros((H * -(-len(names) // COLS), W * COLS))
for i, n in enumerate(names):
    S[i // COLS * H : (i // COLS + 1) * H, i % COLS * W : (i % COLS + 1) * W] = age(load(n), i, n in VIEWS)
out = f'{ROOT}/assets/textures/paris/studio-prints.webp'
Image.fromarray((S * 255).astype('uint8')).convert('RGB').save(out, quality=82, method=6)
print(out, os.path.getsize(out) // 1024, 'КБ')

"""Пробные отпечатки: qa/shots/photo-ny-*.png. Прямая печать, печать рукой овалами из frames.json, фильтры игры.

python tools/photos/ny/proof.py [id ...] — трудные кадры; --rolls — позитивные листы плёнок.
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from lib import GRADES, NEG, oval, print_  # noqa: E402
from spec import FRAMES, ROLLS  # noqa: E402

ROOT = HERE.parent.parent.parent
SRC, OUT = ROOT / "assets/photos/ny", ROOT / "qa/shots"


def load(name):
    return np.asarray(Image.open(SRC / f"{name}.webp").convert("L"), np.float64) / 255 * NEG


def sheet(cells, cols, path):
    w, h = cells[0][1].size
    s = Image.new("L", (cols * (w + 8), (len(cells) + cols - 1) // cols * (h + 22)), 60)
    d = ImageDraw.Draw(s)
    for i, (t, im) in enumerate(cells):
        x, y = i % cols * (w + 8), i // cols * (h + 22)
        s.paste(im, (x, y + 18))
        d.text((x + 4, y + 3), t, fill=255)
    s.save(path)


def pic(a, long):
    im = Image.fromarray(np.rint(a * 255).astype(np.uint8))
    im.thumbnail((long, long), Image.LANCZOS)
    return im


def hand(f, shape):
    """Что сделал бы игрок: мягкие овалы без подгонки по контуру."""
    m = np.zeros(shape)
    a = max([v for _, v in f.get("thin", [])] + [f["sky"]["add"] if "sky" in f else .3])
    for e in f.get("dodge", []):
        m -= a * .9 * oval(shape, e, .5)
    b = np.zeros(shape)
    for e in f.get("burn", []):
        b = np.maximum(b, a * oval(shape, e, .5))
    return m + b


if __name__ == "__main__":
    args = sys.argv[1:]
    OUT.mkdir(parents=True, exist_ok=True)
    if "--rolls" in args:
        for r in ROLLS:
            im = np.asarray(Image.open(SRC / f"contact-{r}.webp").convert("L"), np.float64) / 255 * NEG
            pic(print_(im), 1920).save(OUT / f"photo-ny-roll-{r}.png")
        args.remove("--rolls")
    for f in FRAMES:
        if not (f["id"] in args or (not args and ("thin" in f or "sky" in f))):
            continue
        d = load(f["id"])
        m = hand(f, d.shape)
        long = 900 if f.get("tall") else 940
        cells = [("straight", pic(print_(d), long)), ("dodge / burn by hand", pic(print_(d, stops=m), long))]
        cells += [(f"filter {g}, by hand" if g != 1 else "filter 1, straight", pic(print_(d, k, m if g != 1 else 0), long))
                  for g, k in GRADES.items() if g in (1, 7)]
        sheet(cells, 4 if f.get("tall") else 2, OUT / f"photo-ny-{f['id']}.png")
        x, y, rx, ry = f["main"]
        o = oval(d.shape, f["main"], .9) > .5
        r = lambda a: round(float(np.median(.9 * a[o] ** 2.2 + .008)), 3)  # noqa: E731
        q = lambda a: np.round(np.percentile(a[o], (5, 50, 95)), 2)  # noqa: E731
        line = f"{f['id']} main straight {r(print_(d))} {q(print_(d))} -> {r(print_(d, stops=m))} {q(print_(d, stops=m))}"
        for e in f.get("burn", [])[:1]:
            o = (oval(d.shape, [e[0], e[1], e[2] * .8, e[3] * .8], .9) > .5)
            line += f" | sky {q(print_(d))} -> {q(print_(d, stops=m))}"
        print(line)

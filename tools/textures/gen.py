"""Карты ателье: python tools/textures/gen.py [имена функций]. Всё рисуется numpy, плитки бесшовные.
Служебные карты серые и общие для многих материалов: в каждом канале своё, цвет даёт материал (src/art/materials.ts)."""
import sys
import numpy as np
from util import blur, field, grid, norm, pick, rng, save, smooth, u01


def lines(n, count, length, width, spread=.25, soft=.6):
    """Царапины: тонкие периодические отрезки с лёгкой дугой, мягкие концы."""
    a = np.zeros((n, n))
    for _ in range(count):
        x, y = rng.random(2) * n
        t, L = rng.normal(0, spread) + (rng.random() < .3) * rng.random() * 3.1, length * n * rng.uniform(.3, 1)
        m = int(L * 2)
        s = np.linspace(0, 1, m)
        bend = rng.normal(0, .12)
        px, py = x + np.cos(t + bend * s) * L * s, y + np.sin(t + bend * s) * L * s
        w, k = rng.uniform(.5, 1) * width, rng.uniform(.25, 1) * np.sin(np.pi * s) ** .5
        for d in np.arange(-1, 2):
            xi, yi = (px + d * np.sin(-t)).astype(int) % n, (py + d * np.cos(t)).astype(int) % n
            np.maximum.at(a, (yi, xi), k * np.exp(-(d / w) ** 2))
    return blur(a, soft)


def detail():
    """R — пятна и потёки, G — мелкое зерно, B — царапины."""
    n = 1024
    r = u01(field(n, .16, .16, 2.2) * .7 + field(n, .05, .05) * .45 + field(n, .02, .02) * .25)
    g = u01(field(n, .0045, .0045) * .7 + field(n, .011, .011) * .6)
    b = np.clip(lines(n, 330, .16, .8) * 1.5, 0, 1)
    save('detail', np.stack([r, g, b], -1), 62)


def relief():
    """RG — нормаль бугорков краски, литья и штукатурки, B — высота."""
    n = 512
    h = field(n, .016, .016) + field(n, .034, .034) * .6
    v = norm(h * .0016, .32)
    save('relief', np.stack([v[..., 0], v[..., 1], u01(h)], -1), 88)


def brush():
    """Вдоль U: R — тонкая шлифовка (и пряди волос), G — широкие полосы, B — пятна патины."""
    n = 1024
    r = u01(field(n, .35, .0012) * .8 + field(n, .12, .0008) * .7 + field(n, .5, .005) * .5)
    g = u01(field(n, .8, .02) + field(n, .3, .05) * .5)
    cl = u01(field(n, .10, .045, 1.8) + field(n, .02, .012) * .55)
    b = np.clip(smooth(.35, .75, cl) * .75 + u01(field(n, .006, .004)) * .3, 0, 1)
    save('brush', np.stack([r, g, b], -1), 76)


def fiber():
    """R — волокно бумаги и картона, G — саржа, B — кожа (морщины)."""
    n = 512
    r = u01(np.maximum(field(n, .03, .0025), field(n, .0035, .022)) + field(n, .004, .004) * .5)
    x, y = grid(n)
    c = 32
    u, v = x / n * c, y / n * c
    warp, weft = np.abs(np.sin(np.pi * u)), np.abs(np.sin(np.pi * v))
    over = ((np.floor(u) + np.floor(v)) % 4) < 2
    g = np.clip(np.where(over, .45 + .55 * warp, .2 + .55 * weft) + field(n, .004, .004) * .06, 0, 1)
    cr = np.abs(field(n, .022, .022)) * .7 + np.abs(field(n, .009, .009)) * .4
    b = smooth(.02, .5, cr)
    save('fiber', np.stack([r, g, b], -1), 80)


def board(n):
    """Древесина вдоль U: яркость и доля поздних колец."""
    x, y = grid(n)
    x, y = x / n, y / n
    warp = field(n, .5, .16) * .0085 + field(n, .2, .05) * .0022
    ring = np.zeros((n, n))
    for f, k in ((9, .45), (23, .35), (57, .25)):
        ring += k * np.sin(2 * np.pi * (f * (y + warp) + .6 * np.sin(2 * np.pi * (y + warp) * 2)))
    late = smooth(.15, .95, u01(ring))
    pore = smooth(1.4, 2.6, field(n, .035, .0011))
    return .92 - .19 * late - .15 * pore + field(n, .2, .0016) * .03 + field(n, .3, .12) * .03, late


def wood():
    """Доска, волокно вдоль U; средняя яркость 0.8 (в материале делится обратно)."""
    a, late = board(1024)
    warm = np.stack([a, a - .035 * late, a - .085 * late], -1)
    save('wood', warm * .8 / warm.mean(), 78)


def parquet():
    """Ёлочка: дощечки 8 × 40 см под 45°. Плитка карты 1.1314 м. Цветная, средняя яркость 0.8."""
    n, k, w = 1024, 5, .08
    T = 10 * 2 ** .5 * w
    x, y = grid(n)
    x, y = x / n * T, y / n * T
    a, b = (x + y) / 2 ** .5 / w, (y - x) / 2 ** .5 / w  # клетки 8 см, повёрнутые на 45°
    i, j = np.floor(a), np.floor(b)
    d = (i - j) % (2 * k)
    hor = d < k
    # начало дощечки и место внутри неё, в клетках
    i0, j0 = np.where(hor, i - d, i), np.where(hor, j, j - (2 * k - 1 - d))
    along, across = np.where(hor, a - i0, b - j0), np.where(hor, b - j0, a - i0)
    # один номер у дощечки по обе стороны шва плитки: сдвиги (10,10) и (10,-10)
    cx, cy = np.where(hor, i0 + 2.5, i0 + .5), np.where(hor, j0 + .5, j0 + 2.5)
    px, py = ((cx - cy) / 2 ** .5 * w / T) % 1, ((cx + cy) / 2 ** .5 * w / T) % 1
    key = (np.round(px * 200) % 200 * 211 + np.round(py * 200) % 200 * 17).astype(int)
    rnd = np.random.default_rng(7).random((60000, 4))[key]
    g, late = board(1024)
    s = pick(g, (along * w / .9 + rnd[..., 0]) * 1024, (across * w / .9 + rnd[..., 1]) * 1024)
    tone = (.80 + .26 * rnd[..., 2] ** 1.3)[..., None] * (1 + (rnd[..., 3:4] - .5) * np.array([.02, -.02, -.12]))
    e = np.minimum(np.minimum(across, 1 - across), np.minimum(along, k - along)) * w
    gap = 1 - .72 * np.exp(-(e / .0011) ** 2) - .10 * np.exp(-(e / .005) ** 2)
    c = s[..., None] ** 1.25 * tone * gap[..., None] * (1 + field(n, .14, .14)[..., None] * .035)
    save('parquet', c * .8 / c.mean(), 80)


def tile():
    """Тометты: шестиугольная обожжённая плитка 15 см, карта 1.05 м. RG — нормаль, B — яркость."""
    n = 1024
    x, y = grid(n)
    u, v = x / n * 7, y / n * 4  # две сетки центров: (0,0) и (.5,.5)
    best = np.full((n, n), 9.)
    idx = np.zeros((n, n), int)
    lx, ly = np.zeros((n, n)), np.zeros((n, n))
    for q, (ox, oy) in enumerate(((0, 0), (.5, .5))):
        cu, cv = np.floor(u - ox + .5), np.floor(v - oy + .5)
        dx, dy = u - ox - cu, (v - oy - cv) * 3 ** .5
        r = np.hypot(dx, dy)
        m = r < best
        best = np.where(m, r, best)
        idx = np.where(m, (cu % 7 + 7 * (cv % 4) + 28 * q).astype(int), idx)
        lx, ly = np.where(m, dx, lx), np.where(m, dy, ly)
    e = .5 - np.maximum(np.abs(lx), np.maximum(np.abs(lx * .5 + ly * .866), np.abs(lx * .5 - ly * .866)))
    m = smooth(.012, .045, e + field(n, .03, .03) * .006)
    rnd = np.random.default_rng(4).random((56, 3))[idx]
    tone = .68 + .26 * rnd[..., 0]
    b = .42 * (1 - m) + (tone + field(n, .05, .05) * .035 + field(n, .008, .008) * .02) * m
    h = blur(m, 2.5) * .0032 + (lx * (rnd[..., 1] - .5) + ly * (rnd[..., 2] - .5)) * .003 + field(n, .03, .03) * .00018
    q = norm(h, 1.05)
    save('tile', np.stack([q[..., 0], q[..., 1], b], -1), 86)


def wallpaper():
    """Обои с дамасским узором, 0.36 м. RG — нормаль, B — яркость: узор светлее и глаже фона."""
    n = 512
    x, y = grid(n)
    out = np.zeros((n, n))

    def motif(px, py):
        """Крупный цветок в стрельчатой рамке: симметричен по x, высота 1."""
        ax = np.abs(px)
        r, t = np.hypot(ax, py), np.arctan2(ax, py)
        frame = np.abs(ax - .235 * np.cos(np.pi * py * 1.0) ** 2 * (1 + .18 * np.cos(6 * np.pi * py))) - .012
        leaf = r - .15 * np.abs(np.cos(2.5 * t)) ** .6 - .035
        hole = np.abs(r - .062) - .009
        stem = np.maximum(ax - .010, np.abs(py) - .40)
        side = np.hypot((ax - .105) * 1.0 - (py + .27) * .5, (py + .27) * .8 + (ax - .1) * .45) - .055
        top = np.hypot(ax * 1.9 - .05, py - .30) - .07
        d = np.minimum.reduce([frame, np.maximum(leaf, -hole), stem, side, top])
        return smooth(.006, -.006, d)
    for ox, oy in ((0, 0), (.5, .5)):
        px, py = (x / n - ox + .5) % 1 - .5, (y / n - oy + .5) % 1 - .5
        out = np.maximum(out, motif(px * 1.0, -py))
    q = norm(blur(out, 1.6) * .0009 + field(n, .004, .02) * .00006, .36)
    b = .71 + .115 * out + field(n, .003, .003) * .008 + field(n, .2, .2) * .012
    save('wallpaper', np.stack([q[..., 0], q[..., 1], b], -1), 86)


def lace():
    """Кружево 0.1 м: сетка, цветы и фестоны. Цветная: дырки тёмные."""
    n = 512
    x, y = grid(n)
    u, v = x / n, y / n
    c = 24
    net = np.maximum(np.abs(np.cos(np.pi * c * (u + v) / 1)), np.abs(np.cos(np.pi * c * (u - v) / 1))) ** 9
    a = net * .62
    for ox, oy in ((0, 0), (.5, .5)):
        px, py = (u - ox + .5) % 1 - .5, (v - oy + .5) % 1 - .5
        r, t = np.hypot(px, py), np.arctan2(py, px)
        pet = .10 + .12 * np.abs(np.cos(3 * t)) ** .7
        body = smooth(pet, pet - .015, r)
        vein = 1 - .55 * smooth(.012, .004, np.abs(r - pet * .72)) - .5 * smooth(.035, .028, r)
        ring = smooth(.012, .006, np.abs(r - .275 - .02 * np.cos(12 * t)))
        a = np.maximum(a, np.maximum(body * vein, ring))
    a = .30 + .66 * np.clip(blur(a, .7), 0, 1) * (1 + field(n, .004, .004) * .05)
    save('lace', np.stack([a, a * .985, a * .95], -1), 80)


def rug():
    """Ковёр целиком, 3:2, бахрома дописывается геометрией. Развёртка 0..1."""
    from PIL import Image, ImageDraw
    import os
    from util import OUT, rgb
    W, H, s = 1024, 683, 2
    red, deep, blue, cream, ochre, rose = (rgb(c) for c in (0x8a2f2a, 0x4c1b1e, 0x2b3650, 0xd9c7a0, 0xb98a48, 0xb06a5a))
    im = Image.new('RGB', (W * s, H * s), tuple(int(v * 255) for v in deep))
    d = ImageDraw.Draw(im)
    C = lambda c: tuple(int(v * 255) for v in c)

    def poly(cx, cy, pts, col): d.polygon([((cx + a) * s, (cy + b) * s) for a, b in pts], fill=C(col))
    def rect(m, col): d.rectangle([m * s, m * s, (W - m) * s, (H - m) * s], fill=C(col))
    def flower(cx, cy, r, col, mid, k=8):
        t = np.linspace(0, 2 * np.pi, 65)
        q = r * (.72 + .28 * np.cos(k * t))
        poly(cx, cy, list(zip(q * np.cos(t), q * np.sin(t))), col)
        poly(cx, cy, list(zip(r * .42 * np.cos(t), r * .42 * np.sin(t))), mid)
    for m, col in ((8, cream), (13, deep), (22, blue), (92, cream), (97, ochre), (103, deep), (108, red)):
        rect(m, col)
    # кайма: цветы и ромбы
    for i in range(15):
        x = 57 + i * (W - 114) / 14
        for y in (57, H - 57):
            flower(x, y, 25 if i % 2 else 17, rose if i % 2 else cream, ochre if i % 2 else red)
    for i in range(1, 9):
        y = 57 + i * (H - 114) / 9
        for x in (57, W - 57):
            flower(x, y, 25 if i % 2 else 17, cream if i % 2 else rose, red if i % 2 else ochre)
    cx, cy = W / 2, H / 2
    # поле: мелкие цветы шахматкой
    for i in range(-9, 10):
        for j in range(-6, 7):
            if (i + j) % 2 == 0 and abs(i * 42) < W / 2 - 128 and abs(j * 38) < H / 2 - 125:
                flower(cx + i * 42, cy + j * 38, 11, [ochre, rose, cream][(i * 2 + j) % 3], deep, 5)
    # медальон и углы
    t = np.linspace(0, 2 * np.pi, 181)
    for k, col in ((1, cream), (.95, blue), (.72, ochre), (.68, deep), (.44, cream), (.40, rose), (.2, blue)):
        q = k * (1 + .07 * np.cos(16 * t))
        poly(cx, cy, list(zip(235 * q * np.cos(t), 165 * q * np.sin(t))), col)
    for a in np.arange(16) / 16 * 2 * np.pi:
        flower(cx + 196 * np.cos(a), cy + 137 * np.sin(a), 13, cream, red, 6)
        flower(cx + 132 * np.cos(a + .2), cy + 92 * np.sin(a + .2), 9, ochre, cream, 5)
    flower(cx, cy, 44, ochre, red)
    for sx in (0, 1):
        for sy in (0, 1):
            x, y = 108 + sx * (W - 216), 108 + sy * (H - 216)
            for k, col in ((1, cream), (.94, blue), (.6, ochre), (.54, deep)):
                q = np.linspace(0, np.pi / 2, 40)
                rr = 125 * k * (1 + .08 * np.cos(12 * q))
                poly(x, y, [(0, 0)] + [((1 - 2 * sx) * a, (1 - 2 * sy) * b) for a, b in zip(rr * np.cos(q), rr * np.sin(q))], col)
            flower(x + (1 - 2 * sx) * 38, y + (1 - 2 * sy) * 38, 17, cream, red, 6)
    im = np.asarray(im.resize((W, H), Image.LANCZOS)) / 255.
    f = field(1024, .0016, .003)[:H]
    wear = field(1024, .12, .12)[:H]
    ys = np.arange(H)[:, None]
    a = im * (1 + f * .07 + wear * .05 + .05 * np.sin(ys * np.pi * .66))[..., None]
    a = a * .93 + a.mean(-1, keepdims=True) * .09
    p = os.path.join(OUT, 'paris', 'rug.webp')
    Image.fromarray((np.clip(a, 0, 1) * 255).astype('uint8')).save(p, quality=78, method=6)
    print('rug', os.path.getsize(p) // 1024, 'КБ')


ALL = [detail, relief, brush, fiber, wood, parquet, tile, wallpaper, lace, rug]
if __name__ == '__main__':
    for f in ALL:
        if len(sys.argv) < 2 or f.__name__ in sys.argv[1:]:
            f()

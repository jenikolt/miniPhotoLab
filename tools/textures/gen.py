"""Карты цеха: python tools/textures/gen.py [имена функций]. Всё рисуется numpy, плитки бесшовные.
Служебные карты серые и общие для многих материалов: в каждом канале своё, цвет даёт материал (src/art/materials.ts)."""
import sys
import numpy as np
from util import blur, field, grid, norm, rng, save, smooth, u01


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
    """RG — нормаль «апельсиновой корки» краски, B — её высота (годится и литью, и штукатурке)."""
    n = 512
    h = field(n, .016, .016) + field(n, .034, .034) * .6
    v = norm(h * .0016, .32)
    save('relief', np.stack([v[..., 0], v[..., 1], u01(h)], -1), 88)


def brush():
    """Волокно проката вдоль U: R — тонкая шлифовка, G — широкие полосы валка, B — пятна окалины."""
    n = 1024
    r = u01(field(n, .35, .0012) * .8 + field(n, .12, .0008) * .7 + field(n, .5, .005) * .5)
    g = u01(field(n, .8, .02) + field(n, .3, .05) * .5)
    cl = u01(field(n, .10, .045, 1.8) + field(n, .02, .012) * .55)
    b = np.clip(smooth(.35, .75, cl) * .75 + u01(field(n, .006, .004)) * .3, 0, 1)
    save('brush', np.stack([r, g, b], -1), 80)


def fiber():
    """R — волокно бумаги и картона, G — саржа, B — кожа и резина (морщины)."""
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


def wood():
    """Доска, волокно вдоль U; средняя яркость приведена к 0.8 (в материале делится обратно)."""
    n = 1024
    x, y = grid(n)
    x, y = x / n, y / n
    warp = field(n, .5, .16) * .0085 + field(n, .2, .05) * .0022
    ring = np.zeros((n, n))
    for f, k in ((9, .45), (23, .35), (57, .25)):
        ring += k * np.sin(2 * np.pi * (f * (y + warp) + .6 * np.sin(2 * np.pi * (y + warp) * 2)))
    late = smooth(.15, .95, u01(ring))
    pore = smooth(1.4, 2.6, field(n, .035, .0011))
    a = .92 - .17 * late - .12 * pore + field(n, .2, .0016) * .026 + field(n, .3, .12) * .02
    warm = np.stack([a, a - .035 * late, a - .085 * late], -1)
    save('wood', warm * .8 / warm.mean(), 80)


def lino():
    """Линолеум: плитка 0.8 м, шашки 0.4 м двух близких тонов, мраморные разводы и крошка. Средняя яркость 0.8."""
    n = 1024
    x, y = grid(n)
    c = ((x // (n // 2) + y // (n // 2)) % 2)[..., None]
    v = smooth(.3, .9, np.abs(field(n, .09, .035) + field(n, .03, .012) * .5))
    v = np.where(c[..., 0] > 0, v, np.roll(v.T, 200, 0))
    a = np.array([.87, .855, .815]) * (1 - c) + np.array([.735, .785, .76]) * c
    a = a * (1.02 - .045 * v[..., None])
    for col, thr in (((.55, .5, .44), 2.35), ((.98, .97, .93), 2.2), ((.62, .42, .34), 2.9), ((.45, .55, .52), 2.6)):
        k = smooth(thr, thr + .35, field(n, .0028, .0028))[..., None] * .55
        a = a * (1 - k) + np.array(col) * k
    e = np.minimum(np.minimum(x % (n // 2), n // 2 - x % (n // 2)), np.minimum(y % (n // 2), n // 2 - y % (n // 2)))
    a = a * (1 - .30 * np.exp(-(e / 1.5) ** 2))[..., None]
    save('lino', a * .8 / a.mean(), 82)


def stone():
    """Столешница под камень: крошка трёх размеров, 0.4 м. Средняя яркость 0.8."""
    n = 512
    a = np.ones((n, n, 3)) * .78 + field(n, .1, .1)[..., None] * .012
    for col, thr, k in (((.60, .57, .53), 1.0, .011), ((1., .97, .92), 1.5, .008), ((.45, .42, .40), 1.7, .006), ((1.05, 1.03, 1.), 2.0, .004), ((.72, .55, .42), 2.2, .006)):
        m = smooth(thr, thr + .22, field(n, k, k))[..., None] * .75
        a = a * (1 - m) + np.array(col) * m
    save('stone', a * .8 / a.mean(), 84)


def tile():
    """Кафель 12.5 см, плитка 0.5 м (4 × 4). RG — нормаль, B — яркость (шов темнее), среднее лица 0.8."""
    n = 1024
    x, y = grid(n)
    q = n // 4
    fx, fy = x % q, y % q
    w = field(n, .05, .05) * .5
    d = np.minimum(np.minimum(fx, q - fx), np.minimum(fy, q - fy)) + w
    m = smooth(3.5, 8, d)
    tone = rng.random((4, 4))[(y // q).astype(int), (x // q).astype(int)]
    v = norm(blur(m, 2.2) * .0022 + field(n, .09, .09) * .00016, .5)
    b = (.52 + 0 * m) * (1 - m) + (.775 + .05 * tone) * m
    save('tile', np.stack([v[..., 0], v[..., 1], b], -1), 88)


def carpet():
    """Ковровая плитка 0.5 м, плитка карты 1 м: ворс рядами, соседние куски повёрнуты. RG — нормаль, B — яркость."""
    n = 1024
    x, y = grid(n)
    rows = np.sin(2 * np.pi * x / n * 128) * .5 + field(n, .0022, .006) * .5
    h = np.where(((x // 512 + y // 512) % 2) > 0, rows, rows.T)
    mel = field(n, .003, .003)
    t = np.where(((x // 512 + y // 512) % 2) > 0, .03, -.03)
    e = np.minimum(np.minimum(x % 512, 512 - x % 512), np.minimum(y % 512, 512 - y % 512))
    b = .78 + h * .10 + mel * .06 + t - .18 * np.exp(-(e / 1.6) ** 2)
    v = norm(h * .0009, 1.)
    save('carpet', np.stack([v[..., 0], v[..., 1], b], -1), 74, 768)


ALL = [detail, relief, brush, fiber, wood, lino, stone, tile, carpet]
if __name__ == '__main__':
    for f in ALL:
        if len(sys.argv) < 2 or f.__name__ in sys.argv[1:]:
            f()

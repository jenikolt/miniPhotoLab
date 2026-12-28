"""Карты Нью-Йорка: python tools/textures/ny.py [имена функций]. Плитки бесшовные, всё рисуется numpy."""
import sys
import numpy as np
import util
from util import blur, field, grid, level, norm, pick, smooth, u01
from gen import board, lines


def save(n, a, q): util.save(n, a, q, city='ny')


def brickwork():
    """Крашеная кирпичная стена, 1.066 м: 5 ложков × 16 рядов, каждый восьмой ряд тычковый. RG — нормаль, B — яркость. Краска залила швы и местами облупилась."""
    n = 1024
    x, y = grid(n)
    wob = field(n, .03, .03) * .5 + field(n, .01, .01) * .25
    u, v = (x + wob * 1.3) / n, (y + field(n, .05, .02) * 1.1) / n
    row = np.floor(v * 16).astype(int) % 16
    head = row % 8 == 3
    per = np.where(head, 10, 5)
    s = u * per + np.where(row % 2 == 1, .5, 0) * 1.0
    col = np.floor(s).astype(int) % per
    fx, fy = (s % 1) / per, (v * 16 % 1) / 16
    e = np.minimum(np.minimum(fx, 1 / per - fx), np.minimum(fy, 1 / 16 - fy)) * 1.066
    rnd = np.random.default_rng(48).random((16, 10, 5))[row, col]
    edge = e + field(n, .008, .008) * .0007
    m = smooth(.0025, .0085, edge)
    chip = smooth(1.5, 1.9, field(n, .02, .012) + field(n, .006, .006) * .35 + (rnd[..., 3] > .9) * .9)
    tilt = (fx * per - .5) * (rnd[..., 1] - .5) * .0022 + (fy * 16 - .5) * (rnd[..., 2] - .5) * .0016
    h = m * .0042 + tilt * m + (rnd[..., 0] - .5) * .0016 * m + field(n, .006, .006) * .00012 + field(n, .02, .02) * .00022 - chip * .0009
    q = norm(blur(h, 1.1), 1.066)
    tone = .735 + (rnd[..., 0] - .5) * .055 + (rnd[..., 4] > .93) * -.05
    b = tone * m + .60 * (1 - m) + field(n, .05, .05) * .012 + field(n, .004, .004) * .012 - chip * .16
    save('brickwork', np.stack([q[..., 0], q[..., 1], b], -1), 86)


def planks():
    """Фабричный пол: доски 10 см вдоль V, карта 2 м. Лак стёрт в проходах, в щелях пыль, по две шляпки гвоздя у стыков. Цветная, средняя яркость 0.8."""
    n, k, T = 1024, 20, 2.0
    x, y = grid(n)
    a, v = x / n * k, y / n
    i = np.floor(a).astype(int) % k
    R = np.random.default_rng(1948)
    cut = R.random((k, 2))
    cut[:, 1] = (cut[:, 0] + .36 + R.random(k) * .28) % 1
    c0, c1 = cut[i, 0], cut[i, 1]
    d0, d1 = (v - c0) % 1, (v - c1) % 1
    part = (d0 < d1).astype(int)
    along = np.minimum(np.minimum(d0, 1 - d0), np.minimum(d1, 1 - d1)) * T
    across = (a % 1) * T / k
    rnd = R.random((k, 2, 6))[i, part]
    g, late = board(1024)
    s = pick(g, (v * T / .9 + rnd[..., 0]) * 1024, (across / .9 + rnd[..., 1]) * 1024)
    tone = .82 + .19 * rnd[..., 2] ** 1.2
    e = np.minimum(np.minimum(across, T / k - across), along)
    gap = 1 - .78 * np.exp(-(e / .0016) ** 2) - .16 * np.exp(-(e / .007) ** 2)
    nail = np.zeros((n, n))
    for q in (.022, .078):
        nail = np.maximum(nail, smooth(.0042, .0022, np.hypot(across - q, along - .025)))
    wear = smooth(-.2, 1.3, field(n, .16, .3) + field(n, .02, .08) * .4)
    scr = np.clip(lines(n, 220, .1, .8, 1.2), 0, 1)
    c = s ** 1.2 * tone * gap * (1 - .6 * nail) * (1 + wear * .14 - .05) + scr * .05
    warm = 1 + (rnd[..., 3:4] - .5) * np.array([.04, .0, -.05])
    grey = c[..., None] * warm * (1 - wear[..., None] * np.array([.02, .0, -.02]))
    save('planks', level(grey * .8 / grey.mean(), 3, .6), 82)


def tin():
    """Оцинковка: крупные кристаллы, карта 0.3 м. RG — нормаль, B — яркость."""
    n, m = 512, 90
    R = np.random.default_rng(12)
    p, t = R.random((m, 2)), R.random((m, 2))
    x, y = grid(n)
    x, y = x / n + field(n, .02, .02) * .004, y / n + field(n, .02, .02) * .004
    best, idx = np.full((n, n), 9.), np.zeros((n, n), int)
    for j in range(m):
        d = np.hypot((x - p[j, 0] + .5) % 1 - .5, (y - p[j, 1] + .5) % 1 - .5) * (.8 + .4 * t[j, 1])
        idx = np.where(d < best, j, idx)
        best = np.minimum(best, d)
    a = t[idx, 0] * np.pi
    leaf = np.sin((x * np.cos(a) + y * np.sin(a)) * 260) * .5
    b = .80 + (t[idx, 1] - .5) * .12 + leaf * .018 + field(n, .08, .08) * .016
    q = norm(blur(field(n, .05, .05), 2) * .0005 + field(n, .01, .01) * .00004, .3)
    save('tin', np.stack([q[..., 0], q[..., 1], b], -1), 84)


def lino():
    """Линолеум под мрамор квадратами 30 см в два тона, карта 1.22 м. Цветная, средняя яркость 0.8."""
    n = 1024
    x, y = grid(n)
    a, b = x / n * 4, y / n * 4
    i, j = np.floor(a).astype(int) % 4, np.floor(b).astype(int) % 4
    rnd = np.random.default_rng(3).random((4, 4, 4))[i, j]
    dark = (i + j) % 2
    w = field(n, .06, .02, 1.6) + field(n, .02, .05) * .5
    vein = np.exp(-(np.abs(np.where(rnd[..., 0] > .5, w, pick(w, y, x))) / .16) ** 2)
    t = np.where(dark == 1, .70, .92) + (rnd[..., 1] - .5) * .06
    t = t * (1 + .10 * vein * np.where(dark == 1, 1.6, -1) + field(n, .02, .02) * .02)
    e = np.minimum(np.minimum(a % 1, 1 - a % 1), np.minimum(b % 1, 1 - b % 1)) * .305
    t = t * (1 - .5 * np.exp(-(e / .0012) ** 2)) * (1 - .05 * smooth(.3, 1.6, field(n, .12, .12))) + np.clip(lines(n, 260, .1, .8, 1.5), 0, 1) * .05
    c = np.stack([t, t * np.where(dark == 1, .95, .985), t * np.where(dark == 1, .88, .95)], -1)
    save('lino', c * .8 / c.mean(), 82)


if __name__ == '__main__':
    for f in (brickwork, planks, tin, lino):
        if len(sys.argv) < 2 or f.__name__ in sys.argv[1:]:
            f()

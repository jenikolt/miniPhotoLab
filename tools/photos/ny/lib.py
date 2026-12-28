"""Пересчёт «серый скан -> плотность негатива» и модель бумаги. Те же числа, что в src/photo/paper.ts."""
import numpy as np

NEG, MID = 2.2, 0.85
PMIN, PSPAN, C0, K2 = 0.04, 1.86, 0.842, 5.4
GRADES = {1: 3.4, 3: 4.4, 5: 5.6, 7: 7.2, 10: 9.4}  # крутизна фильтров игры
LO, HI = 0.08, 2.2


def paper(x, k=K2):
    """lg экспозиции относительно верной -> плотность отпечатка."""
    return PMIN + PSPAN / (1 + np.exp(C0 - k * x))


def to_density(s):
    """Серый скана 0..1 -> плотность негатива, прямой отпечаток повторяет скан."""
    p = -np.log10(0.9 * np.clip(s, 0, 1) ** 2.2 + 0.008)
    p = np.clip(p, PMIN + 1e-4, PMIN + PSPAN - 1e-4)
    x = (C0 - np.log(PSPAN / (p - PMIN) - 1)) / K2
    return np.clip(MID - np.clip(x, -0.75, 0.9), LO, HI)


def print_(d, k=K2, stops=0.0):
    """Отпечаток в серых sRGB-подобных 0..1. stops: добавка к lg экспозиции, число или маска."""
    r = 10 ** -paper(MID + stops - d, k)
    return np.clip((np.clip(r - 0.008, 0, None) / 0.9) ** (1 / 2.2), 0, 1)


def box(a, r):
    if r < 1:
        return a
    for ax in (0, 1):
        n = a.shape[ax]
        c = np.cumsum(np.pad(a, [(r + 1, r) if i == ax else (0, 0) for i in (0, 1)], mode="edge"), axis=ax)
        a = (np.take(c, np.arange(2 * r + 1, n + 2 * r + 1), ax) - np.take(c, np.arange(n), ax)) / (2 * r + 1)
    return a


def blur(a, r):
    """Мягкое размытие: три прохода прямоугольника."""
    for _ in range(3):
        a = box(a, max(1, int(r)))
    return a


def guided(i, p, r, eps=1e-3):
    """Маска p прижимается к краям картинки i, чтобы вокруг фигур не было ореола."""
    mi, mp = box(i, r), box(p, r)
    a = (box(i * p, r) - mi * mp) / (box(i * i, r) - mi * mi + eps)
    b = mp - a * mi
    return np.clip(box(a, r) * i + box(b, r), 0, 1)


def smooth(a, lo, hi):
    t = np.clip((a - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def oval(shape, e, soft=0.55):
    """Мягкий овал [x, y, rx, ry] в долях кадра: 1 в середине, 0 на 1.35 радиуса."""
    h, w = shape
    y, x = np.mgrid[0:h, 0:w]
    q = np.hypot(((x + 0.5) / w - e[0]) / e[2], ((y + 0.5) / h - e[1]) / e[3])
    return 1 - smooth(q, soft, 1.35)

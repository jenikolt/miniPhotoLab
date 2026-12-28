"""Готовит архивные снимки для игры: tools/photos/original/*.jpg -> assets/photos/paris/*.webp

Кадрирование (без полей, паспарту и подписей), нейтральный серый вместо сепии,
мягкое выравнивание уровней без срезания светов и теней, WebP 1280 px.
Запуск из любой папки: python tools/photos/prepare.py [имя ...]
Нужны Pillow и numpy. Источники и лицензии: docs/ASSETS.md
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
SRC = HERE / "original"
OUT = HERE.parent.parent / "assets" / "photos" / "paris"
LONG, QUALITY = 1280, 82
SHORT = round(LONG * 13 / 18)  # пластинка 13x18 см
BLACK, WHITE = 8.0, 247.0  # запас под редкие самые тёмные и самые светлые точки

# имя: (размер оригинала, левый край, верхний край, длинная сторона кадра, вертикальный ли, сила уровней 0..1)
# Сила 1 растягивает тона на весь диапазон, меньшая оставляет снимок вялым: это сложность для игрока.
SHOTS = {
    "impasse-briare": ((2749, 3581), 140, 80, 3420, True, 1.0),
    "seine-pont-des-arts": ((3891, 2953), 60, 120, 3760, False, 1.0),
    "nuages-invalides": ((3901, 3201), 140, 380, 3560, False, 1.0),
    "statue-industrie": ((2808, 3841), 230, 230, 3323, True, 1.0),
    "arcs-boutants": ((4000, 3204), 160, 300, 3560, False, 0.5),
    "hotel-de-cluny": ((2789, 3722), 100, 50, 3600, True, 1.0),
    "port-saint-nicolas": ((2514, 2001), 60, 110, 2330, False, 1.0),
    "ecole-de-medecine": ((3346, 4000), 480, 200, 3760, True, 1.0),
}


def levels(g, strength):
    """Кусочно-линейная монотонная кривая: хвосты гистограммы сжимаются, а не срезаются."""
    lo, hi = np.percentile(g, (0.2, 99.8))
    lo_to = lo + (BLACK - lo) * strength
    hi_to = hi + (WHITE - hi) * strength
    g_min, g_max = min(float(g.min()), lo - 1), max(float(g.max()), hi + 1)
    end_lo = max(0.0, lo_to - (lo - g_min))
    end_hi = min(255.0, hi_to + (g_max - hi))
    return np.interp(g, (g_min, lo, hi, g_max), (end_lo, lo_to, hi_to, end_hi))


def prepare(name):
    size, x, y, long_side, vertical, strength = SHOTS[name]
    im = Image.open(SRC / f"{name}.jpg").convert("RGB")
    if im.size != size:
        raise SystemExit(f"{name}: размер {im.size}, ожидался {size}; кадр нужно подобрать заново")
    short_side = round(long_side * 13 / 18)
    w, h = (short_side, long_side) if vertical else (long_side, short_side)
    if x + w > im.width or y + h > im.height:
        raise SystemExit(f"{name}: кадр выходит за край")
    im = im.crop((x, y, x + w, y + h))
    im = im.resize((SHORT, LONG) if vertical else (LONG, SHORT), Image.LANCZOS)
    g = np.asarray(im, dtype=np.float64) @ (0.2126, 0.7152, 0.0722)
    out = np.rint(levels(g, strength)).astype(np.uint8)
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / f"{name}.webp"
    Image.fromarray(out).convert("RGB").save(path, "WEBP", quality=QUALITY, method=6)
    p = np.percentile(out, (1, 50, 99)).astype(int)
    print(f"{path.name:27} {out.shape[1]}x{out.shape[0]} {path.stat().st_size / 1024:5.0f} КБ  "
          f"тона 1/50/99%: {p[0]}/{p[1]}/{p[2]}, σ {out.std():.0f}, "
          f"0: {(out == 0).mean():.3%}, 255: {(out == 255).mean():.3%}")


if __name__ == "__main__":
    for shot in sys.argv[1:] or SHOTS:
        prepare(shot)

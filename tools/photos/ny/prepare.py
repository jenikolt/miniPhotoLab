"""Готовит кадры плёнок Нью-Йорка: tools/photos/ny/original/*.jpg -> assets/photos/ny/*.webp

Кадр режется ровно 3:2 (стоячий 2:3), тона слегка выравниваются, затем серое переводится в плотность
негатива (lib.py). У трудных кадров плотность местами изменена плавной маской: лицо в тени тоньше,
небо плотнее. Ничего не дорисовано. Описание кадров: spec.py. Источники: docs/ASSETS-NY.md
Запуск: python tools/photos/ny/prepare.py [id ...]; без имён собираются все кадры, атласы и frames.json.
"""
import io
import json
import sys
import time
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from lib import HI, LO, NEG, blur, guided, oval, smooth, to_density  # noqa: E402
from spec import FRAMES, ROLLS  # noqa: E402

ROOT = HERE.parent.parent.parent
OUT = ROOT / "assets" / "photos" / "ny"
LONG, SHORT = 1536, 1024
KB = (92, 168)


def scan(f):
    """Оригинал -> кадр 0..1 нужного размера с мягкими уровнями."""
    im = Image.open(HERE / "original" / f"{f['id']}.jpg").convert("L")
    if f.get("turn"):
        im = im.rotate(f["turn"], Image.BICUBIC)
    x, y, w = f["cut"]
    w, x, y = w * im.width, x * im.width, y * im.height
    h = w * 1.5 if f.get("tall") else w / 1.5
    if x < -1 or y < -1 or x + w > im.width + 1 or y + h > im.height + 1:
        raise SystemExit(f"{f['id']}: кадр выходит за край: {x:.0f},{y:.0f} {w:.0f}x{h:.0f} из {im.size}")
    size = (SHORT, LONG) if f.get("tall") else (LONG, SHORT)
    im = im.resize(size, Image.LANCZOS, box=(max(0, x), max(0, y), min(im.width, x + w), min(im.height, y + h)))
    s = np.asarray(im, np.float64) / 255
    lo, hi = np.percentile(s, (0.3, 99.7))
    k = f.get("levels", 0.7)
    a, b = lo + (0.035 - lo) * k, hi + (0.95 - hi) * k
    s = np.interp(s, (0, lo, hi, 1), (0, a, b, 1)) if lo > 0 else s
    s = np.clip(s, 0, 1) ** f.get("gamma", 1)
    n = f.get("calm", 0.5)  # доля сглаживания зерна в ровных местах
    return s + (guided(s, s, 2, 4e-4) - s) * n


def poly(shape, pts):
    h, w = shape
    m = Image.new("L", (w, h))
    ImageDraw.Draw(m).polygon([(px * w, py * h) for px, py in pts], fill=255)
    return np.asarray(m, np.float64) / 255


def negative(f, s):
    d = to_density(s)
    for e, amount in f.get("thin", []):  # тень на лице: негатив тоньше
        t = d - amount * oval(s.shape, e, 0.45)
        soft = 0.05  # у самого низа не обрезать, а сжимать
        d = np.where(t < 0.2, np.minimum(d, LO + soft * np.log1p(np.exp((t - LO) / soft))), t)
    if "sky" in f:  # небо плотнее; тёмные мачты и крыши остаются как были
        k = f["sky"]
        a, b = k["gate"]
        m = smooth(blur(s, 1), a, b)
        if "edge" in k:  # контур крыш, к которому маска прижимается
            m = np.minimum(m, blur(poly(s.shape, k["edge"]), 2))
        m = guided(s, m, 6, 1e-3)
        if "fade" in k:  # прибавка плавно сходит на нет к горизонту
            y = (np.arange(s.shape[0]) + 0.5) / s.shape[0]
            m = m * (1 - smooth(y, *k["fade"]))[:, None]
        d = d + k["add"] * m
    return np.clip(d, LO, HI)


def encode(v):
    im = Image.fromarray(np.rint(v * 255).astype(np.uint8)).convert("RGB")
    lo, hi, best = 60, 92, None
    while lo <= hi:  # наибольшее качество, при котором файл укладывается в размер
        q = (lo + hi) // 2
        b = io.BytesIO()
        im.save(b, "WEBP", quality=q, method=6)
        if len(b.getvalue()) <= KB[1] * 1024 or best is None:
            best = (q, b.getvalue())
        if len(b.getvalue()) <= KB[1] * 1024:
            lo = q + 1
        else:
            hi = q - 1
    return best


def save(path, data):
    """Файл может на миг держать открытым сервер разработки."""
    if path.exists() and path.read_bytes() == data:
        return None
    for i in range(20):
        try:
            return path.write_bytes(data)
        except OSError:
            if i == 19:
                raise
            time.sleep(0.3)


def frame(f):
    v = negative(f, scan(f)) / NEG
    q, data = encode(v)
    OUT.mkdir(parents=True, exist_ok=True)
    save(OUT / f"{f['id']}.webp", data)
    print(f"{f['id']} q{q} {len(data) / 1024:.0f} КБ  D 1/50/99%: {np.round(np.percentile(v * NEG, (1, 50, 99)), 2)}")


def atlas(roll):
    sheet = Image.new("L", (4 * 576, 3 * 384), round(LO / NEG * 255))
    for f in (g for g in FRAMES if g["roll"] == roll):
        i = int(f["id"][-2:]) - 1
        p = OUT / f"{f['id']}.webp"
        if not p.exists():
            continue
        im = Image.open(p).convert("L")
        if f.get("tall"):
            im = im.transpose(Image.ROTATE_90)
        sheet.paste(im.resize((576, 384), Image.LANCZOS), (i % 4 * 576, i // 4 * 384))
    p = OUT / f"contact-{roll}.webp"
    b = io.BytesIO()
    sheet.convert("RGB").save(b, "WEBP", quality=80, method=6)
    save(p, b.getvalue())
    print(p.name, f"{p.stat().st_size / 1024:.0f} КБ")


def tone(f):
    """Среднее отражение главного места на верном отпечатке: как на скане, до правки плотности."""
    s = scan(f)
    m = oval(s.shape, f["main"], 0.9) > 0.5
    return round(float((0.9 * s[m] ** 2.2 + 0.008).mean()), 2)


def catalog():
    rolls = []
    for r in ROLLS:
        out = []
        for f in (g for g in FRAMES if g["roll"] == r):
            if not (OUT / f"{f['id']}.webp").exists():
                continue
            w, h = (SHORT, LONG) if f.get("tall") else (LONG, SHORT)
            out.append({"id": f["id"], "n": int(f["id"][-2:]), "w": w, "h": h, **{k: f[k] for k in ("title", "who", "by", "year")},
                        "best": f.get("best", False), "main": f["main"], "dodge": f.get("dodge", []),
                        "burn": f.get("burn", []), "crop": crop54(f["crop"], w, h),
                        "tone": f.get("tone") or tone(f), "weak": f.get("weak", "")})
        rolls.append({"id": r, "frames": out})
    lines = ['{ "rolls": [']
    for i, r in enumerate(rolls):
        body = ",\n".join("    " + json.dumps(f, ensure_ascii=False) for f in r["frames"])
        lines.append(f'  {{ "id": "{r["id"]}", "frames": [\n{body}\n  ] }}' + ("," if i < len(rolls) - 1 else ""))
    save(ROOT / "src/ny/photo/frames.json", ("\n".join(lines) + "\n] }\n").encode())


def crop54(c, w, h):
    """[x, y, ширина, стоя?] -> точный кадр 5:4 или 4:5 в долях."""
    x, y, cw, up = c
    ch = cw * w / h * (1.25 if up else 0.8)
    if x + cw > 1.001 or y + ch > 1.001:
        raise SystemExit(f"кадрировка выходит за край: {c} -> высота {ch:.3f}")
    return [round(v, 3) for v in (x, y, cw, ch)]


if __name__ == "__main__":
    names = sys.argv[1:]
    for f in FRAMES:
        if (not names or f["id"] in names) and (HERE / "original" / f"{f['id']}.jpg").exists():
            frame(f)
    for r in ROLLS:
        atlas(r)
    catalog()

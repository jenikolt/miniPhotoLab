"""Картины: python tools/textures/pictures.py. Исходники (модель рисования, см. docs/ART.md) лежат в tools/textures/original, надписи набираются здесь шрифтами игры."""
import glob
import os
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'assets', 'textures')


def src(n): return Image.open(os.path.join(HERE, 'original', n + '.webp')).convert('RGB')


def save(im, n, q):
    p = os.path.join(OUT, n + '.webp')
    im.save(p, quality=q, method=6)
    print(f'{n:12} {im.size[0]}×{im.size[1]} {os.path.getsize(p) // 1024} КБ')


def font(name, size):
    """Шрифты игры лежат в node_modules как woff: PIL читает их через FreeType."""
    f = [p for p in glob.glob(os.path.join(HERE, '..', '..', 'node_modules', '@fontsource', name, 'files', '*latin-*normal.woff')) if '-ext-' not in os.path.basename(p)]
    f = sorted(f, key=lambda p: ('700' in p, p))
    return ImageFont.truetype(f[-1], size)


def backdrop():
    """Холст за моделью: чуть темнее лица и с плотными краями, чтобы голова отделялась."""
    a = np.asarray(src('backdrop').resize((1024, 1024), Image.LANCZOS)) / 255.
    m = a.mean()
    a = np.clip(m * .80 + (a - m) * 1.45, 0, 1)
    save(Image.fromarray((a * 255).astype('uint8')), 'backdrop', 82)


def paris():
    """Панорама 2:1, горизонт на половине высоты; нижний край уходит в дымку."""
    im = src('paris')
    w, h = im.size
    k = w // 2
    y = max(0, h // 2 - k // 2)
    a = np.asarray(im.crop((0, y, w, min(h, y + k))).resize((2048, 1024), Image.LANCZOS)) / 255.
    save(Image.fromarray((a * 255).astype('uint8')), 'paris', 80)


def portraits():
    """Шесть карточек атласом 3 × 2: клетка 0 слева вверху."""
    save(src('portraits').resize((1023, 682), Image.LANCZOS), 'portraits', 80)


def painting(): save(src('painting').resize((576, 384), Image.LANCZOS), 'painting', 80)


def poster():
    im = src('poster').resize((683, 1024), Image.LANCZOS)
    d = ImageDraw.Draw(im)
    for txt, name, size, y, col in (('CLÉMENCE', 'old-standard-tt', 112, 78, '#8e1d1c'), ('AU PETIT SERIN', 'old-standard-tt', 58, 168, '#23403f'), ('tous les soirs', 'marck-script', 76, 925, '#efe0b4'), ('entrée 1 franc', 'marck-script', 46, 988, '#d9b45c')):
        d.text((683 / 2, y), txt, font=font(name, size), fill=col, anchor='mm')
    save(im, 'poster', 82)


for f in (backdrop, paris, portraits, painting, poster):
    if len(sys.argv) < 2 or f.__name__ in sys.argv[1:]:
        f()

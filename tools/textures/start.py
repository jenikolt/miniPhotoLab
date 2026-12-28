"""Картинки стартового стола: python tools/textures/start.py. Исходники (модель рисования, см. docs/ART.md) лежат в tools/textures/original."""
import os
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'assets', 'start')
# имя → (ширина, высота, обрезка краёв исходника, доля)
SPEC = {'table': (1500, 1000, 0, 70), 'paris': (860, 573, 0, 78), 'ny': (860, 573, 0, 78)}
for n, (w, h, cut, q) in SPEC.items():
    im = Image.open(os.path.join(HERE, 'original', f'start-{n}.webp')).convert('RGB')
    a, b = im.size
    im = im.crop((int(a * cut), int(b * cut), int(a * (1 - cut)), int(b * (1 - cut)))).resize((w, h), Image.LANCZOS)
    p = os.path.join(OUT, n + '.webp')
    im.save(p, quality=q, method=6)
    print(n, im.size, os.path.getsize(p) // 1024, 'КБ')

"""Париж не изменился? python tools/diff.py <имя съёмки>. Сравнивает qa/shots/<имя>-{home,light,lab,sun,easel}.png с эталоном qa/tmp/paris-base."""
import sys
from PIL import Image, ImageChops
bad = 0
for p in ('home', 'light', 'lab', 'sun', 'easel'):
    a = Image.open(f'qa/tmp/paris-base/base-{p}.png').convert('RGB')
    b = Image.open(f'qa/shots/{sys.argv[1]}-{p}.png').convert('RGB')
    h = ImageChops.difference(a, b).convert('L').histogram()
    n = sum(h)
    part = sum(h[9:]) / n
    bad += part > 0.002
    print(p, 'средняя разница', round(sum(i * v for i, v in enumerate(h)) / n, 3), 'заметно другие точки', f'{part:.2%}')
sys.exit(1 if bad else 0)

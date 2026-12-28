"""Скачивает оригиналы плёнок Нью-Йорка с Wikimedia Commons в original/ (до 2400 точек, JPEG).

python -I tools/photos/ny/fetch.py [club-05 …]    без имён: все, которых ещё нет.
Список и адреса: sources.json. Между запросами пауза; при ответе 429 скрипт останавливается.
"""
import io
import json
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
OUT = HERE / "original"
PAUSE = 6

if __name__ == "__main__":
    src = json.loads((HERE / "sources.json").read_text(encoding="utf8"))
    OUT.mkdir(exist_ok=True)
    for i in sys.argv[1:] or [k for k in src if not (OUT / f"{k}.jpg").exists()]:
        ask = urllib.request.Request(src[i]["image"], headers={"User-Agent": "photo-fetch/1.0 (python-urllib)"})
        try:
            data = urllib.request.urlopen(ask, timeout=120).read()
        except urllib.error.HTTPError as e:
            sys.exit(f"{i}: ответ {e.code}, повторить через {e.headers.get('Retry-After', '?')} с")
        im = Image.open(io.BytesIO(data)).convert("L")
        im.thumbnail((2400, 2400), Image.LANCZOS)
        im.save(OUT / f"{i}.jpg", quality=88)
        print(i, im.size, flush=True)
        time.sleep(PAUSE)

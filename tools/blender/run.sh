#!/bin/sh
# Фоновая сборка: sh tools/blender/run.sh studio [--only=…] [--sheet=имя]. Путь к Blender — переменная BLENDER.
# Одновременно работают не больше двух Blender: остальные ждут очереди.
D="$(cd "$(dirname "$0")/../.." && pwd)/qa/tmp"; mkdir -p "$D"
L=""; while [ -z "$L" ]; do
  for n in 1 2; do
    find "$D/blender$n.lock" -maxdepth 0 -mmin +10 -exec rmdir {} \; 2>/dev/null
    if mkdir "$D/blender$n.lock" 2>/dev/null; then L="$D/blender$n.lock"; break; fi
  done
  [ -z "$L" ] && sleep 1
done
trap 'rmdir "$L" 2>/dev/null' EXIT INT TERM
"${BLENDER:-/g/Blender Foundation/Blender 5.0/blender.exe}" --background --factory-startup --threads 4 \
  --python "$(dirname "$0")/build.py" -- "$@" 2>&1 | grep -vE "^$|^Blender (5|quit)|^Fra:|Saved: |^Time"

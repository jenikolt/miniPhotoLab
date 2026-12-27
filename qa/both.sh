#!/bin/sh
# Новичок сразу на компьютере и телефоне. Подробный ход: qa/tmp/n-*.txt
mkdir -p qa/tmp
node qa/novice.mjs --shots --log "$@" > qa/tmp/n-1280.txt 2>&1 &
node qa/novice.mjs --size=390x844 --touch --shots --log "$@" > qa/tmp/n-390.txt 2>&1 &
wait
for f in 1280 390; do echo "== $f"; grep -v "^[0-9]" qa/tmp/n-$f.txt | tail -30; grep "^[0-9]" qa/tmp/n-$f.txt | tail -4; done

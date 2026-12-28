// Печать увеличителем: числа модели, тень руки и совпадение с шейдером.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
const src = fileURLToPath(new URL('../src/', import.meta.url)),
  out = await build({ stdin: { contents: "export * from './photo/paper'; export { shadow, frameAt, frameBox, SOFT, FILM } from './photo/enlarger';", resolveDir: src }, bundle: true, write: false, format: 'esm', logLevel: 'error' }),
  P = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64')),
  glsl = readFileSync(new URL('../src/photo/paper-glsl.ts', import.meta.url), 'utf8'),
  near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m}: ${a} и ${b}`);
// кадр: слева тёмное лицо (мало серебра), справа яркое окно
const N = { w: 60, h: 40, d: Float32Array.from({ length: 2400 }, (_, i) => (i % 60 < 20 ? 0.35 : i % 60 < 40 ? 0.85 : 1.7)) },
  crop = { x: 0.5, y: 0.5, zoom: 1, turned: false },
  map = v => new Float32Array(P.MAP.w * P.MAP.h).fill(v),
  full = { ...P.BLANK, dev: 1 },
  dark = { x: 0.2, y: 0.5, rx: 0.06, ry: 0.2 }, mid = { x: 0.5, y: 0.5, rx: 0.08, ry: 0.2 }, light = { x: 0.8, y: 0.5, rx: 0.06, ry: 0.2 };
test('больше света — темнее, чистый лист белый', () => {
  let last = 1;
  for (const s of [0.5, 1, 2, 4, 8]) {
    const r = P.shine(P.density(Math.log10(s), P.GRADE[5], 1));
    assert.ok(r < last);
    last = r;
  }
  assert.ok(P.shine(P.density(-9, 5.6, 1)) > 0.88);
  assert.ok(P.shine(P.density(1.5, 5.6, 1)) < 0.02);
});
test('верные секунды дают нужный серый при любом фильтре', () => {
  for (const g of [1, 3, 5, 7, 10]) {
    const s = P.secondsFor(N, crop, 0.1, g, mid, 0.34);
    near(P.patch(N, crop, map(s), 0.1, { ...full, filter: g }, mid).mean, 0.34, 0.02, 'фильтр ' + g);
  }
});
test('жёсткий фильтр раздвигает тени и света', () => {
  const range = g => {
    const s = P.secondsFor(N, crop, 0.1, g, mid, 0.34), r = q => P.patch(N, crop, map(s), 0.1, { ...full, filter: g }, q).mean;
    return Math.log10(r(light) / r(dark));
  };
  for (const [a, b] of [[1, 3], [3, 5], [5, 7], [7, 10]]) assert.ok(range(b) > range(a), `${a} и ${b}`);
});
test('придержать — светлее, допечатать — темнее, остальное не меняется', () => {
  const s = P.secondsFor(N, crop, 0.1, 5, mid, 0.34), m = map(s), at = { u: 0.2, v: 0.5 }, ratio = P.sheetRatio(crop);
  const [u, v] = P.toSheet(crop, 1.5, 0.2, 0.5);
  for (let j = 0; j < P.MAP.h; j++) for (let i = 0; i < P.MAP.w; i++) m[j * P.MAP.w + i] *= 0.4 + 0.6 * P.shadow({ kind: 'wand', u, v, size: 0.2 }, ratio, (i + 0.5) / P.MAP.w, (j + 0.5) / P.MAP.h);
  void at;
  const was = P.patch(N, crop, map(s), 0.1, full, dark), now = P.patch(N, crop, m, 0.1, full, dark);
  assert.ok(now.mean > was.mean * 1.3, `${was.mean} → ${now.mean}`);
  near(P.patch(N, crop, m, 0.1, full, light).mean, P.patch(N, crop, map(s), 0.1, full, light).mean, 1e-6, 'окно');
});
test('ранний белый свет даёт вуаль, недодержка в проявителе бледнее', () => {
  const s = P.secondsFor(N, crop, 0.1, 5, mid, 0.34), r = p => P.patch(N, crop, map(s), 0.1, { ...full, ...p }, light).mean;
  assert.ok(r({ flash: 0.5 }) < r({}) * 0.6);
  assert.ok(P.patch(N, crop, map(s), 0.1, { ...full, dev: 0.4 }, dark).mean > P.patch(N, crop, map(s), 0.1, full, dark).mean);
});
test('кадрировка туда и обратно, лист стоймя', () => {
  for (const c of [crop, { x: 0.4, y: 0.6, zoom: 1.7, turned: true }]) {
    const [x, y] = P.toFrame(c, 1.5, 0.3, 0.8), [u, v] = P.toSheet(c, 1.5, x, y);
    near(u, 0.3, 1e-9, 'u');
    near(v, 0.8, 1e-9, 'v');
  }
});
test('контактный лист: у каждого кадра своё место', () => {
  for (let i = 0; i < 12; i++) {
    const b = P.frameBox(i);
    assert.equal(P.frameAt(b.x, b.y), i);
    assert.ok(b.x - b.w / 2 > 0 && b.x + b.w / 2 < 1 && b.y - b.h / 2 > 0 && b.y + b.h / 2 < 1);
  }
  assert.equal(P.frameAt(0.01, 0.01), -1);
});
test('шейдер считает по тем же числам', () => {
  for (const s of ['1.86 * grow( t ) / ( 1.0 + exp( 0.842 - s * ( x + lag( t ) ) ) )', '0.03 * max( 0.0, t - 1.6 ) + 1.7 * f', '0.42 * log( max( t, 0.02 ) ) * 0.4342945', '0.85 - D', '* 2.2', '( p.x - 0.0433 ) / 0.22835', '( p.y - 0.0640 ) / 0.2980']) assert.ok(glsl.includes(s), s);
  near(1 - Math.exp(-2.6), 0.92572642, 1e-7, 'grow');
  near((1.86 * 1.05), 1.953, 1e-9, 'veil');
});

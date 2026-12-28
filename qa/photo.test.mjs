// Модель снимка: порядок причин и следствий, совпадение формул шейдера с model.ts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { density, printed, through, shine, measure, enc, dec, FRESH, HARD, PLATE_RGB, sunFor } from '../src/paris/photo/model.ts';
const good = { ...FRESH, dev: 1, fix: 1, sun: 1, tone: 0.8, pfix: 1 },
  r = (L, p = {}) => shine(through(L, { ...good, ...p }));
test('скрытое изображение переживает 8 бит', () => {
  for (let L = -2.3; L < 1.5; L += 0.1) assert.ok(Math.abs(dec(Math.round(enc(L) * 255) / 255) - L) < 0.01);
});
test('негатив: больше света и дольше проявка — плотнее', () => {
  for (let t = 0.2; t < 2.5; t += 0.2) for (let L = -2; L < 1.4; L += 0.2) {
    assert.ok(density(L + 0.2, t) >= density(L, t));
    assert.ok(density(L, t + 0.2) > density(L, t));
  }
  assert.equal(density(0, 0), 0);
});
test('света появляются раньше теней', () => {
  const share = L => density(L, 0.35) / density(L, 1.2);
  assert.ok(share(0.6) > share(-0.5));
});
test('нормальный снимок: тени тёмные, лицо светлое, света не белая бумага', () => {
  assert.ok(r(-1.2) < 0.06, 'тени ' + r(-1.2));
  assert.ok(r(0) > 0.34 && r(0) < 0.52, 'лицо ' + r(0));
  assert.ok(r(0.7) > 0.7 && r(0.7) < 0.93, 'света ' + r(0.7));
});
test('недодержку вытягивает проявка, вялый негатив — печать в тени', () => {
  // сравниваем при одинаково светлом лице: в тени печатают дольше или короче, пока лицо не станет верным
  const range = p => {
    const sun = sunFor(0, { ...good, ...p }, 0.42);
    return r(0.5, { ...p, sun }) - r(-1.1, { ...p, sun });
  };
  assert.ok(range({ dev: 0.5, hard: HARD.shade }) > range({ dev: 0.5, hard: 1 }) + 0.04);
  assert.ok(r(-0.6, { dev: 1.8 }) > r(-0.6));
});
test('в растворах отпечаток светлеет', () => assert.ok(r(0, { pfix: 0 }) < r(0) - 0.06));
test('бумага темнеет всё медленнее', () => {
  const p = s => printed(0.2, { sun: s, hard: 1 });
  assert.ok(p(1) - p(0.5) > p(2.5) - p(2));
});
test('красное для пластины почти чёрное, голубое светлое', () => {
  const see = c => c.reduce((s, v, i) => s + v * PLATE_RGB[i], 0);
  assert.ok(see([0.45, 0.01, 0.01]) < 0.03 && see([0.1, 0.2, 0.5]) > 0.35);
});
test('числа снимка в пределах', () => {
  const px = Array.from({ length: 400 }, (_, i) => enc(-1.6 + (i / 400) * 2.4)),
    s = measure(px, [220, 230, 240], good);
  assert.ok(s.range > 0.5 && s.black < 0.35 && s.pFace > s.pLo && s.pHi > s.pFace);
});
test('шейдер считает по тем же числам', () => {
  const g = readFileSync(new URL('../src/paris/photo/glsl.ts', import.meta.url), 'utf8'),
    m = readFileSync(new URL('../src/paris/photo/model.ts', import.meta.url), 'utf8');
  for (const [a, b] of [['1.9 * ( 1.0 - exp( -1.1 * t )', '1.9 * (1 - Math.exp(-1.1 * t)'], ['3.2 * ( 1.0 - exp( -1.6 * t )', '3.2 * (1 - Math.exp(-1.6 * t)'], ['toe = -0.9 + 0.35', 'toe = -0.9 + 0.35'], ['1.05 * log( 1.0 + 7.8 * uSun', '1.05 * Math.log(1 + 7.8 * p.sun'], ['1.0 + ( D - 1.0 ) * uHard', 'PIVOT = 1;'], ['1.0 - 0.2 * uPfix ) - 0.09 * uPfix', '1 - 0.2 * p.pfix) - 0.09 * p.pfix']]) assert.ok(g.includes(a) && m.includes(b), a);
});

// Правила Нью-Йорка без браузера: настоящие кадры, та же модель бумаги. Новичок слушает coach(), сотни случайных листов, выставки из любых решений.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { build } from 'esbuild';
const root = new URL('../', import.meta.url), src = fileURLToPath(new URL('src/', root));
const mods = { R: 'ny/game/rules/index', Co: 'ny/game/rules/coach', Fa: 'ny/game/rules/facts', C: 'ny/game/content/index', O: 'ny/game/content/opinions', Sh: 'ny/game/content/show', S: 'ny/game/schema', P: 'photo/paper' };
const out = await build({ stdin: { contents: Object.entries(mods).map(([k, p]) => `export * as ${k} from './${p}';`).join('\n') + "\nexport { shadow } from './photo/enlarger';", resolveDir: src }, bundle: true, write: false, format: 'esm', logLevel: 'error' });
const G = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64'));
const { rules } = G.R, { content } = G.C, { facts } = G.Fa, P = G.P, V = +(process.env.V ?? 0);
const FLAWS = ['dark', 'pale', 'flat', 'harsh', 'hidden', 'blank', 'halo', 'soft', 'streaks', 'weak', 'fogged', 'cropped', 'edge'];
const rnd = seed => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const spot = a => ({ x: a[0], y: a[1], rx: a[2], ry: a[3] });
const spots = f => ({ main: spot(f.main), dodge: f.dodge.map(spot), burn: f.burn.map(spot) });
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* ---------- кадры: настоящие и нарисованные плотности ---------- */
const FRAMES = [];
for (const r of JSON.parse(readFileSync(new URL('src/ny/photo/frames.json', root), 'utf8')).rolls)
  for (const f of r.frames) {
    const k = 180 / Math.max(f.w, f.h), w = Math.round(f.w * k), h = Math.round(f.h * k),
      px = await sharp(fileURLToPath(new URL(`assets/photos/ny/${f.id}.webp`, root))).resize(w, h, { fit: 'fill' }).greyscale().raw().toBuffer().catch(() => null);
    if (px) FRAMES.push({ order: r.id === 'city' ? 'free' : r.id, f, neg: { w, h, d: Float32Array.from(px, v => (v / 255) * P.NEG) } });
  }
/** Нарисованный кадр: лицо в тени и белое небо отдельно. */
const drawn = (id, title, spec) => {
  const w = 180, h = 120, d = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) d[j * w + i] = spec(i / w, j / h) + 0.12 * Math.sin(i * 0.9) * Math.cos(j * 0.7);
  return { w, h, d };
};
const disc = (x, y, s) => Math.hypot((x - s[0]) / s[2], (y - s[1]) / s[3]) < 1.2;
{
  const main = [0.4, 0.5, 0.1, 0.14], corner = [0.8, 0.6, 0.1, 0.16], sky = [0.5, 0.1, 0.5, 0.16], base = { w: 1536, h: 1024, by: '', year: 1940, best: true, crop: [0, 0, 1, 1] };
  FRAMES.push({ order: 'free', f: { ...base, id: 'art-corner', n: 1, title: 'Двое у окна, один в углу', main, dodge: [corner], burn: [] }, neg: drawn('a', '', (x, y) => (disc(x, y, main) ? 0.9 : disc(x, y, corner) ? 0.56 : 0.1 + x * 1.5)) });
  FRAMES.push({ order: 'street', f: { ...base, id: 'art-sky', n: 2, title: 'Перекрёсток', main, dodge: [], burn: [sky] }, neg: drawn('b', '', (x, y) => (y < 0.3 ? 1.55 : disc(x, y, main) ? 0.9 : 0.2 + x * 1.1)) });
}
const CLUB = FRAMES.filter(x => x.order === 'club'), STREET = FRAMES.filter(x => x.order === 'street');

/* ---------- лист: те же шаги, что у игры ---------- */
const crop0 = f => { const c = { x: 0.5, y: 0.5, zoom: 1, turned: f.h > f.w }; return c; };
const fit = (c, r) => { const [w, h] = P.span(c, r), g = (v, s) => (s >= 1 ? 0.5 : clamp(v, s / 2, 1 - s / 2)); return { ...c, x: g(c.x, w), y: g(c.y, h) }; };
let serial = 0;
class Sheet {
  constructor(x, seed, o = {}) {
    this.x = x; this.f = x.f; this.at = spots(x.f); this.r = x.neg.w / x.neg.h;
    this.crop = fit({ ...crop0(x.f), ...o.crop }, this.r);
    this.paper = { ...P.BLANK, soft: o.soft ?? 0, filter: 5 };
    this.need = 10 * (0.85 + 0.4 * ((seed % 11) / 10));
    this.light = P.secondsFor(x.neg, this.crop, 1, 5, this.at.main, x.f.tone ?? 0.34) / this.need;
    this.sec = this.need; this.map = new Float32Array(6400); this.strokes = [];
  }
  stats(map = this.map, paper = this.paper) { return P.measure(this.x.neg, this.crop, map, this.light, paper, this.at); }
  trial(filter) { return this.stats(new Float32Array(6400).fill(this.sec), { ...P.BLANK, soft: this.paper.soft, filter, dev: 1 }); }
  expose(sec, s) { const r = P.sheetRatio(this.crop); for (let j = 0; j < 80; j++) for (let i = 0; i < 80; i++) this.map[j * 80 + i] += sec * (s ? G.shadow(s, r, (i + 0.5) / 80, (j + 0.5) / 80) : 1); }
  share(m) { if (!m) return null; const [u, v] = P.toSheet(this.crop, this.r, m.x, m.y); return u < 0 || v < 0 || u >= 1 || v >= 1 ? null : this.map[Math.floor(v * 80) * 80 + Math.floor(u * 80)] / this.sec; }
  /** Мазок инструментом: size в долях высоты листа. */
  stroke(kind, tool, m, sec, size) {
    const [u, v] = P.toSheet(this.crop, this.r, m.x, m.y);
    this.expose(sec, { kind: tool, u, v, size }); this.strokes.push({ kind, tool, u, v, size, sec });
  }
  /** Небо закрывают краем картона, остальное — дыркой. */
  burn(b, sec) { b.y - b.ry < 0.06 ? this.stroke('burn', 'edge', { x: b.x, y: b.y + b.ry }, sec, 0.1) : this.stroke('burn', 'hole', b, sec, this.size(b)); }
  size(m) { return clamp(m.ry / P.span(this.crop, this.r)[1], 0.05, 0.3); }
  work(version = 1) {
    const { filter, dev, uneven, flash, soft } = this.paper;
    return { id: `w${serial++}`, order: this.x.order, frame: this.f.id, crop: this.crop, sec: this.sec, need: this.need, filter, strokes: this.strokes, uneven, flash, soft, dev, plain: this.trial(filter), stats: this.stats(this.map, { ...this.paper, dev }), version, wall: 0 };
  }
}
const judge = (s, version) => { const w = s.work(version); return { s, w, v: rules.judge(content.ORDERS[s.x.order], w, s.f) }; };
/** Лист по решениям. */
function make(x, o = {}) {
  const s = new Sheet(x, o.seed ?? 3, o);
  s.sec = s.need * (o.k ?? 1);
  s.paper.filter = o.filter ?? 5;
  const base = s.sec, dodge = Math.min(0.95, o.dodge ?? 0);
  if (dodge && s.at.dodge[0]) { s.stroke('dodge', 'wand', s.at.dodge[0], base * dodge, s.size(s.at.dodge[0]) * (o.fat ?? 1.2)); s.expose(base * (1 - dodge)); } else s.expose(base);
  if (o.burn && s.at.burn[0]) for (const b of s.at.burn) s.burn(b, base * o.burn / s.at.burn.length);
  // рука мимо: точка листа, доля выдержки
  if (o.off) { const { u, v, k: q, size = 0.13, kind = 'dodge' } = o.off; s.expose(kind === 'dodge' ? -base * q : base * q, { kind: 'hole', u, v, size }); s.strokes.push({ kind, tool: kind === 'dodge' ? 'wand' : 'hole', u, v, size, sec: base * q }); for (let i = 0; i < 6400; i++) s.map[i] = Math.max(0, s.map[i]); }
  Object.assign(s.paper, { dev: o.dev ?? 1.02, uneven: o.uneven ?? 0.05, flash: o.flash ?? 0 });
  return judge(s, o.version ?? 1);
}

/* ---------- новичок: делает то, что сказала строка ---------- */
const said = new Map();
const say = s => { const t = rules.coach(s); const k = s.step + ('phase' in s ? ':' + s.phase : ''); (said.get(k) ?? said.set(k, new Set()).get(k)).add(t); assert.ok(t.length > 5 && t.length <= 80, `${t.length}: ${t}`); return t; };
function novice(x, seed, version = 1, from = 'frame') {
  const r = rnd(seed * 7919 + 13), s = new Sheet(x, seed), late = 0.15 + r() * 0.5;
  // кадр: случайно подходит ближе, потом слушает
  if (r() < 0.6) s.crop = fit({ ...s.crop, zoom: 0.9 + r() * 0.8, x: r(), y: r() }, s.r);
  for (let i = 0; i < 80; i++) {
    const m = s.at.main, a = P.toSheet(s.crop, s.r, m.x - m.rx, m.y - m.ry), b = P.toSheet(s.crop, s.r, m.x + m.rx, m.y + m.ry), cut = (p, q) => clamp(Math.min(1, q) - Math.max(0, p), 0, 9) / (q - p), empty = s.stats().empty;
    const t = say({ step: 'frame', phase: 'crop', on: cut(a[0], b[0]) * cut(a[1], b[1]), empty, off: 0 });
    if (/Подвиньте/.test(t)) s.crop = fit({ ...s.crop, x: s.crop.x + (m.x - s.crop.x) * 0.3, y: s.crop.y + (m.y - s.crop.y) * 0.3, zoom: i > 30 ? s.crop.zoom * 0.97 : s.crop.zoom }, s.r);
    else if (/Поднимите/.test(t)) s.crop = fit({ ...s.crop, zoom: s.crop.zoom + 0.03 }, s.r);
    else break;
  }
  let off = 0.8;
  for (let i = 0; i < 200 && !/Жмите «Резко»/.test(say({ step: 'frame', phase: 'focus', on: 1, empty: 0, off })); i++) off = Math.abs(off - 0.02 - r() * 0.03);
  s.paper.soft = off < 0.04 ? 0 : off;
  s.light = P.secondsFor(x.neg, s.crop, 1, 5, s.at.main, x.f.tone ?? 0.34) / s.need;
  // полоска
  const { steps, right } = rules.strip(s.need, seed);
  let band = Math.floor(r() * 5);
  for (let i = 0; i < 6; i++) { const t = rules.band(band, right); if (/Берём/.test(t)) break; band += /потемнее|дольше/.test(t) ? 1 : -1; }
  s.sec = steps[band];
  const plain = Object.fromEntries([1, 3, 5, 7, 10].map(n => [n, s.trial(n)]));
  s.paper.filter = r() < 0.7 ? rules.grade(x.f, plain) : 5;
  // рука
  let left = s.sec, tool = null, lit = false, wait = 0, todo = null; const dt = 0.2;
  let cur = null;
  const lets = r() < 0.5;
  // половина новичков сперва держит кружок не там
  let miss = s.at.dodge[0] && r() < 0.5 ? [0.15 + r() * 0.7, 0.15 + r() * 0.7] : null;
  const at = () => miss ?? P.toSheet(s.crop, s.r, s.at.dodge[0]?.x ?? 0.5, s.at.dodge[0]?.y ?? 0.5);
  const under = () => { if (!tool || left <= 0) return 0; const [u, v] = at(); return u < 0 || v < 0 || u >= 1 || v >= 1 ? 0 : Math.max(0, 1 - left / s.sec - s.map[Math.floor(v * 80) * 80 + Math.floor(u * 80)] / s.sec); };
  const state = phase => ({ step: 'hand', phase, tool, left, lit, now: s.stats(s.map, { ...s.paper, dev: 1 }), strokes: s.strokes.length, held: Math.max(0, 1 - left / s.sec - (s.share(s.at.dodge[0]) ?? 1 - left / s.sec)), added: Math.max(0, (s.share(s.at.burn[0]) ?? 1) - 1), under: phase === 'base' ? under() : 0 });
  const react = (t, f) => { if (t !== todo) { todo = t; wait = late; } if ((wait -= dt) <= 0) f(t); };
  for (let i = 0; i < 2000 && left > 0.001; i++) {
    react(say(state('base')), t => {
      if (/Возьмите кружок/.test(t)) tool = 'wand';
      else if (/Прижмите/.test(t)) lit = true;
      else if (/Ведите её|Ведите тень/.test(t)) { miss = null; if (cur) cur = null; }
      else if (/Довольно|Хватит/.test(t) && lets) lit = false; // отпускает палец и читает дальше
      else if (/Уведите|«Без рук»/.test(t)) tool = null;
    });
    if (!lit) continue;
    const d = Math.min(dt, left), m = s.at.dodge[0];
    if (tool && m) { if (!cur) s.strokes.push(cur = { kind: 'dodge', tool, u: at()[0], v: at()[1], size: Math.max(0.1, s.size(m)), sec: 0 }); cur.sec += d; const [u, v] = at(); s.expose(d, { kind: tool, u, v, size: Math.max(0.1, s.size(m)) }); } else s.expose(d);
    left -= d;
  }
  assert.ok(left <= 0.001, `свет не дошёл до конца: ${todo}`);
  lit = false; tool = null; cur = null; left = 0;
  let done = false;
  for (let i = 0; i < 1500 && !done; i++) {
    react(say(state('burn')), t => {
      if (/проявитель/.test(t)) done = true;
      else if (/Возьмите картон/.test(t)) (tool = 'edge'), (lit = false);
      else if (/Прижмите|[Сс]ветите|и держите/.test(t)) lit = true;
    });
    if (!lit || done) continue;
    s.burn(s.at.burn[0], dt);
  }
  assert.ok(done, `шаг «рука» не кончился: ${todo}`);
  // ванночки
  let d = 0, uneven = 0, even = 0, bad = true;
  for (let i = 0; i < 400; i++) {
    const t = say({ step: 'develop', phase: 'dev', t: d, even, now: s.stats(s.map, { ...s.paper, dev: d }) });
    if (/стоп-ванну/.test(t)) break;
    if (/[Кк]ача/.test(t)) bad = false;
    even = clamp(even + (bad ? -0.05 : 0.08), 0, 0.6 + r() * 0.4); d += 0.1 / 15; uneven = clamp(uneven + (0.1 / 15) * (0.55 - even) * 1.7, 0, 1);
  }
  let f = 0; while (!/шнур/.test(say({ step: 'develop', phase: 'fix', t: f, even: 0.8, now: s.stats() }))) f = Math.min(1, f + 0.02);
  Object.assign(s.paper, { dev: d, uneven, flash: (1 - f) * 0.9 });
  return judge(s, version);
}
const share = (list, f) => list.filter(f).length / Math.max(1, list.length), pct = n => `${Math.round(n * 100)}%`;

test('полоска: пять кусочков, верный внутри, соседи в 1,45 раза', () => {
  const seen = new Set();
  for (let seed = 0; seed < 60; seed++) {
    const { steps, right } = rules.strip(9, seed);
    seen.add(right);
    assert.equal(steps.length, 5); assert.ok(right >= 1 && right <= 3); assert.ok(Math.abs(steps[right] - 9) < 1e-9);
    for (let i = 1; i < 5; i++) assert.ok(Math.abs(steps[i] / steps[i - 1] - 1.45) < 1e-9);
    assert.deepEqual(rules.strip(9, seed), { steps, right });
    for (let i = 0; i < 5; i++) assert.equal(/Берём/.test(rules.band(i, right)), i === right);
  }
  assert.equal(seen.size, 3);
});

const N = 8;
test('новичок слушает строку и получает хороший лист', () => {
  let sum = 0;
  const bad = [];
  for (const x of FRAMES) {
    const all = Array.from({ length: N }, (_, i) => novice(x, i + 1)), ok = share(all, q => !q.v.flaws.length), tally = {};
    for (const q of all) for (const l of q.v.flaws) tally[l] = (tally[l] ?? 0) + 1;
    if (V) console.log(x.f.id.padEnd(12), 'без изъянов', pct(ok), JSON.stringify(tally), 'лицо', (all.reduce((a, q) => a + q.w.stats.main.mean, 0) / N).toFixed(2), 'фильтры', [...new Set(all.map(q => q.w.filter))].join());
    sum += ok / FRAMES.length;
    if (ok < 0.6 || all.some(q => q.v.flaws.some(l => ['weak', 'fogged', 'soft', 'streaks', 'cropped', 'dark', 'pale'].includes(l)))) bad.push(`${x.f.id}: ${pct(ok)} ${JSON.stringify(tally)}`);
  }
  if (V) console.log('в среднем без изъянов', pct(sum));
  assert.deepEqual(bad, []);
  assert.ok(sum > 0.9, pct(sum));
});

test('без рук: верная выдержка даёт лицу его тон, белое небо просит картона', () => {
  for (const x of FRAMES) assert.ok(!make(x).v.flaws.some(l => ['dark', 'pale', 'hidden', 'halo'].includes(l)) || (x.f.id === 'art-corner'), `${x.f.id} ${make(x).v.flaws} ${make(x).w.stats.main.mean} при ${x.f.tone}`);
  // высветлить тёмное лицо — не заслуга: такой лист не хвалят
  for (const x of FRAMES.filter(q => q.order === 'club' && q.f.dodge.length)) { const q = make(x, { dodge: 0.6 }), m = q.w.stats.main.mean, t = x.f.tone; if (facts(q.w, x.f).self) { assert.ok(!facts(q.w, x.f).deeds.includes('lit') && q.v.flaws.includes('halo'), `${x.f.id}: ${m} при ${t}`); assert.doesNotMatch(rules.caption(q.w, x.f), /кружок прошёл/); } }
  for (const x of FRAMES.filter(q => q.order === 'free')) assert.ok(!make(x).v.retry?.main, `${x.f.id} ${make(x).v.flaws}`);
  for (const x of STREET.filter(q => ['street-04', 'street-05', 'street-11', 'art-sky'].includes(q.f.id))) assert.ok(make(x).v.flaws.includes('blank'), `${x.f.id}: ${make(x).w.stats.burn[0].mean.toFixed(2)}`);
});

test('каждый изъян достижим, а совет Мэй ведёт к его шагу и помогает', () => {
  const corner = FRAMES.find(x => x.f.id === 'art-corner'), sky = FRAMES.find(x => x.f.id === 'art-sky'), c = CLUB.find(x => x.f.id === 'club-08') ?? corner, s = STREET.find(x => x.f.id === 'street-04') ?? sky;
  const cases = [
    ['dark', c, { k: 2.6 }, { k: 1 }], ['pale', c, { k: 0.25 }, { k: 1 }], ['weak', c, { dev: 0.4 }, { dev: 1 }], ['streaks', c, { uneven: 0.8 }, { uneven: 0.1 }],
    ['fogged', c, { flash: 0.5 }, { flash: 0 }], ['soft', c, { soft: 0.6 }, { soft: 0 }], ['cropped', c, { crop: { zoom: 2.4, x: 0.95, y: 0.95 } }, { crop: {} }], ['edge', c, { crop: { zoom: 0.86 } }, { crop: {} }],
    ['blank', s, {}, { burn: 2.5 }], ['halo', c, { dodge: 0.9 }, { dodge: 0.12 }], ['halo', sky, { burn: 9 }, { burn: 1.5 }], ['hidden', corner, { k: 1.45 }, { k: 1, dodge: 0.45 }],
    ['harsh', c, { filter: 10 }, { filter: 5 }],
  ];
  const STEP = { dark: 'strip', pale: 'strip', weak: 'develop', streaks: 'develop', fogged: 'develop', soft: 'frame', cropped: 'frame', edge: 'frame', blank: 'hand', halo: 'hand', hidden: 'hand', harsh: 'filter' };
  for (const [flaw, x, bad, good] of cases) {
    const a = make(x, bad), b = make(x, { ...bad, ...good });
    assert.ok(a.v.flaws.includes(flaw), `${flaw} не найден: ${a.v.flaws} main ${a.w.stats.main.mean.toFixed(2)} dodge ${a.w.stats.dodge[0]?.mean.toFixed(2)} burn ${a.w.stats.burn[0]?.mean.toFixed(2)} range ${a.w.stats.range.toFixed(2)}`);
    if (a.v.flaws[0] === flaw) assert.equal(a.v.retry.step, STEP[flaw], flaw);
    assert.ok(!b.v.flaws.includes(flaw), `${flaw} остался после переделки: ${b.v.flaws}`);
  }
  const flat = FRAMES.filter(x => make(x, { filter: 1 }).v.flaws.includes('flat'));
  assert.ok(flat.length, 'flat не встречается');
});

test('случайные листы: 2000 без ошибок, слова на месте, спор всегда о двух разных вещах', () => {
  const r = rnd(42), tally = {}, mains = { yes: 0, no: 0 }, sol = new Map();
  for (let i = 0; i < 2000; i++) {
    const x = FRAMES[Math.floor(r() * FRAMES.length)], calm = r() < 0.6,
      q = make(x, {
        seed: i, k: calm ? 0.8 + r() * 0.6 : 0.3 + r() * 3, filter: [1, 3, 5, 7, 10][Math.floor(r() * 5)], dodge: r() < 0.5 ? r() * 0.9 : 0, burn: r() < 0.5 ? r() * 5 : 0, dev: calm ? 1 : 0.2 + r() * 2, uneven: calm ? 0.1 : r(),
        flash: r() < 0.1 ? r() * 0.9 : 0, soft: calm ? 0 : r(), crop: r() < 0.5 ? { zoom: 0.86 + r() * 1.5, x: r(), y: r(), turned: r() < 0.3 } : {}, version: 1 + Math.floor(r() * 4),
      }), { v, w, s } = q;
    for (const l of [v.sol, v.nell, v.mae]) assert.ok(l.text.length > 8 && l.text.length <= 90 && !/[{}]|undefined|NaN/.test(l.text), `${l.text.length}: ${l.text}`);
    assert.notEqual(v.sol.text, v.nell.text);
    assert.ok(v.flaws.every(l => FLAWS.includes(l)) && new Set(v.flaws).size === v.flaws.length);
    if (v.retry) { assert.ok(G.S.STEPS.includes(v.retry.step) && v.retry.step !== 'view' && v.retry.step !== 'pick'); assert.ok(v.retry.text.length <= 25, v.retry.text); }
    if (v.retry?.main) { mains.yes++; assert.ok(w.version < 3); } else mains.no++;
    if (v.flaws.length) assert.ok(v.retry, 'изъян без совета');
    const c = rules.caption(w, s.f);
    assert.ok(c.length > 5 && c.length <= 60, `${c.length}: ${c}`);
    assert.deepEqual(rules.judge(content.ORDERS[x.order], w, s.f), v);
    for (const l of v.flaws) tally[l] = (tally[l] ?? 0) + 1;
    if (!v.flaws.length) tally.none = (tally.none ?? 0) + 1;
    sol.set(v.sol.text, (sol.get(v.sol.text) ?? 0) + 1);
  }
  if (V) console.log(tally, mains, 'разных реплик Сола', sol.size);
  assert.ok(tally.none > 150, `без изъянов ${tally.none}`);
  assert.ok(sol.size > 40, `Сол повторяется: ${sol.size}`);
});

test('рука: палец отпущен, место уже сохранено — просим убрать кружок, а не жать снова', () => {
  const s = new Sheet(CLUB.find(x => x.f.id === 'club-08'), 3); s.expose(4);
  const at = o => say({ step: 'hand', phase: 'base', tool: 'wand', left: 5, lit: false, now: s.stats(s.map, { ...s.paper, dev: 1 }), strokes: 1, held: 0.45, added: 0, under: 0.45, ...o });
  for (const tool of ['wand', 'hand']) for (const held of [0.45, 0.7]) { assert.match(at({ tool, held, under: held }), /«Без рук»/); assert.doesNotMatch(at({ tool, held, under: held }), /Прижмите/); }
  assert.match(at({ tool: null, under: 0 }), /до звонка/);
  assert.match(at({ tool: null, under: 0, lit: true }), /до звонка/);
  assert.match(at({ tool: null, under: 0, lit: true, held: 0.7 }), /до звонка/);
  assert.match(at({ held: 0.05, under: 0.05 }), /Прижмите палец к отмеченному/);
  assert.match(at({ held: 0, under: 0.6 }), /пятно/);
  assert.match(at({ held: 0, under: 0.6, lit: true }), /пятно/);
});

test('лишнее пятно: кружок или картон не над тем местом', () => {
  let hit = 0, seen = 0;
  for (const x of FRAMES) for (const [u, v] of [[0.5, 0.5], [0.2, 0.8], [0.8, 0.25], [0.5, 0.1]]) for (const kind of ['dodge', 'burn']) {
    const s = new Sheet(x, 3), spots = kind === 'dodge' ? [s.at.main, ...s.at.dodge] : s.at.burn,
      far = spots.every(m => { const [a, b] = P.toSheet(s.crop, s.r, m.x, m.y), [w, h] = P.span(s.crop, s.r); return Math.abs(a - u) > m.rx / w + 0.12 || Math.abs(b - v) > m.ry / h + 0.12; }),
      q = make(x, { off: { u, v, k: kind === 'dodge' ? 0.95 : 1.5, kind } }), all = [q.v.sol.text, q.v.nell.text, q.v.mae.text].join(' ');
    if (!far) continue;
    seen++;
    assert.ok(q.v.flaws.includes('halo'), `${x.f.id} ${kind} ${u},${v}: ${q.v.flaws}`);
    if (q.v.flaws[0] !== 'halo') { assert.ok(['dark', 'pale'].includes(q.v.flaws[0])); continue; }
    hit++;
    assert.match(all, /пятн|дыра|клякс|Кружок|кружок/); assert.equal(q.v.retry.step, 'hand'); assert.ok(q.v.retry.main);
    for (const t of [q.v.sol.text, q.v.nell.text, q.v.mae.text]) assert.ok(t.length <= 90 && !/[{}]/.test(t), t);
  }
  assert.ok(seen > 100 && hit / seen > 0.95, `${hit} из ${seen}`);
  // короткая тень мимо и тень над нужным местом пятном не считаются
  for (const x of FRAMES) {
    assert.ok(!facts(make(x, { off: { u: 0.5, v: 0.5, k: 0.3 } }).w, x.f).stray, x.f.id);
    if (x.f.dodge.length) assert.ok(!facts(make(x, { dodge: 0.9 }).w, x.f).stray, x.f.id);
    if (x.f.burn.length) assert.ok(!facts(make(x, { burn: 3 }).w, x.f).stray, x.f.id);
  }
  if (V) console.log('лишнее пятно:', hit, 'из', seen);
});

test('спор меняется вместе с решением игрока', () => {
  const x = FRAMES.find(q => q.f.id === 'art-corner'),
    left = make(x), open = make(x, { dodge: 0.4 }), tight = make(x, { dodge: 0, crop: { zoom: 1.7, x: 0.45, y: 0.5 } }), hard = make(x, { filter: 7 });
  assert.ok(facts(left.w, x.f).deeds.includes('left') || left.v.flaws.includes('hidden'), `${left.w.stats.dodge[0].mean}`);
  assert.ok(facts(open.w, x.f).deeds.includes('opened'), JSON.stringify(facts(open.w, x.f)));
  assert.ok(facts(tight.w, x.f).deeds.includes('tight'));
  assert.ok(facts(hard.w, x.f).deeds.includes('hard'));
  assert.notEqual(left.v.sol.text, open.v.sol.text);
  assert.notEqual(rules.caption(left.w, x.f), rules.caption(open.w, x.f));
  // второй вариант того же негатива получает другие слова
  const a = make(x, { dodge: 0.4, version: 1 }), b = make(x, { dodge: 0.4, version: 2 });
  assert.notEqual(a.v.sol.text, b.v.sol.text);
});

test('открытие выставки: сотни стен, о каждом снимке своя реплика', () => {
  const r = rnd(7), titles = new Set(), lasts = new Set();
  for (let i = 0; i < 400; i++) {
    const n = 1 + (i % 6), list = Array.from({ length: n }, (_, j) => {
      const x = FRAMES[Math.floor(r() * FRAMES.length)], q = make(x, { seed: i + j, k: 0.7 + r(), filter: [1, 3, 5, 7, 10][Math.floor(r() * 5)], dodge: r() < 0.5 ? r() * 0.6 : 0, burn: r() < 0.5 ? r() * 4 : 0, version: 1 + Math.floor(r() * 3), crop: r() < 0.4 ? { zoom: 1 + r(), x: r(), y: r() } : {} });
      return { w: q.w, f: x.f };
    }), s = rules.show(list);
    assert.equal(s.quotes.length, n);
    assert.equal(new Set(s.quotes.map(q => q.text)).size, n, s.quotes.map(q => q.text).join('\n'));
    assert.ok(s.lines.length >= 1 && s.lines.length <= 7);
    for (const t of [s.title, s.last, ...s.lines, ...s.quotes.map(q => q.text)]) assert.ok(t.length > 3 && t.length < 190 && !/[{}]|undefined|NaN/.test(t), t);
    assert.deepEqual(rules.show(list), s);
    titles.add(s.title); lasts.add(s.last.replace(/«.*?»/, ''));
    if (V > 1 && i < 12) console.log('\n' + s.title + '\n' + s.lines.join('\n') + '\n  ' + s.quotes.map(q => q.text).join('\n  ') + '\n' + s.last);
  }
  if (V) console.log([...titles], lasts.size);
  assert.ok(titles.size >= 6 && lasts.size >= 4);
  assert.ok(rules.show([]).title);
});

test('фильтр: слова есть для каждого стекла, совет разумен', () => {
  for (const x of FRAMES) {
    const s = new Sheet(x, 3), plain = Object.fromEntries([1, 3, 5, 7, 10].map(n => [n, s.trial(n)])), g = rules.grade(x.f, plain), lines = [1, 3, 5, 7, 10].map(n => rules.filter(n, plain[n], x.f));
    if (V) console.log(x.f.id.padEnd(12), '№', g, V > 1 ? lines : '');
    assert.ok([1, 3, 5, 7].includes(g), `${x.f.id}: ${g}`);
    for (const t of lines) assert.ok(t.length <= 80 && t.length > 10, t);
    assert.ok(new Set(lines).size >= 3);
  }
});

test('тексты: ссылки, длины, пустых строк нет', () => {
  const ids = new Set(content.CARDS.map(c => c.id));
  assert.equal(ids.size, content.CARDS.length);
  const acts = { pick: 1, frame: 2, strip: 3, filter: 1, hand: 2, develop: 4, view: 1 };
  for (const id of G.S.STEPS) { const s = content.STEP[id]; assert.ok(ids.has(s.card), s.card); assert.equal(s.act.length, acts[id]); assert.ok(s.line.length <= 80, s.line); assert.ok(s.why.text.length <= 90, s.why.text); }
  for (const id of ['grain', 'fixer', 'contact', 'film35', 'strip', 'contrast', 'hand', 'amber', 'many', 'league', 'list']) assert.ok(ids.has(id), id);
  for (const c of content.CARDS) { assert.ok(c.text.length <= 300, `${c.id}: ${c.text.length}`); assert.ok(c.phrase.length <= 110, c.phrase); }
  for (const o of Object.values(content.ORDERS)) { assert.ok(o.talk.length >= 2 && o.talk.length <= 4); assert.ok(o.sub.length <= 90, `${o.sub.length} ${o.sub}`); for (const l of o.talk) assert.ok(l.text.length <= 90, l.text); }
  for (const l of Object.values(content.CHATTER)) { assert.ok(l.length >= 6 && new Set(l).size === l.length); for (const t of l) assert.ok(t.length <= 90, t); }
  for (const who of ['red', 'family', 'cat']) for (let v = 1; v < 6; v++) { const l = content.UI.plate(who, v); assert.ok(l.length >= 2 && l.length <= 5); for (const q of l) assert.ok(q.text.length <= 90 && ['guest', 'mae'].includes(q.who)); }
  const walk = (o, p) => { if (typeof o === 'string') assert.ok(o.trim() && !/[\u2600-\u27ff]|TODO|undefined/.test(o), p); else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) walk(v, `${p}.${k}`); };
  walk(content, 'content'); walk(G.O.DUEL, 'duel'); walk(G.O.FLAW, 'flaw'); walk(G.O.MAE, 'mae');
  if (V > 1) for (const [k, s] of said) console.log(k, [...s]);
});

test('кадр под лупой: слабый кадр назван и не запрещён', () => {
  const f = FRAMES[0].f;
  for (const s of [{ over: null, marked: null }, { over: f, marked: null }, { over: { ...f, best: false, weak: 'смазан: он обернулся' }, marked: null }, { over: { ...f, best: false, weak: '' }, marked: null }, { over: f, marked: f }]) say({ step: 'pick', ...s });
  for (const x of FRAMES) say({ step: 'pick', over: x.f, marked: null });
});

// V=3: прочитать спор глазами
if (V > 2) for (const x of FRAMES) for (const o of [{}, { dodge: 0.35, burn: 2, version: 2 }, { filter: 7, dodge: 0.35 }, { crop: { zoom: 1.6, x: x.f.main[0], y: x.f.main[1] }, filter: 3, dodge: 0.3, burn: 1.5 }]) { const { v, w } = make(x, o); console.log(`\n[${rules.caption(w, x.f)}] ${v.flaws}\n  Сол: ${v.sol.text}\n  Нелл: ${v.nell.text}\n  Мэй: ${v.mae.text}\n  -> ${v.retry ? `${v.retry.step}${v.retry.main ? '!' : ''}: ${v.retry.text}` : 'нет'}`); }

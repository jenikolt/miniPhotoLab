// Правила без браузера: тысячи снимков по той же модели, что и картинка. Новичок слушает coach() и получает «good», каждый изъян достижим и исправим.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { build } from 'esbuild';

const src = fileURLToPath(new URL('../src/paris/', import.meta.url));
const mods = { R: 'game/rules/index', Co: 'game/rules/coach', Ca: 'game/rules/causes', K: 'game/rules/contrast', F: 'game/rules/fidget', C: 'game/content/index', CT: 'game/content/causes', Cl: 'game/content/clients', S: 'game/schema', M: 'photo/model', L: 'layout' };
const out = await build({ stdin: { contents: Object.entries(mods).map(([k, p]) => `export * as ${k} from './${p}';`).join('\n'), resolveDir: src }, bundle: true, write: false, format: 'esm', logLevel: 'error' });
const G = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64'));
const { rules } = G.R, { content } = G.C, { READY } = G.Co, { through, shine, sunFor, measure, density, enc, FRESH, HARD } = G.M;
const FLAWS = ['dark', 'pale', 'flat', 'harsh', 'blur', 'soft', 'streaks', 'fogged', 'emptyShadows', 'burntLights', 'orange', 'cold'];
const rnd = seed => { let i = 0; return () => G.F.hash(seed, i++, 5); };

/* ---------- мир: сцена → скрытое изображение ---------- */
/** Кадр портрета: лицо 0, задник чуть ниже, тёмное платье и волосы. depth — насколько тёмные тени в сцене. */
const scene = (e, depth = 1.2, hi = 0.25) => {
  const px = [];
  for (let i = 0; i < 400; i++) px.push(i < 120 ? -depth + (i / 120) * 0.5 : i < 320 ? -0.35 + ((i - 120) / 200) * 0.3 : -0.1 + ((i - 320) / 80) * (hi + 0.1));
  const face = px.map((L, i) => [Math.abs(L), i]).sort((a, b) => a[0] - b[0]).slice(0, 30).map(x => x[1]);
  return { px: px.map(L => enc(L + e)), face };
};
let n = 0;
const base = { roof: 0.5, side: 0.8, expo: 1, dev: 1, uneven: 0.08, fix: 1, k: 1, place: 'sun', tone: 0.85, pfix: 1, blur: 0.05, soft: 0.04, bird: false, order: 'red', attempt: 1, depth: 1.2, hi: 0.25 };
/** Работа по решениям. k — отношение печати к верной, как её считает ведущий. */
function make(o = {}) {
  const d = { ...base, ...o },
    need = rules.need(d.roof, d.side),
    { px, face } = scene(Math.log10(Math.max(0.01, d.expo)), d.depth, d.hi),
    p = { dev: d.dev, uneven: d.uneven, fix: d.fix, sun: 1, hard: HARD[d.place], tone: d.tone, pfix: d.pfix },
    f0 = measure(px, face, p).face;
  p.sun = sunFor(f0, p, 0.42) * d.k;
  const order = content.ORDERS[d.order],
    who = d.who ?? order.sitters;
  return { d, w: { id: 'w' + n++, order: d.order, who, process: p, shot: { sec: need * d.expo, need, blur: d.blur, soft: d.soft, roof: d.roof, side: d.side, bird: d.bird }, stats: measure(px, face, p, d.blur, d.soft), place: d.place, mount: 'cream', attempt: d.attempt } };
}
const judge = o => { const x = make(o); return { ...x, v: rules.judge(content.ORDERS[x.d.order], x.w) }; };

/* ---------- новичок: слушает coach() и делает, что сказано, с опозданием ---------- */
function novice(orderId, seed, style = {}) {
  const r = rnd(seed), order = content.ORDERS[orderId], late = style.slow ? 1 + r() * 1.5 : 0.25 + r() * 0.7, dt = 1 / 15;
  const seen = [];
  const say = s => { const t = rules.coach(s); seen.push([s.step, t]); return t; };
  // свет: двигает шторы, пока подсказка не разрешит наводить
  let roof = 0.15, side = 0.15;
  for (let i = 0; i < 40; i++) {
    const t = say({ step: 'light', roof, side, sec: rules.need(roof, side) });
    if (/Можно наводить/.test(t)) break;
    if (/боковую/.test(t)) side += 0.15; else if (/верх/.test(t)) roof += 0.15; else if (style.oneCurtain ? r() < 0.8 : r() < 0.5) roof += 0.12; else side += 0.12;
    roof = Math.min(1, roof); side = Math.min(1, side);
  }
  const need = rules.need(roof, side);
  // наводка
  let off = 0.9;
  for (let i = 0; i < 200 && !/не трогайте/.test(say({ step: 'focus', off })); i++) off = Math.abs(off - 0.03 - r() * 0.03);
  // съёмка
  // сначала читает реплику мадам: начинает в случайный миг
  const start = r() * 9;
  let t = 0, phase = 'ready', open = 0, react = late, bird = null, blur = 0;
  const cast = style.who ?? order.sitters;
  const wild = at => Math.max(0, ...cast.map(w => rules.fidget(orderId, w, at, bird, seed)));
  while (phase !== 'done' && t < 120) {
    t += dt; if (bird !== null) bird += dt;
    const f = wild(t), line = say({ step: 'expose', phase, t: open, need, fidget: f, bird: bird !== null && bird < 4.3, order: orderId });
    if (phase === 'ready') {
      if (/выпустите птичку/.test(line) && bird === null && t > start && r() < 0.02) bird = 0;
      if (t < start) continue;
      if (/Снимайте крышку|Снимите крышку/.test(line)) { if ((react -= dt) <= 0) { phase = 'open'; react = late; } } else react = late;
    } else {
      open += dt; blur += dt * Math.max(0, f - 0.2) * 0.45;
      if (/Наденьте|Закрывайте|закрывайте/.test(line) && (react -= dt) <= 0) phase = 'done';
    }
  }
  assert.equal(phase, 'done', 'съёмка закончилась');
  // проявка: 18 секунд на единицу
  const expo = open / need, L = Math.log10(expo);
  let dev = 0, even = 1; react = late;
  for (let i = 0; i < 2000; i++) {
    dev += dt / 18; even = 0.75 + 0.2 * r();
    if (/Вынимайте/.test(say({ step: 'develop', t: dev, even, face: density(L, dev), lo: density(L - 1.2, dev), peek: false })) && (react -= dt) <= 0) break;
  }
  // печать: 20 секунд до верного, заглядывает по подсказке
  const place = style.place ?? (r() < 0.5 ? 'sun' : 'shade'); let k = 0;
  const probe = make({ roof, side, expo, dev, blur, soft: off, order: orderId });
  const adv = rules.negative(probe.w.stats, probe.w.shot, probe.w.process), at = style.obey ? adv.place : place;
  for (let i = 0; i < 4000; i++) {
    k += dt / 20;
    const t1 = say({ step: 'print', place: at, k, peek: false, cloud: false });
    if (/Вынимайте/.test(t1) || (/Загляните/.test(t1) && r() < 0.06 && /вынимайте|Вынимайте/.test(say({ step: 'print', place: at, k, peek: true, cloud: false })))) break;
  }
  // тон: 18 секунд на единицу
  let tone = 0; const wait = 0.2 + r() * 2;
  react = wait * 3;
  for (let i = 0; i < 2000; i++) { tone += dt / 18; if (/ынимайте|вынимать/.test(say({ step: 'tone', phase: 'gold', t: tone })) && (react -= dt) <= 0) break; }
  return { ...judge({ roof, side, expo, dev, uneven: style.slow ? r() * 0.5 : 0.1 + r() * 0.12, k, place: at, tone, blur, soft: off * 1.25, order: orderId, who: cast, bird: bird !== null, depth: 0.9 + r() * 0.6, hi: 0.1 + r() * 0.3 }), seen, expo, at };
}

const FAMILY = ['father', 'mother', 'emile'];
const GAMES = [['red', ['clemence']], ['family', FAMILY], ['free', ['clemence']], ['free', FAMILY], ['free', ['cat']]];
const nice = v => v.grade === 'good' || v.grade === 'fine';
const tally = list => list.reduce((o, x) => ((o[x] = (o[x] ?? 0) + 1), o), {});
const log = (...a) => process.env.V && console.log(...a);

test('кто делает, что сказал coach(), получает good или fine: пять съёмок по 400 зёрен', () => {
  for (const [order, who] of GAMES) for (const obey of [true, false]) {
    const runs = Array.from({ length: 400 }, (_, i) => novice(order, i * 13 + 5, { obey, who })),
      g = tally(runs.map(x => x.v.grade)), part = runs.filter(x => nice(x.v)).length / 400;
    log(order, who.length > 1 ? 'семья' : who[0], obey ? 'место по совету' : 'место наугад', g, tally(runs.flatMap(x => x.v.flaws)));
    assert.ok(part >= 0.97, `${order} ${who} ${JSON.stringify(g)}`);
    assert.ok(!g.poor);
  }
});
test('медлительный новичок (опаздывает на 1–2,5 с, качает с перерывами) чаще доволен, чем нет, и провалов мало', () => {
  for (const [order, who] of GAMES) {
    const g = tally(Array.from({ length: 400 }, (_, i) => novice(order, i * 17 + 3, { slow: true, who }).v.grade));
    log('медленный', order, who.length > 1 ? 'семья' : who[0], g);
    assert.ok((g.good ?? 0) + (g.fine ?? 0) >= 220 && (g.poor ?? 0) <= 60, JSON.stringify(g));
  }
});
test('одно зерно — одна и та же игра', () => {
  for (let i = 0; i < 30; i++) {
    n = 0; const a = novice('family', i); n = 0; const b = novice('family', i);
    assert.deepEqual([a.v.grade, a.v.flaws, a.v.master, a.expo], [b.v.grade, b.v.flaws, b.v.master, b.expo]);
  }
});
test('у портрета несколько хороших решений', () => {
  const ways = {
    'боковой свет': { roof: 0.1, side: 1 }, 'мягкий свет': { roof: 0.7, side: 0.7 }, 'всё открыто, коротко': { roof: 1, side: 1 }, 'верхний свет и печать в тени': { roof: 0.9, side: 0.1, place: 'shade' },
    'птичка при слабом свете': { roof: 0.3, side: 0.5, bird: true }, 'недодержка и долгая проявка': { expo: 0.55, dev: 1.45 }, 'передержка и короткая проявка': { expo: 2, dev: 0.75 },
    'печать в тени': { place: 'shade' }, 'каштановый тон': { tone: 0.42 }, 'сливовый тон': { tone: 1.1 },
  };
  for (const order of ['red', 'family', 'free']) for (const [name, o] of Object.entries(ways)) {
    const { v } = judge({ ...o, order });
    assert.ok(nice(v), `${order}: ${name} → ${v.grade} ${v.flaws}`);
  }
});

/** Замер живой сцены (люди и свет игры, верная выдержка): кто, крыша, бок, L лица, теней, светов. У семьи лицо — мать. */
const REAL = [
  ['family', 0.4, 0.6, -0.09, -1.22, 0.24],
  ['family', 0.4, 0.9, -0.09, -1.22, 0.25],
  ['family', 1, 1, -0.11, -1.21, 0.24],
  ['family', 1, 0.1, -0.07, -1.18, 0.22],
  ['family', 0.1, 1, -0.13, -1.35, 0.27],
  ['red', 0.4, 0.6, -0.20, -1.35, 0.35],
  ['red', 0.4, 0.9, -0.23, -1.40, 0.35],
  ['red', 1, 1, -0.25, -1.36, 0.31],
  ['red', 1, 0.1, -0.17, -1.24, 0.33],
  ['red', 0.1, 1, -0.28, -1.52, 0.33],
  ['cat', 0.4, 0.6, -0.10, -0.49, 0.75],
  ['cat', 0.4, 0.9, -0.11, -0.49, 0.80],
  ['cat', 1, 1, -0.09, -0.50, 0.75],
  ['cat', 1, 0.1, -0.09, -0.52, 0.66],
  ['cat', 0.1, 1, -0.13, -0.47, 0.88],
];
test('живая сцена: при верной работе ни белая блузка, ни шерсть кота не считаются изъяном', () => {
  for (const [n, roof, side, face, lo, hi] of REAL) for (const k of [0.9, 1, 1.15, 1.3]) {
    const order = { family: 'family', red: 'red', cat: 'free' }[n], who = { family: FAMILY, red: ['clemence'], cat: ['cat'] }[n], need = rules.need(roof, side),
      work = place => {
        const p = { ...FRESH, dev: 1, fix: 1, tone: 0.8, pfix: 1, hard: HARD[place] };
        p.sun = sunFor(face, p, 0.42) * k;
        // 100 точек: 8 тёмных, 8 светлых, остальное между ними, лицо отдельно
        const px = [...Array(8).fill(lo), ...Array.from({ length: 84 }, (_, i) => lo + ((hi - lo) * i) / 83), ...Array(8).fill(hi), face].map(enc);
        return { id: n + k, order, who, process: p, shot: { sec: need, need, blur: 0.02, soft: 0.05, roof, side, bird: false }, stats: measure(px, [px.length - 1], p, 0.02, 0.05), place, mount: 'cream', attempt: 1 };
      },
      a = work('sun'), n1 = rules.negative(a.stats, a.shot, a.process), v = rules.judge(content.ORDERS[order], work(n1.place));
    assert.ok(nice(v), `${n} ${roof}/${side} k${k} ${n1.place}: ${v.flaws}`);
  }
});
test('первопричина: недодержку не сваливают на проявитель, а вертлявого Эмиля на шторы', () => {
  // замер игры: крышку закрыли на десятой доле срока и держали пластину в проявителе до упора
  const need = rules.need(0.4, 0.6), p = { ...FRESH, dev: 1.8, fix: 1, tone: 0.6, pfix: 1, hard: HARD.sun };
  p.sun = sunFor(-1.05, p, 0.42);
  const px = [...Array(8).fill(-2.21), ...Array.from({ length: 84 }, (_, i) => -2.21 + (1.65 * i) / 83), ...Array(8).fill(-0.56), -1.05].map(enc),
    w = { id: 'u', order: 'red', who: ['clemence'], process: p, shot: { sec: need * 0.1, need, blur: 0, soft: 0, roof: 0.4, side: 0.6, bird: false }, stats: measure(px, [px.length - 1], p, 0, 0), place: 'sun', mount: 'cream', attempt: 1 };
  assert.equal(rules.judge(content.ORDERS.red, w).retry.step, 'expose');
  const q = { ...p, dev: 1 };
  q.sun = sunFor(-0.09, q, 0.42);
  const fine = [...Array.from({ length: 99 }, (_, i) => -1.22 + (1.46 * i) / 98), -0.09].map(enc),
    o = { ...w, order: 'family', who: FAMILY, process: q, shot: { ...w.shot, sec: 4, need: 4, blur: 0.5 }, stats: measure(fine, [99], q, 0.5, 0) };
  const v = rules.judge(content.ORDERS.family, o);
  assert.match(v.retry.text, /птичку/);
  assert.doesNotMatch(v.client.text, /птичк/);
});
/* ---------- изъяны ---------- */
const BAD = {
  dark: [{ k: 1.9 }, { dev: 0.4, k: 1.7 }, { expo: 0.3, k: 1.8 }, { pfix: 0.2, k: 1.1 }], pale: [{ k: 0.45 }], flat: [{ dev: 0.5 }, { roof: 1, side: 0, dev: 0.75 }], harsh: [{ place: 'shade', dev: 1.6, roof: 0, side: 1 }, { place: 'shade', roof: 0, side: 1, depth: 1.5, hi: 0.4 }],
  blur: [{ blur: 0.7 }, { blur: 0.7, order: 'family' }, { blur: 0.7, order: 'family', roof: 0.2, side: 0.4 }, { blur: 0.8, expo: 2 }], soft: [{ soft: 0.5 }], streaks: [{ uneven: 0.7 }], fogged: [{ dev: 2.2 }, { fix: 0.6 }],
  emptyShadows: [{ expo: 0.35 }], burntLights: [{ expo: 4.5 }], orange: [{ tone: 0.1 }], cold: [{ tone: 1.5 }],
};
/** Что меняет игрок, нажав кнопку «переделать». */
function redo(d, cause, step) {
  const o = { ...d, attempt: d.attempt + 1 };
  const print = () => { o.k = 1; o.tone = 0.85; o.pfix = 1; };
  if (step === 'tone') { o.tone = 0.85; o.pfix = 1; return o; }
  if (cause === 'flat.sun') o.place = 'shade';
  if (cause === 'harsh.shade' || cause === 'burnt.shade') o.place = 'sun';
  if (step === 'print') { print(); return o; }
  if (step === 'fix') { o.fix = 1; print(); return o; }
  if (step === 'develop') { o.dev = 1; o.uneven = 0.1; o.fix = 1; print(); return o; }
  if (cause === 'flat.light') { o.roof = 0.4; o.side = 0.8; }
  if (cause === 'harsh.light') { o.roof = 0.5; o.side = 0.8; }
  if (cause === 'blur.light') { o.roof = 1; o.side = 1; }
  if (cause === 'soft.focus') o.soft = 0.04;
  Object.assign(o, { expo: 1, dev: 1, uneven: 0.1, fix: 1, blur: 0.06, soft: 0.04 });
  print();
  return o;
}
const causeOf = v => Object.entries(G.CT.CAUSES).find(([, c]) => c.master === v.master || c.mild === v.master)?.[0];
test('каждый изъян достижим, назван первым и исправляется предложенным шагом', () => {
  const met = new Set();
  for (const f of FLAWS) for (const o of BAD[f]) {
    const { d, v } = judge(o), cause = causeOf(v);
    // тонкая пластина и темна, и вяла: важно, что средство одно
    assert.ok((o.dev < 0.5 || o.expo < 0.5) && f === 'dark' ? v.flaws.includes(f) : v.flaws[0] === f, `${f}: ${JSON.stringify(o)} → ${v.flaws} ${v.master}`);
    assert.ok(v.retry && G.S.STEPS.includes(v.retry.step) && !nice(v), `${f} ${v.grade}`);
    met.add(cause);
    const next = judge(redo(d, cause, v.retry.step));
    assert.ok(!next.v.flaws.includes(f), `${cause}: после переделки остался ${f}`);
    assert.ok(nice(next.v), `${cause}: после переделки ${next.v.grade} ${next.v.flaws}`);
  }
  log('причины', [...met].join(' '));
});
test('3000 случайных снимков: без сбоев, у каждого изъяна есть средство, за несколько переделок выходит хорошо', () => {
  const r = rnd(77), g = [], causes = {}, all = [];
  let long = 0;
  for (let i = 0; i < 3000; i++) {
    const [order, who] = GAMES[Math.floor(r() * GAMES.length)];
    let o = { order, who, roof: r(), side: r(), expo: 2 ** (r() * 5 - 2.5), dev: 0.15 + r() * 2.3, uneven: r() ** 2, k: 2 ** (r() * 3 - 1.5), place: r() < 0.5 ? 'sun' : 'shade', tone: r() * 1.5, blur: r() ** 2, soft: r() ** 2, bird: r() < 0.5, depth: 0.7 + r() * 0.9, hi: r() * 0.5 };
    let x = judge(o), n = 0;
    g.push(x.v.grade); all.push(...x.v.flaws);
    for (; !nice(x.v) && n < 6; n++) {
      const c = causeOf(x.v);
      assert.ok(c && x.v.retry, 'есть причина и средство');
      causes[c] = (causes[c] ?? 0) + 1;
      x = judge(redo(x.d, c, x.v.retry.step));
    }
    long = Math.max(long, n);
    assert.ok(nice(x.v), `тупик: ${JSON.stringify(x.d)} ${x.v.flaws}`);
    assert.ok([...rules.caption(x.w)].length <= 60);
    assert.equal(x.v.retry === null, x.v.flaws.length === 0);
  }
  log('наугад', tally(g), tally(all), 'переделок не больше', long, causes);
  for (const f of FLAWS) assert.ok(all.includes(f), f);
  assert.ok(!Object.keys(G.CT.CAUSES).filter(c => !causes[c] && !['fogged.fix', 'dark.fix', 'burnt.pale', 'burnt.shade'].includes(c)).length, 'мёртвые причины: ' + Object.keys(G.CT.CAUSES).filter(c => !causes[c]));
});
test('совет по негативу помогает и не спорит с приговором', () => {
  const r = rnd(5);
  for (let i = 0; i < 500; i++) {
    const o = { roof: r(), side: r(), expo: 0.7 + r(), dev: 0.6 + r(), depth: 0.7 + r() * 0.9, hi: r() * 0.5 }, x = make(o),
      n = rules.negative(x.w.stats, x.w.shot, x.w.process), a = judge({ ...o, place: n.place }).v, b = judge({ ...o, place: n.place === 'sun' ? 'shade' : 'sun' }).v;
    const rank = v => ['poor', 'fair', 'good', 'fine'].indexOf(v.grade);
    assert.ok(rank(a) >= rank(b), `${n.place} ${a.grade} хуже ${b.grade} ${JSON.stringify(o)}`);
    assert.ok(n.text.length <= 130, n.text);
  }
  assert.ok(rules.negative(make({ blur: 0.8 }).w.stats, make({ blur: 0.8 }).w.shot, make().w.process).reshoot);
});

/* ---------- старые пластины: настоящие файлы ---------- */
async function plate(name, dead) {
  const file = new URL(`../assets/photos/paris/${name}.webp`, import.meta.url), img = sharp(fileURLToPath(file)), m = await img.metadata(),
    [W, H] = m.width > m.height ? [75, 54] : [54, 75], b = await img.resize(W, H, { fit: 'cover' }).greyscale().raw().toBuffer(),
    px = [...b].map(i => Math.round(((Math.log10((Math.pow(i / 255, 2.2) * 0.93 + 0.012) / 0.24) * 0.92 + 2.4) / 4) * 255) / 255), face = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (((x + 0.5) / W - 0.5) ** 2 + ((y + 0.5) / H - 0.5) ** 2 < 0.16) face.push(y * W + x);
  return (place, k, tone = 0.8) => {
    const p = { ...FRESH, dev: 1, fix: 1, hard: HARD[place], tone, pfix: 1 };
    p.sun = sunFor(measure(px, face, p).face, p, 0.42) * k;
    const w = { id: name + place + k, order: 'plate', who: name, process: p, shot: null, stats: measure(px, face, p), place, mount: 'cream', attempt: 1 };
    return { w, v: rules.judge(content.ORDERS.plate, w), n: rules.negative(w.stats, null, p) };
  };
}
test('старые пластины: совет верен, запас печати есть, вялой нужна тень, контрастной солнце', async () => {
  const best = {}, both = [];
  for (const name of content.ORDERS.plate.plates) {
    const at = await plate(name), n = at('sun', 1).n;
    best[name] = n.place;
    for (const k of [0.9, 1, 1.15, 1.3]) assert.ok(nice(at(n.place, k).v), `${name} ${n.place} ${k}: ${at(n.place, k).v.flaws}`);
    if (nice(at('sun', 1).v) && nice(at('shade', 1).v)) both.push(name);
    log(name, 'совет', n.place, '| солнце', at('sun', 1).v.grade, at('sun', 1).v.flaws, '| тень', at('shade', 1).v.grade, at('shade', 1).v.flaws);
    // по строкам: печатает, пока coach() не велит вынимать; рамка верного отпечатка 16 с на солнце, 24 в тени
    for (let seed = 0; seed < 60; seed++) {
      const r = rnd(seed + 900), late = 0.3 + r() * 1.5, sec = n.place === 'sun' ? 16 : 24;
      let k = 0, wait = late, look = 0;
      while (wait > 0) {
        const peek = look > 0, t = rules.coach({ step: 'print', place: n.place, k, peek, cloud: false });
        if (peek) look -= 0.1; else k += 0.1 / sec;
        if (!peek && /Загляните/.test(t) && r() < 0.05) look = 1.5;
        if (/ынимайте/.test(t)) wait -= 0.1;
      }
      assert.ok(nice(at(n.place, k).v), `${name} по строкам, k=${k.toFixed(2)}: ${at(n.place, k).v.flaws}`);
    }
    for (const [k, f] of [[0.4, 'pale'], [2, 'dark']]) assert.equal(at(n.place, k).v.flaws[0], f, name + k);
    assert.ok(rules.caption(at('sun', 1).w).length <= 60, rules.caption(at('sun', 1).w));
  }
  assert.equal(best['arcs-boutants'], 'shade');
  assert.equal(best['hotel-de-cluny'], 'sun');
  assert.ok(both.length >= 3, 'два решения: ' + both);
});

/* ---------- подсказки ---------- */
const range = (a, b, n = 400) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
test('coach(): до 60 знаков, без чисел, при росте величины строка не возвращается', () => {
  const runs = {};
  for (const roof of [0, 0.3, 0.6, 1]) runs['light' + roof] = range(0, 1).map(side => ({ step: 'light', roof, side, sec: rules.need(roof, side) }));
  for (const side of [0, 0.3, 0.6, 1]) runs['lightr' + side] = range(0, 1).map(roof => ({ step: 'light', roof, side, sec: rules.need(roof, side) }));
  runs.focus = range(1, 0).map(off => ({ step: 'focus', off }));
  for (const order of ['red', 'family', 'free']) for (const fidget of [0.1, 0.25, 0.9]) for (const bird of [true, false]) {
    for (const phase of ['open', 'done']) runs[phase + order + fidget + bird] = range(0, 15).map(t => ({ step: 'expose', phase, t, need: 4, fidget, bird, order }));
    runs['ready' + order + fidget + bird] = [{ step: 'expose', phase: 'ready', t: 0, need: 4, fidget, bird, order }];
  }
  for (const e of [0.25, 0.5, 1, 2, 4]) for (const peek of [true, false]) for (const even of [0.2, 0.9]) runs['dev' + e + peek + even] = range(0, 2.6).map(t => ({ step: 'develop', t, even, peek, face: density(Math.log10(e), t), lo: density(Math.log10(e) - 1.2, t) }));
  runs.fix = range(0, 1).map(t => ({ step: 'fix', t }));
  for (const place of ['sun', 'shade']) for (const peek of [true, false]) for (const cloud of [true, false]) runs['print' + place + peek + cloud] = range(0, 3).map(k => ({ step: 'print', place, k, peek, cloud }));
  for (const phase of ['wash', 'gold', 'fix']) runs['tone' + phase] = range(0, 1.5).map(t => ({ step: 'tone', phase, t }));
  runs.mount = ['pick', 'press'].map(phase => ({ step: 'mount', phase }));
  const all = new Set();
  for (const [name, list] of Object.entries(runs)) {
    const lines = list.map(rules.coach);
    lines.forEach(t => (all.add(t), assert.ok(t && [...t].length <= 60 && !/[0-9]|негатив|гипосульфит|экспозиц|выдержк|плотность/i.test(t), t)));
    const turns = lines.filter((t, i) => i === 0 || t !== lines[i - 1]);
    assert.equal(turns.length, new Set(turns).size, `${name} мигает: ${turns.join(' → ')}`);
  }
  log(all.size, 'строк');
  if (process.env.V === '2') console.log([...all].join('\n'));
});
test('coach() дешёвый', () => {
  const t = process.hrtime.bigint();
  for (let i = 0; i < 1e6; i++) rules.coach({ step: 'develop', t: (i % 100) / 50, even: 0.8, face: 0.7, lo: 0.1, peek: false });
  assert.ok(Number(process.hrtime.bigint() - t) / 1e6 < 500);
});

/* ---------- беспокойство ---------- */
test('Эмиль: затишья хватает на съёмку, всплески есть, птичка даёт около четырёх секунд', () => {
  for (let seed = 1; seed < 1e6; seed += 7919) {
    let calm = 0, best = 0, wild = 0, last = 0, turns = 0;
    for (let t = 0; t < 60; t += 0.05) {
      const f = rules.fidget('family', 'emile', t, null, seed);
      assert.ok(f >= 0 && f <= 1 && Math.abs(f - last) < 0.25, 'плавно');
      if (last <= 0.35 !== f <= 0.35) turns++;
      last = f;
      if (f < 0.35) best = Math.max(best, (calm += 0.05)); else (calm = 0), (wild += 0.05);
    }
    assert.ok(best > 7 && wild > 12 && turns < 18, `${seed} ${best} ${wild} ${turns}`);
    for (const who of ['emile', 'cat']) for (let b = 0.4; b < 4.2; b += 0.1) assert.ok(rules.fidget('family', who, 6 + b, b, seed) < 0.2, 'птичка');
    assert.ok(rules.fidget('family', 'emile', 11, 7.4, seed) > 0.6, 'восторг после птички');
    for (let t = 0; t < 60; t += 0.5) assert.ok(rules.fidget('red', 'clemence', t, null, seed) < 0.25 && rules.fidget('family', 'father', t, null, seed) < 0.12);
  }
});

/* ---------- тексты ---------- */
const len = (t, n, what) => assert.ok(t && [...t].length <= n && t === t.trim() && !/ {2}|undefined|null|NaN/.test(t), `${what} (${[...t].length}): ${t}`);
test('тексты на месте, ссылки верны, длины в пределах', () => {
  const { ORDERS, STEP, CARDS, UI, CHATTER } = content, ids = CARDS.map(c => c.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const s of G.S.STEPS) {
    const t = STEP[s];
    len(t.line, 80, s); len(t.why, 90, s); t.act.forEach(a => len(a, 24, s));
    assert.ok(ids.includes(t.card), 'карточка ' + t.card);
  }
  assert.ok(ids.includes('negative'));
  for (const [id, o] of Object.entries(ORDERS)) {
    assert.equal(o.id, id); len(o.sub, 90, id); len(o.wish, 90, id);
    assert.ok(o.talk.length >= 2 && o.talk.length <= 4);
    o.talk.forEach(l => len(l.text, 90, id));
    o.sitters.forEach(x => assert.ok(G.L.SITTERS.includes(x)));
  }
  for (const m of Object.values(G.C.MODELS)) { len(m.sub, 60, m.name); len(m.line.text, 90, m.name); }
  for (const p of ORDERS.plate.plates) { assert.ok(existsSync(new URL(`../assets/photos/paris/${p}.webp`, import.meta.url)), p); len(G.C.plateOf(p).note, 90, p); }
  for (const c of CARDS) { len(c.phrase, 110, c.id); len(c.text, 300, c.id); for (const k of ['real', 'game']) if (c[k]) len(c[k], 130, c.id); }
  CHATTER.forEach(t => len(t, 90, 'мадам')); UI.simplifications.forEach(t => len(t, 110, 'упрощения'));
  len(UI.lead, 100, 'lead'); len(UI.desk.line, 90, 'desk'); len(UI.box.line, 90, 'box'); len(UI.box.why, 110, 'box');
  for (const [k, c] of Object.entries(G.CT.CAUSES)) { len(c.master, 90, k); len(c.mild, 90, k); len(c.retry, 45, k); }
  G.Cl.PRAISE.forEach(t => len(t, 90, 'похвала'));
});
test('ответы заказчиков: у каждого состава, оценки и изъяна есть слова, повторов между оценками нет', () => {
  const said = new Map();
  for (const [order, who] of [...GAMES, ['plate', 'impasse-briare']]) for (const grade of ['poor', 'fair', 'good', 'fine']) for (const flaw of [null, ...FLAWS]) for (let seed = 0; seed < 12; seed++) {
    const l = G.Cl.clientLine(content.ORDERS[order], { ...make().w, order, who }, grade, flaw, seed);
    len(l.text, 90, order); said.set(l.text, l.who);
    if (Array.isArray(who)) assert.ok(who.includes(l.who), `${l.who} не в кадре`); else assert.equal(l.who, 'perrin');
  }
  log(said.size, 'ответов');
});
test('эпилог собран из решений игрока', () => {
  const set = new Set();
  for (const [order, who] of GAMES) for (const o of [{}, { blur: 0.6 }, { bird: true }, { uneven: 0.7 }, { soft: 0.5 }, { expo: 0.4 }, { expo: 3 }, { roof: 0, side: 1 }, { roof: 1, side: 1 }]) {
    const e = content.UI.epilogue(make({ order, who, ...o }).w);
    assert.ok(e.lines.length >= 3 && e.lines.length <= 5 && /1948/.test(e.place));
    [...e.lines, e.last].forEach(t => len(t, 150, 'эпилог'));
    set.add(e.lines.join());
  }
  assert.ok(set.size >= 24, 'разных ' + set.size);
});

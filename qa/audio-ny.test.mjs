// Звук Нью-Йорка без браузера: файлы и лицензии, записи, партитуры, поезд и вывеска, приёмник, поведение тракта на поддельном Web Audio.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { loud, open, peak, power, share, starts } from './audio-lib.mjs';
import { NOTE_LV, PACKS as CUTS } from '../tools/audio/cuts-ny.mjs';
const { A, cook, decode, LOOPS, mix, MOODS, PEOPLE, scene, SOUNDS } = await open('ny'),
  at = p => new URL('../' + p, import.meta.url),
  CREDITS = JSON.parse(readFileSync(at('tools/audio/credits-ny.json'), 'utf8')).files,
  LV = Object.fromEntries(CUTS.flatMap(p => Object.entries({ ...p.shots, ...p.beds }).map(([n, s]) => [n, s.lv]))),
  BEDS = Object.keys(A.PACKS.beds.takes),
  SHOTS = Object.keys(A.TAKES).filter(n => !BEDS.includes(n));
/** Предсказуемый случай для партитур. */
const dice =
  (r = 7) =>
  () =>
    (r = (r * 16807) % 2147483647) / 2147483647;
test('файлы на месте, лишних нет, вместе не больше трёх мегабайт', () => {
  const list = readdirSync(at('assets/audio/ny')).sort();
  assert.deepEqual(
    list,
    Object.keys(A.PACKS)
      .map(n => n + '.mp3')
      .sort(),
  );
  const size = list.reduce((s, f) => s + statSync(at('assets/audio/ny/' + f)).size, 0);
  assert.ok(size < 3e6, `${size} байт`);
});
test('память: раскодированные наборы не больше 40 МБ', () => {
  let n = 0;
  for (const p of Object.values(A.PACKS)) for (const l of Object.values(p.takes)) for (const t of l) n += t[1] * p.rate * 4;
  assert.ok(n < 40 * 2 ** 20, `${(n / 2 ** 20).toFixed(1)} МБ`);
});
test('имя записи встречается один раз: петля и разовый звук не путаются', () => {
  const all = Object.values(A.PACKS).flatMap(p => Object.keys(p.takes));
  assert.equal(new Set(all).size, all.length, all.filter((n, i) => all.indexOf(n) !== i).join());
});
test('у каждой записи есть автор, адрес и свободная лицензия, и она названа в AUDIO.md', () => {
  const doc = readFileSync(at('docs/AUDIO.md'), 'utf8'),
    used = new Set();
  for (const p of CUTS) {
    for (const s of Object.values(p.shots ?? {})) for (const t of s.takes) for (const c of Array.isArray(t[0]) ? t : [t]) used.add(c[0]);
    for (const b of Object.values(p.beds ?? {})) for (const id of b.ticks ? [b.ticks[0]] : b.mix.map(m => m[0])) used.add(id);
    for (const l of Object.values(p.notes ?? {})) for (const n of l) used.add(n.f);
  }
  assert.deepEqual([...used].sort(), Object.keys(CREDITS).sort());
  for (const [id, c] of Object.entries(CREDITS)) {
    assert.equal(c.license, 'CC0 1.0', id);
    for (const k of ['title', 'author', 'url', 'file', 'path', 'use', 'did']) assert.ok(c[k], `${id}: ${k}`);
    assert.ok(doc.includes(c.url), `${id}: нет в AUDIO.md`);
  }
});
test('у каждого имени контракта есть звук', () => {
  assert.ok(SOUNDS.length > 40);
  for (const n of SOUNDS) assert.ok(A.known(n), `нет звука ${n}`);
  for (const n of LOOPS) assert.ok(A.LOOPS[n], `нет петли ${n}`);
  for (const [n, l] of Object.entries(A.LOOPS)) for (const q of l) assert.ok(BEDS.includes(q.bed), `${n}: ${q.bed}`);
  for (const n of BEDS)
    assert.ok(
      Object.values(A.LOOPS)
        .flat()
        .some(l => l.bed === n),
      `петля ${n} не звучит`,
    );
  for (const g of A.GUESTS) assert.ok(A.TAKES[g.n], `нет гостя ${g.n}`);
  for (const [n, c] of Object.entries(A.CHIMES)) for (const [i, k] of c) assert.ok(Math.abs(A.nearest(i, k) - k) <= 4, `${n}: ${i} ${k}`);
});
test('у частых звуков несколько дублей, и они различаются', () => {
  for (const n of ['timerTick', 'focusTick', 'crank', 'paper', 'loupe', 'crayon', 'sheetIn', 'sheetOut', 'peg', 'steps', 'card'])
    assert.ok(A.TAKES[n] >= 3, `${n}: ${A.TAKES[n]}`);
  for (const n of SHOTS) {
    if (A.TAKES[n] < 2) continue;
    const a = cook(n, 0).d,
      b = cook(n, 1).d;
    let e = 0,
      q = 0;
    for (let i = 0; i < a.length; i++) {
      e += (a[i] - (b[i] ?? 0)) ** 2;
      q += a[i] ** 2;
    }
    assert.ok(e > q * 0.1, n);
  }
});
test('метка находится в каждом наборе', () => {
  for (const n in A.PACKS) {
    const p = decode(n),
      m = A.mark(p) / p.sr;
    assert.ok(m > 0.09 && m < 0.2, `${n}: ${m}`);
  }
});
test('записи: без NaN, без щелчка на краях, громкость как задумана', () => {
  const bad = [];
  for (const n of SHOTS)
    for (let i = 0; i < A.TAKES[n]; i++) {
      const { d, sr } = cook(n, i),
        p = peak(d),
        lv = n.startsWith('i-') ? (LV[n] ?? NOTE_LV) : LV[n],
        tail = peak(d.subarray(-Math.round(sr * 0.01))) / p;
      if (!d.every(Number.isFinite)) bad.push(`${n}: NaN`);
      if (p < 0.005 || p > 0.95) bad.push(`${n}:${i}: пик ${p}`);
      if (Math.abs(d[0]) > p * 0.02 || Math.abs(d.at(-1)) > p * 0.01) bad.push(`${n}:${i}: край ${d[0]} ${d.at(-1)}`);
      if (tail > 0.12) bad.push(`${n}:${i}: хвост оборван ${tail.toFixed(2)}`);
      if (Math.abs(loud(d, sr) - lv) > 1.5) bad.push(`${n}:${i}: громкость ${loud(d, sr)} вместо ${lv}`);
    }
  assert.deepEqual(bad, []);
});
test('руки отвечают сразу: звук начинается не позже 20 мс, волна бьёт в борт за десятую секунды', () => {
  // издалека и само по себе: могут подкрасться
  const slow = new Set(['train', 'horn', 'hiss', 'clap', 'tap', 'gasp']),
    late = [];
  for (const p of ['first', 'hands', 'people', 'life'])
    for (const n in A.PACKS[p].takes) {
      if (slow.has(n)) continue;
      for (let i = 0; i < A.TAKES[n]; i++) {
        const { d, sr } = cook(n, i),
          from = k => d.findIndex(x => Math.abs(x) > peak(d) * k) / sr;
        if (from(0.04) > 0.02) late.push(`${n}:${i}: ${(from(0.04) * 1000).toFixed(0)} мс`);
        if (/^lap|^slosh/.test(n) && from(0.25) > 0.1) late.push(`${n}:${i}: удар ${(from(0.25) * 1000).toFixed(0)} мс`);
      }
    }
  assert.deepEqual(late, []);
});
test('петли бесшовны и ровные', () => {
  for (const n of BEDS) {
    const { d, sr } = cook(n);
    assert.ok(peak(d) < 0.95, n);
    assert.ok(Math.abs(loud(d, sr, true) - LV[n]) < 1.5, `${n}: ${loud(d, sr, true)}`);
    const L = d.length,
      bend = i => Math.abs(d[(i + 1) % L] - 2 * d[i % L] + d[(i - 1 + L) % L]),
      list = Array.from({ length: 2000 }, (_, i) => bend(Math.floor((i * L) / 2000) + 5)).sort((x, y) => x - y);
    assert.ok(Math.max(bend(0), bend(L - 1)) <= list[1990] * 1.5 + 1e-6, `${n}: шов ${bend(0)} ${list[1990]}`);
    if (n === 'clock') continue;
    const w = Math.round(sr * 0.25),
      wrap = Float32Array.from({ length: 2 * w }, (_, i) => d[(L - w + i) % L]),
      k = loud(wrap, sr, true) - loud(d, sr, true);
    assert.ok(Math.abs(k) < 7, `${n}: у шва ${k.toFixed(1)} дБ`);
    if (n === 'wash' || n === 'static') continue;
    // ни провалов, ни всплесков: секунда за секундой одно и то же
    const e = [];
    for (let i = 0; i + sr <= L; i += sr) e.push(loud(d.subarray(i, i + sr), sr, true));
    assert.ok(Math.max(...e) - Math.min(...e) < 7, `${n}: ${e.map(x => x.toFixed(0)).join(' ')}`);
  }
});
test('громкость: частое не лезет, фон тише рук', () => {
  assert.equal(LV.press, Math.max(...Object.keys(CUTS.find(p => p.name === 'hands').shots).map(n => LV[n])), 'пресс — самый весомый удар');
  for (const n of BEDS) assert.ok(LV[n] <= (n === 'wash' ? -34 : n === 'rails' ? -36 : -40), `${n}: ${LV[n]}`);
  assert.ok(LV.click < LV.paper && LV.focusTick < LV.crank && LV.timerTick < LV.lampOn && LV.loupe < LV.card);
  // эфир и пар едва слышны, лампа увеличителя — заметна
  assert.ok(LV.steam < LV.city && LV.hum < LV.beam && LV.beam < LV.wash);
});
test('характер: реле звонкое, пресс низкий, труба гудит, машинка за стеной без верхов', () => {
  const s = (n, a, b) => share(cook(n), a, b);
  assert.ok(s('press', 40, 700) > 0.5, `пресс ${s('press', 40, 700)}`);
  assert.ok(s('drip', 400, 4000) > 0.6);
  assert.ok(s('timerBell', 1500, 12000) > 0.8, `звонок ${s('timerBell', 1500, 12000)}`);
  assert.ok(s('pipe', 40, 700) > 0.7, `труба ${s('pipe', 40, 700)}`);
  assert.ok(s('rumble', 40, 500) > 0.9);
  assert.ok(s('typewriter', 6000, 12000) < 0.15);
});
// ——— голоса
test('люди: ни слова, один короткий звук изредка и по настроению', async () => {
  const { s, go } = await scene();
  s.unlock();
  await go(0.1);
  const say = (who, text, mood) => s.speaker.say(s.engine, s.bank, who, text, mood, null);
  assert.deepEqual(PEOPLE, ['mae', 'sol', 'nell', 'guest']);
  for (const who of PEOPLE) {
    assert.ok(Object.keys(A.TAKES).filter(n => n.startsWith(who + '-')).length >= 3, who);
    for (const m of MOODS) {
      const got = new Set();
      let n = 0;
      for (let i = 0; i < 60; i++) {
        const r = say(who, 'Света мало, а времени ещё меньше.', m);
        if (r) (got.add(r), n++);
        s.speaker.time += 30;
      }
      for (const r of got)
        assert.ok(
          A.MOOD[m].kinds.some(k => r === `${who}-${k}`),
          `${who} ${m}: ${r}`,
        );
      if (m === 'calm') assert.ok(n < 25, `${who} болтает: ${n} из 60`);
    }
  }
});
test('набор не загрузился — тишина без ошибок', async () => {
  const { s, go } = await scene(),
    bank = new A.Bank(async () => {
      throw new Error('404');
    }),
    warn = console.warn;
  console.warn = () => {};
  while (bank.left) {
    bank.work(9);
    await null;
  }
  console.warn = warn;
  s.bank = bank;
  s.unlock();
  s.music('finale');
  s.voice('nell', 'Ой!', 'laugh');
  for (const n of SOUNDS) s.play(n);
  for (const n of LOOPS) s.loop(n, 1);
  await go(1);
  assert.equal(s.engine.count, 0);
  assert.equal(s.engine.held, 0);
});
// ——— партитуры
test('тема: такты полные, сильная доля в ладу с аккордом', () => {
  for (const [name, s] of Object.entries({ ...A.THEME, PARIS: A.PARIS })) {
    const beats = name === 'PARIS' ? 3 : 4;
    assert.equal(s.ch.length, name === 'PARIS' ? 16 : 8, name);
    assert.equal(s.tune.length, s.ch.length, name);
    s.tune.forEach((bar, i) => {
      const c = A.CH[s.ch[i]] ?? assert.fail(s.ch[i]),
        ok = [c.root, c.root + c.third, c.root + c.fifth, ...c.mid].map(n => n % 12);
      for (const q of bar) {
        assert.ok(q.at + q.len <= beats + 1e-6, `${name}, такт ${i + 1}`);
        assert.ok(q.n >= 62 && q.n <= 84, `${name}, такт ${i + 1}: нота ${q.n}`);
      }
      if (bar[0]?.at === 0) assert.ok(ok.includes(bar[0].n % 12), `${name}, такт ${i + 1}: сильная доля вне аккорда`);
    });
  }
});
test('финал приводит парижскую мелодию нота в ноту', async () => {
  const paris = await open('paris');
  assert.deepEqual(A.PARIS.tune, paris.A.THEME.A.tune);
});
test('ноты: инструмент записан, строй верный, сдвиг скорости невелик', () => {
  for (const n of Object.keys(A.SONGS)) {
    const song = A.SONGS[n](),
      rnd = dice();
    for (const i of song.need) assert.ok(A.INST[i], `${n}: ${i}`);
    for (let b = 0; b < 330; b++)
      for (const h of song.bar(b, rnd)) {
        assert.ok(h.at >= 0 && h.at < song.beats + 0.05 && h.g > 0 && h.g <= 1, `${n} ${b} ${h.i} ${h.at} ${h.g}`);
        if (A.DRUMS.has(h.i)) assert.ok(A.INST[h.i].includes(h.n), `${n}: ${h.i} ${h.n}`);
        else assert.ok(Math.abs(A.nearest(h.i, h.n) - h.n) <= 5, `${n}: ${h.i} ${h.n}`);
      }
  }
  // запись звучит на своей высоте, до 15 центов; низ слушаем по второй гармонике
  const bad = [];
  for (const [k, i] of Object.entries(A.INST)) {
    if (A.DRUMS.has(k)) continue;
    for (const n of i) {
      const { d, sr } = cook(A.keyOf(k, n)),
        f = A.hz(n) * (n < 48 ? 2 : 1);
      let best = 0,
        top = 0;
      for (let c = -60; c <= 60; c += 5) {
        const p = power(d, sr, f * 2 ** (c / 1200), 2000, 16384);
        if (p > top) ((top = p), (best = c));
      }
      if (Math.abs(best) > 15) bad.push(`${k} ${n}: ${best} центов`);
    }
  }
  assert.deepEqual(bad, []);
});
test('проявка: одинокие ноты → тема → всё трио с трубой; назад тоже', () => {
  const at = k => {
      const song = A.SONGS.develop(),
        s = { n: 0, who: new Set(), tune: 0 };
      for (let b = 0; b < 16; b++)
        for (const h of song.bar(b, () => 0.5)) {
          if (h.g * A.layer(k, h.from) < 0.008) continue;
          s.n++;
          s.who.add(h.i);
          if (h.i === 'vibes') s.tune++;
        }
      return s;
    },
    all = [...A.THEME.A.tune, ...A.THEME.A2.tune].flat().length,
    s = [0, 0.15, 0.3, 0.45, 0.6, 0.75, 1].map(at);
  assert.ok(s[0].n >= 3 && s[0].n <= 6, `в темноте ${s[0].n} нот на 53 с`);
  assert.deepEqual([...s[0].who], ['vibes']);
  for (let i = 1; i < s.length; i++) assert.ok(s[i].n > s[i - 1].n, s.map(x => x.n).join());
  assert.equal(s.at(-1).tune, all, 'в конце тема целиком');
  for (const i of ['soft', 'bass', 'stir', 'tap', 'horn']) assert.ok(s.at(-1).who.has(i), i);
  const lv = [0, 0.25, 0.5, 0.75, 1].map(k => {
    const m = mix('develop', 40, () => k);
    assert.ok(peak(m.d) < 0.95, `пик ${peak(m.d)}`);
    return loud(m.d, m.sr, true);
  });
  for (let i = 1; i < lv.length; i++) assert.ok(lv[i] > lv[i - 1] + 0.3 && lv[i] < lv[i - 1] + 11, lv.map(x => x.toFixed(1)).join());
});
test('рабочая тема больше молчит, чем играет; между номерами приёмника есть пауза', () => {
  const quiet = (n, sec) => {
      const m = mix(n, sec, () => 0);
      let q = 0;
      for (let i = 0; i < sec; i++) if (peak(m.d.subarray(i * m.sr, (i + 1) * m.sr)) < 0.002) q++;
      return q;
    },
    w = quiet('work', 300),
    r = quiet('radio', 270);
  assert.ok(w > 110 && w < 250, `тишины ${w} с из 300`);
  assert.ok(r > 12 && r < 60, `эфир молчит ${r} с из 270`);
});
test('громкость тем: работа тише всего, финал и открытие заметнее, ничего не перегружено', () => {
  const lv = n => {
      const m = mix(n, 60, () => 0);
      assert.ok(peak(m.d) < 0.95, `${n}: ${peak(m.d)}`);
      return loud(m.d.subarray(0, 20 * m.sr), m.sr, true);
    },
    [w, t, s] = ['work', 'title', 'show'].map(lv);
  assert.ok(w < s - 3 && w < t + 1, `${w} ${t} ${s}`);
  const f = mix('finale', 100, () => 0);
  assert.ok(
    peak(f.d) < 0.95 && loud(f.d.subarray(50 * f.sr), f.sr, true) > loud(f.d.subarray(0, 20 * f.sr), f.sr, true) + 1,
    'трио громче одного пианино',
  );
});
// ——— тракт на поддельном Web Audio
test('до первого касания контекста нет', async () => {
  const { s, go, ac } = await scene();
  s.play('lampOn');
  s.loop('radio', 1);
  s.voice('mae', 'Входите.');
  s.music('work');
  await go(1);
  assert.equal(ac(), null);
  s.unlock();
  assert.equal(ac().state, 'running');
});
test('голосов не больше 24, после тишины узлы отпущены', async () => {
  const { s, live, go, ac, ctx } = await scene();
  s.unlock();
  s.loop('radio', 1);
  await go(0.3);
  s.loop('radio', 0);
  s.music(null);
  for (const l of LOOPS) s.loop(l, 0);
  ctx.env.sign = 0;
  s.life.update = () => {};
  await go(18);
  // приёмник, раз построенный, остаётся: это постоянные узлы
  const base = live.size;
  let most = 0,
    nodes = 0;
  ctx.env.train = ctx.env.sign = 1;
  await go(5, i => {
    for (let q = 0; q < 6; q++) s.play(SOUNDS[(i * 6 + q) % SOUNDS.length], { pos: { x: 1, y: 1, z: 0 } });
    for (const l of LOOPS) s.loop(l, 1);
    s.progress(1);
    if (i % 20 === 5) s.voice(PEOPLE[((i / 20) | 0) % 4], 'Ха-ха!', 'laugh');
    if (i === 5) s.music('develop');
    if (i === 60) s.music('show');
    if (i === 100) s.music('work');
    most = Math.max(most, s.engine.count + s.engine.held);
    nodes = Math.max(nodes, live.size);
  });
  assert.ok(most <= 25, `голосов ${most}`);
  assert.ok(nodes < 360, `узлов ${nodes}`);
  for (const l of LOOPS) s.loop(l, 0);
  ctx.env.train = ctx.env.sign = 0;
  s.music(null);
  await go(18);
  assert.equal(s.engine.count, 0);
  assert.equal(s.engine.held, 0);
  assert.equal(ac().playing, 0, 'лишние источники');
  assert.ok(live.size <= base, `узлы текут: ${base} → ${live.size}`);
});
test('скрытая вкладка и выключенный звук останавливают контекст', async () => {
  const { s, on, go, ac } = await scene();
  s.unlock();
  await go(0.2);
  document.hidden = true;
  on.visibilitychange();
  assert.equal(ac().state, 'suspended');
  document.hidden = false;
  on.visibilitychange();
  assert.equal(ac().state, 'running');
  s.mute(true);
  await go(0.3);
  assert.equal(ac().state, 'suspended');
  s.mute(false);
  assert.equal(ac().state, 'running');
});
test('поезд и вывеска звучат по обстановке без просьб игры, в тёмной комнате глухо', async () => {
  const { s, ctx, go } = await scene(false, 'loft'),
    layer = (n, i = 0) => s.loops.list.find(l => l.n === n).layers[i];
  s.unlock();
  ctx.env.sign = 0;
  await go(0.5);
  assert.equal(layer('train').spot, null, 'поезда нет — источника нет');
  ctx.env.train = 1;
  ctx.env.sign = 1;
  await go(2);
  const loft = { g: layer('train').level.v, lp: layer('train').spot.lp.v },
    low = layer('train', 1).level.v;
  assert.ok(loft.g > 0.5 && layer('sign').level.v > 0.1);
  ctx.rig.pose = 'window';
  await go(1);
  assert.ok(layer('train').level.v > loft.g && layer('sign').level.v > 0.5, 'у окна громче');
  ctx.rig.pose = 'dev';
  await go(1);
  const lab = { g: layer('train').level.v, lp: layer('train').spot.lp.v };
  assert.ok(lab.g < loft.g * 0.6 && lab.g > 0.1 && lab.lp < 1000, JSON.stringify([loft, lab]));
  assert.ok(layer('train', 1).level.v > low, 'гул в полу слышнее');
  ctx.env.train = ctx.env.sign = 0;
  await go(6);
  assert.equal(layer('train').spot, null, 'ушёл — источник отпущен');
});
test('вывеска зажглась — пускатель щёлкает один раз, частое моргание не трещит', async () => {
  const { s, ctx, go } = await scene(false, 'window'),
    log = [],
    shot = s.bank.shot.bind(s.bank);
  s.unlock();
  s.life.update = () => {};
  s.bank.shot = (ac, n) => (log.push(n), shot(ac, n));
  await go(1);
  assert.deepEqual(log, [], 'уже горит — не щёлкает');
  await go(3, i => (ctx.env.sign = i % 6 < 3 ? 0 : 1));
  assert.deepEqual(log, ['neon']);
});
test('приёмник играет вместо рабочей темы, а не вместе с ней; громкость музыки его касается', async () => {
  const { s, go } = await scene(false, 'loft');
  s.unlock();
  s.music('work');
  await go(1);
  assert.equal(s.score.name, 'work');
  s.loop('radio', 0.6);
  await go(1);
  assert.equal(s.score.name, 'radio');
  const { spot } = s.engine.radio;
  assert.ok(spot.gain.v > 0.2 && spot.gain.v < 1);
  // игра зовёт петлю каждый раз при смене места: дорожка не начинается заново
  const t = s.score.track;
  s.loop('radio', 0.6);
  s.music('work');
  assert.equal(s.score.track, t);
  s.music('show');
  assert.equal(s.score.name, 'show', 'на открытии приёмник молчит');
  s.music('work');
  assert.equal(s.score.name, 'radio');
  s.loop('radio', 0);
  assert.equal(s.score.name, 'work');
  s.music(null);
  assert.equal(s.score.name, null);
  s.volume('music', 0);
  assert.equal(s.engine.volMusic.gain.value, 0);
});
test('реле считает секунды — музыка и комната затихают, звонок отпускает', async () => {
  const { s, go } = await scene(false, 'easel'),
    q = () => s.engine.quiet.v;
  s.unlock();
  await go(1);
  const open = q();
  for (let i = 0; i < 5; i++) {
    s.play('timerTick', { gain: 0.6 });
    await go(1);
    assert.ok(q() < open * 0.5, `секунда ${i + 1}`);
  }
  s.play('timerBell');
  await go(0.6);
  assert.equal(q(), open);
  s.play('timerTick');
  await go(2.5);
  assert.equal(q(), open, 'одинокий тик не глушит навсегда');
});
test('музыка: ровный ритм при редких кадрах, после зависания не вываливается кучей', async () => {
  const { s, ac } = await scene();
  s.unlock();
  await null;
  const log = starts(ac());
  s.life.update = () => {};
  s.music('show');
  const frame = dt => (s.update(dt), ac().go(dt));
  for (let i = 0; i < 12 * 20; i++) frame(1 / 12);
  assert.ok(log.length > 150, `нот ${log.length}`);
  assert.ok(
    log.every(q => q.at >= q.now),
    'нота в прошлом',
  );
  const n = log.length;
  ac().go(3);
  for (let i = 0; i < 3; i++) frame(1 / 30);
  assert.ok(log.length - n < 60, `после паузы сразу ${log.length - n}`);
});
test('удачи подряд звенят всё выше в тональности темы', async () => {
  const { s, go } = await scene();
  s.unlock();
  s.life.update = () => {};
  await go(0.1);
  const got = [],
    bed = s.bank.bed.bind(s.bank),
    shot = s.engine.shot.bind(s.engine);
  let base = 0;
  s.bank.bed = (ac, n) => (n.startsWith('i-') && (base = +n.split('-')[2]), bed(ac, n));
  s.engine.shot = (b, o) => (got.push(+(base + 12 * Math.log2(o.rate)).toFixed(3)), shot(b, o));
  for (let i = 0; i < 4; i++) {
    s.play('sparkle');
    await go(0.5);
  }
  assert.ok(got[0] === 74 && got[1] > got[0] && got[2] > got[1] && got[3] > got[2], got.join());
});
test('фон следует за камерой; в каждой позе что-то слышно', async () => {
  const { s, ctx, go } = await scene(false, 'loft'),
    k = n => s.loops.k(n, A.hearAt(ctx.rig.pose), ctx.env);
  s.unlock();
  await go(0.3);
  assert.deepEqual(['loft', 'lab'].map(k), [1, 0]);
  // так зовёт игра, когда мы в тёмной комнате
  ctx.rig.pose = 'dev';
  s.loop('loft', 0.12);
  s.loop('lab', 1);
  assert.ok(k('loft') < 0.05 && k('lab') === 1);
  s.loop('loft', 1);
  for (const p in A.POSES) {
    ctx.rig.pose = p;
    assert.ok(k('loft') + k('lab') > 0.5, p);
  }
});

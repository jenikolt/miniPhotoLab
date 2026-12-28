// Звук Парижа без браузера: файлы и лицензии, края, задержка, швы и громкость записей, партитуры, поведение тракта на поддельном Web Audio.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { fake, loud, open, peak, power, share, starts } from './audio-lib.mjs';
import { NOTE_LV, PACKS as CUTS } from '../tools/audio/cuts.mjs';
const { A, cook, decode, LOOPS, mix, MOODS, PEOPLE, scene, SOUNDS } = await open('paris'),
  at = p => new URL('../' + p, import.meta.url),
  CREDITS = JSON.parse(readFileSync(at('tools/audio/credits.json'), 'utf8')).files,
  LV = Object.fromEntries(CUTS.flatMap(p => Object.entries({ ...p.shots, ...p.beds }).map(([n, s]) => [n, s.lv]))),
  BEDS = Object.keys(A.PACKS.beds.takes),
  SHOTS = Object.keys(A.TAKES).filter(n => !BEDS.includes(n));
test('файлы на месте, лишних нет, вместе не больше трёх мегабайт', () => {
  const list = readdirSync(at('assets/audio/paris'))
    .filter(f => f.endsWith('.mp3'))
    .sort();
  assert.deepEqual(
    list,
    Object.keys(A.PACKS)
      .map(n => n + '.mp3')
      .sort(),
  );
  const size = list.reduce((s, f) => s + statSync(at('assets/audio/paris/' + f)).size, 0);
  assert.ok(size < 3e6, `${size} байт`);
});
test('память: раскодированные наборы не больше 40 МБ', () => {
  let n = 0;
  for (const p of Object.values(A.PACKS)) for (const l of Object.values(p.takes)) for (const t of l) n += t[1] * p.rate * 4;
  assert.ok(n < 40 * 2 ** 20, `${(n / 2 ** 20).toFixed(1)} МБ`);
});
test('у каждой записи есть автор, адрес и свободная лицензия, и она названа в ASSETS.md', () => {
  const doc = readFileSync(at('docs/ASSETS.md'), 'utf8'),
    used = new Set();
  for (const p of CUTS) {
    for (const s of Object.values(p.shots ?? {})) for (const t of s.takes) for (const c of Array.isArray(t[0]) ? t : [t]) used.add(c[0]);
    for (const b of Object.values(p.beds ?? {})) for (const id of b.ticks ? [b.ticks[0]] : b.mix.map(m => m[0])) used.add(id);
    for (const l of Object.values(p.notes ?? {})) for (const n of l) used.add(n.f);
  }
  assert.deepEqual([...used].sort(), Object.keys(CREDITS).sort());
  for (const [id, c] of Object.entries(CREDITS)) {
    assert.equal(c.license, 'CC0 1.0', id);
    for (const k of ['title', 'author', 'url', 'file']) assert.ok(c[k], `${id}: ${k}`);
    assert.ok(doc.includes(c.url), `${id}: нет в ASSETS.md`);
  }
});
test('у каждого имени контракта есть звук', () => {
  assert.ok(SOUNDS.length > 40);
  for (const n of SOUNDS) assert.ok(A.known(n), `нет звука ${n}`);
  for (const n of LOOPS) for (const l of A.LOOPS[n] ?? assert.fail(`нет петли ${n}`)) assert.ok(BEDS.includes(l.bed), l.bed);
  for (const g of A.GUESTS) assert.ok(A.TAKES[g.n], `нет гостя ${g.n}`);
  for (const [n, c] of Object.entries(A.CHIMES)) for (const [i, k] of c) assert.ok(Math.abs(A.nearest(i, k) - k) <= 4, `${n}: ${i} ${k}`);
});
test('метка находится в каждом наборе', () => {
  for (const n in A.PACKS) {
    const p = decode(n),
      m = A.mark(p) / p.sr;
    assert.ok(m > 0.09 && m < 0.2, `${n}: ${m}`);
  }
});
test('записи: без NaN, без щелчка на краях, громкость как задумана', () => {
  for (const n of SHOTS)
    for (let i = 0; i < A.TAKES[n]; i++) {
      const { d, sr } = cook(n, i),
        p = peak(d),
        lv = n.startsWith('i-') ? (LV[n] ?? NOTE_LV) : LV[n];
      assert.ok(d.every(Number.isFinite), `${n}: NaN`);
      assert.ok(p > 0.005 && p < 0.95, `${n}:${i}: пик ${p}`);
      assert.ok(Math.abs(d[0]) < p * 0.02 && Math.abs(d.at(-1)) < p * 0.01, `${n}:${i}: край ${d[0]} ${d.at(-1)}`);
      assert.ok(
        peak(d.subarray(-Math.round(sr * 0.01))) < p * 0.12,
        `${n}:${i}: хвост оборван ${peak(d.subarray(-Math.round(sr * 0.01))) / p}`,
      );
      assert.ok(Math.abs(loud(d, sr) - lv) < 1.5, `${n}:${i}: громкость ${loud(d, sr)} вместо ${lv}`);
    }
});
test('руки отвечают сразу: звук начинается не позже 20 мс', () => {
  const slow = new Set(['purr', 'carriage', 'wind', 'sparrows']),
    late = [];
  for (const p of ['first', 'hands', 'people', 'life'])
    for (const n in A.PACKS[p].takes) {
      if (slow.has(n)) continue;
      for (let i = 0; i < A.TAKES[n]; i++) {
        const { d, sr } = cook(n, i),
          th = peak(d) * 0.04,
          t = d.findIndex(x => Math.abs(x) > th) / sr;
        if (t > 0.02) late.push(`${n}:${i}: ${(t * 1000).toFixed(0)} мс`);
      }
    }
  assert.deepEqual(late, []);
});
test('волна бьёт в борт сразу: заметный удар за десятую секунды', () => {
  const late = [];
  for (const n of ['lapSoft', 'lapMid', 'lapHard', 'slosh'])
    for (let i = 0; i < A.TAKES[n]; i++) {
      const { d, sr } = cook(n, i),
        th = peak(d) * 0.25,
        t = d.findIndex(x => Math.abs(x) > th) / sr;
      if (t > 0.1) late.push(`${n}:${i}: ${(t * 1000).toFixed(0)} мс`);
    }
  assert.deepEqual(late, []);
});
test('варианты одного звука различаются', () => {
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
test('петли бесшовны и ровные', () => {
  for (const n of BEDS) {
    const { d, sr } = cook(n);
    assert.ok(peak(d) < 0.95, n);
    assert.ok(Math.abs(loud(d, sr, true) - LV[n]) < 1.5, `${n}: ${loud(d, sr, true)}`);
    // излом на стыке не больше обычного хода сигнала: сравниваем с тысячей мест внутри
    const L = d.length,
      bend = i => Math.abs(d[(i + 1) % L] - 2 * d[i % L] + d[(i - 1 + L) % L]),
      list = Array.from({ length: 2000 }, (_, i) => bend(Math.floor((i * L) / 2000) + 5)).sort((x, y) => x - y);
    assert.ok(Math.max(bend(0), bend(L - 1)) <= list[1990] * 1.5 + 1e-6, `${n}: шов ${bend(0)} ${list[1990]}`);
    // и громкость у стыка та же, что в середине (часы — удары, их не меряем)
    if (n === 'clock') continue;
    const w = Math.round(sr * 0.25),
      wrap = Float32Array.from({ length: 2 * w }, (_, i) => d[(L - w + i) % L]),
      k = loud(wrap, sr, true) - loud(d, sr, true);
    assert.ok(Math.abs(k) < 7, `${n}: у шва ${k.toFixed(1)} дБ`);
  }
});
test('громкость: важное слышно, частое не лезет, фон тише всего', () => {
  const all = Object.keys(CUTS.find(p => p.name === 'hands').shots).map(n => LV[n]);
  assert.equal(LV.press, Math.max(...all), 'пресс — самый весомый удар');
  for (const n of BEDS) assert.ok(LV[n] < (n === 'wash' ? -34 : -40), n);
  assert.ok(LV.click < LV.paper && LV.focusTick < LV.latch);
  assert.ok(LV.wash > LV.lamp + 5 && LV.lamp > LV.hush + 5, 'раствор > фонарь > тишина');
});
test('раствор: у петли нет своего ритма, плеск ведёт рука', () => {
  const { d, sr } = cook('wash'),
    w = Math.round(sr * 0.25),
    e = [];
  for (let i = 0; i + w < d.length; i += w) e.push(loud(d.subarray(i, i + w), sr, true));
  assert.ok(Math.max(...e) - Math.min(...e) < 14, `перепад ${Math.max(...e) - Math.min(...e)}`);
  // синус с периодом 2 с: скорость качания |cos|, накат после каждого прохода середины
  const run = (k, sec = 10) => {
    const hits = [],
      hand = new A.Hand((p, side, shake) => hits.push({ t, p, side, shake }));
    let t = 0;
    for (; t < sec; t += 1 / 60) hand.update(k(t), 1 / 60);
    return hits;
  };
  const slow = run(t => 0.5 * Math.abs(Math.cos((Math.PI * t) / 1))),
    fast = run(t => 0.95 * Math.abs(Math.cos((Math.PI * t) / 0.5)));
  assert.ok(slow.length >= 9 && slow.length <= 11, `медленно: ${slow.length}`);
  assert.ok(fast.length >= 18 && fast.length <= 22, `быстро: ${fast.length}`);
  assert.ok(fast[3].p > slow[3].p + 0.3);
  assert.ok(
    slow.every((h, i) => !i || h.side === -slow[i - 1].side),
    'волна ходит от борта к борту',
  );
  const flat = run(() => 0.5);
  assert.ok(flat.length >= 6 && flat.length <= 11, `ровная сила: ${flat.length}`);
  assert.equal(run(() => 0).length, 0);
  // как в игре: сглаженная скорость ровного качания — брызг нет; тряска — есть
  assert.ok(run(t => Math.min(1, 0.8 + 0.32 * Math.cos(6.2 * t))).every(h => !h.shake));
  assert.ok(run(() => 1).filter(h => h.shake).length > 10);
  // остановили: один тихий накат и тишина
  const stop = run(t => (t < 2 ? 0.5 : 0)).filter(h => h.t > 2.3);
  assert.ok(stop.length <= 1 && stop.every(h => h.p < 0.2), JSON.stringify(stop));
});
test('стекло звенит, пресс низкий, капля звонкая, часы бьют 75 раз в минуту', () => {
  assert.ok(share(cook('glassTap'), 1000, 12000) > 0.6);
  assert.ok(share(cook('press'), 40, 700) > 0.6, `пресс ${share(cook('press'), 40, 700)}`);
  assert.ok(share(cook('drip'), 400, 4000) > 0.6);
  const { d, sr } = cook('clock'),
    p = peak(d);
  for (let i = 0; i < 12; i++) {
    const from = Math.round(i * 0.8 * sr),
      hit = peak(d.subarray(from, from + 0.2 * sr)),
      rest = peak(d.subarray(from + 0.4 * sr, from + 0.8 * sr));
    assert.ok(hit > p * 0.3 && rest < hit * 0.4, `удар ${i}: ${hit} ${rest}`);
  }
});
// ——— голоса
test('люди: ни слова, один короткий звук изредка и по настроению', async () => {
  const { s, go } = await scene();
  s.unlock();
  await go(0.1);
  const say = (who, text, mood) => s.speaker.say(s.engine, s.bank, who, text, mood, null);
  for (const who of PEOPLE) {
    assert.ok(
      Object.keys(A.TAKES).some(n => n.startsWith(who + '-')),
      who,
    );
    for (const m of MOODS) {
      const got = new Set();
      let n = 0;
      for (let i = 0; i < 60; i++) {
        const r = say(who, 'Не торопитесь, свет никуда не денется.', m);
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
  // смешок в тексте слышен всегда, но не подряд
  s.speaker.time += 30;
  assert.equal(say('father', 'Ха-ха! Отлично.', 'calm'), 'father-laugh');
  assert.equal(say('father', 'Ха-ха!', 'calm'), null);
});
test('набор не загрузился — тишина без ошибок', async () => {
  const { s, go } = await scene(),
    bank = new A.Bank(async n => {
      if (n !== 'hands') throw new Error('404');
      return { d: new Float32Array(9), sr: 32000 };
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
  s.voice('emile', 'Ой!', 'laugh');
  for (const n of SOUNDS) s.play(n);
  for (const n of LOOPS) s.loop(n, 1);
  await go(1);
  assert.equal(s.engine.count, 0);
  assert.equal(s.engine.held, 0);
});
// ——— партитуры
test('тема: такты полные, сильная доля в аккорде', () => {
  for (const [name, s] of Object.entries(A.THEME)) {
    assert.equal(s.ch.length, 16, name);
    assert.equal(s.tune.length, 16, name);
    s.tune.forEach((bar, i) => {
      const ch = A.CH[s.ch[i]].map(n => n % 12);
      for (const q of bar) {
        assert.ok(q.at + q.len <= 3 + 1e-6, `${name}, такт ${i + 1}`);
        assert.ok(q.n >= 67 && q.n <= 84, `${name}, такт ${i + 1}: нота ${q.n}`);
      }
      if (bar.length) assert.ok(ch.includes(bar[0].n % 12), `${name}, такт ${i + 1}: сильная доля вне аккорда`);
    });
  }
});
test('ноты: инструмент записан, строй верный, сдвиг скорости невелик', () => {
  let r = 1;
  const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (const n of Object.keys(A.SONGS)) {
    const song = A.SONGS[n]();
    for (let b = 0; b < 160; b++)
      for (const h of song.bar(b, rnd)) {
        assert.ok(h.at >= 0 && h.at < song.beats && h.g > 0 && h.g <= 1, `${n} ${b} ${h.i} ${h.at}`);
        if (!A.DRUMS.has(h.i)) assert.ok(Math.abs(A.nearest(h.i, h.n) - h.n) <= 3.5, `${n}: ${h.i} ${h.n}`);
      }
  }
  // запись ноты звучит на своей высоте, до 15 центов; низ пианино слушаем по второй гармонике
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
      assert.ok(Math.abs(best) <= 15, `${k} ${n}: ${best} центов`);
    }
  }
});
test('проявка: одинокие ноты → тема → весь оркестр; назад тоже', () => {
  const at = k => {
      const song = A.SONGS.develop(),
        s = { n: 0, who: new Set(), tune: 0 };
      for (let b = 0; b < 16; b++)
        for (const h of song.bar(b, () => 0.5)) {
          if (h.g * A.layer(k, h.from) < 0.008) continue;
          s.n++;
          s.who.add(h.i);
          if (h.i === 'felt' && h.n >= 67 && h.len >= 3) s.tune++;
        }
      return s;
    },
    all = A.THEME.A.tune.flat().length,
    s = [0, 0.15, 0.3, 0.5, 0.7, 1].map(at);
  assert.ok(s[0].n >= 3 && s[0].n <= 5, `в темноте ${s[0].n} нот на 40 с`);
  assert.deepEqual([...s[0].who], ['felt']);
  for (let i = 1; i < s.length; i++) assert.ok(s[i].n > s[i - 1].n, s.map(x => x.n).join());
  assert.equal(s.at(-1).tune, all, 'в конце тема целиком');
  assert.ok(s.at(-1).who.has('strings') && s.at(-1).who.has('bells'));
  // громкость растёт без скачков; ход назад возвращает тишину
  const lv = [0, 0.25, 0.5, 0.75, 1].map(k => {
    const m = mix('develop', 40, () => k);
    assert.ok(peak(m.d) < 0.95, `пик ${peak(m.d)}`);
    return loud(m.d, m.sr, true);
  });
  for (let i = 1; i < lv.length; i++) assert.ok(lv[i] > lv[i - 1] + 0.4 && lv[i] < lv[i - 1] + 10, lv.map(x => x.toFixed(1)).join());
  const back = mix('develop', 60, t => (t < 25 ? 1 : 0)),
    e = (a, b) => loud(back.d.subarray(a * back.sr, b * back.sr), back.sr, true);
  assert.ok(e(35, 60) < e(5, 25) - 8, `${e(5, 25)} → ${e(35, 60)}`);
});
test('рабочая тема больше молчит, чем играет; вальс громче работы', () => {
  const m = mix('work', 240, () => 0),
    w = m.sr;
  let quiet = 0;
  for (let i = 0; i < 240; i++) if (peak(m.d.subarray(i * w, (i + 1) * w)) < 0.002) quiet++;
  assert.ok(quiet > 60 && quiet < 190, `тишины ${quiet} с из 240`);
  const f = mix('finale', 40, () => 0);
  assert.ok(peak(f.d) < 0.98);
  assert.ok(loud(f.d, f.sr, true) > loud(m.d, m.sr, true) + 4);
});

// ——— тракт на поддельном Web Audio
test('до первого касания контекста нет', async () => {
  const { s, go, ac } = await scene();
  s.play('cap');
  s.loop('liquid', 1);
  s.voice('perrin', 'Где крышка?');
  s.music('work');
  await go(1);
  assert.equal(ac(), null);
  s.unlock();
  assert.equal(ac().state, 'running');
});
test('в проверках (qa) звука нет и ничего не грузится', async () => {
  const { AC } = fake();
  let made = 0;
  globalThis.window = {
    AudioContext: class extends AC {
      constructor() {
        super();
        made++;
      }
    },
  };
  const s = new A.Sound({ events: new A.Emitter(), env: {}, quality: { mobile: false }, assets: { url: p => p }, qa: true }),
    left = s.bank.left;
  s.unlock();
  s.play('press');
  s.loop('liquid', 1);
  s.voice('perrin', 'Ау?');
  s.music('develop');
  s.volume('all', 0.5);
  s.mute(true);
  for (let i = 0; i < 30; i++) s.update(0.03);
  assert.equal(made, 0);
  assert.equal(s.bank.left, left);
});
test('голосов не больше 24, после тишины узлы отпущены', async () => {
  const { s, live, go, ac } = await scene();
  s.unlock();
  const base = live.size;
  await go(0.2);
  let most = 0,
    nodes = 0;
  await go(4, i => {
    for (let q = 0; q < 6; q++) s.play(SOUNDS[(i * 6 + q) % SOUNDS.length], { pos: { x: 1, y: 1, z: 0 } });
    for (const l of LOOPS) s.loop(l, 1);
    s.progress(1);
    if (i % 20 === 5) s.voice(PEOPLE[((i / 20) | 0) % 5], 'Ха-ха!', 'laugh');
    if (i === 5) s.music('develop');
    if (i === 60) s.music('finale');
    most = Math.max(most, s.engine.count + s.engine.held);
    nodes = Math.max(nodes, live.size);
  });
  assert.ok(most <= 25, `голосов ${most}`);
  assert.ok(nodes < 320, `узлов ${nodes}`);
  for (const l of LOOPS) s.loop(l, 0);
  s.music(null);
  // гости места заглядывают и без нас: на время проверки не зовём
  s.life.update = () => {};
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
  assert.equal(s.engine.master.gain.value, 0);
  assert.equal(ac().state, 'running', 'сначала угасание');
  await go(0.3);
  assert.equal(ac().state, 'suspended');
  s.play('press');
  s.voice('emile', 'Мама!');
  assert.equal(s.engine.count, 0);
  s.mute(false);
  assert.equal(ac().state, 'running');
  assert.equal(s.engine.master.gain.value, 1);
});
test('музыка: ровный ритм при редких кадрах, после зависания не вываливается кучей', async () => {
  const { s, ac } = await scene();
  s.unlock();
  await null;
  const log = starts(ac());
  s.life.update = () => {};
  s.music('finale');
  const frame = dt => (s.update(dt), ac().go(dt));
  for (let i = 0; i < 12 * 20; i++) frame(1 / 12);
  assert.ok(log.length > 140, `нот ${log.length}`);
  assert.ok(
    log.every(q => q.at >= q.now),
    'нота в прошлом',
  );
  const n = log.length;
  ac().go(3); // кадра не было три секунды
  for (let i = 0; i < 3; i++) frame(1 / 30);
  assert.ok(log.length - n < 40, `после паузы сразу ${log.length - n}`);
});
test('дорожки сменяются без разрыва, повтор той же ничего не перезапускает', async () => {
  const { s, go } = await scene();
  s.unlock();
  s.music('title');
  await go(2);
  const t = s.score.track;
  s.music('title');
  await go(0.1);
  assert.equal(s.score.track, t);
  s.music('develop');
  await go(0.2);
  assert.notEqual(s.score.track, t);
  assert.equal(s.score.tails.length, 1);
  await go(6);
  assert.equal(s.score.tails.length, 0);
});
test('удачи подряд звенит всё выше, после паузы — сначала', async () => {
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
  await go(5);
  s.play('sparkle');
  assert.equal(got[0], 79, 'соль: в тональности темы');
  assert.ok(got[1] > got[0] && got[2] > got[1] && got[3] > got[2], got.join());
  assert.equal(got[4], got[0]);
});
test('фон следует за камерой; просьба игры его убавляет, но не переносит', async () => {
  const { s, ctx, go } = await scene(false, 'studio'),
    k = n => s.loops.k(n, A.hearAt(ctx.rig.pose));
  s.unlock();
  await go(0.5);
  assert.deepEqual(['studio', 'lab', 'balcony'].map(k), [1, 0, 0]);
  s.loop('studio', 1);
  ctx.rig.pose = 'dev';
  assert.deepEqual(['studio', 'lab', 'balcony', 'stove'].map(k), [0, 1, 0, 0]);
  s.loop('lab', 0.4);
  assert.equal(k('lab'), 0.4);
  for (const p in A.POSES) {
    ctx.rig.pose = p;
    assert.ok(k('studio') + A.hearAt(p).lab + k('balcony') > 0.5, p);
  }
});
test('крышка снята — фон и музыка затихают до крышки или конца счёта', async () => {
  const { s, go } = await scene(false, 'shoot'),
    q = () => s.engine.quiet.v;
  s.unlock();
  await go(1);
  const open = q();
  s.play('cap');
  await go(0.2);
  assert.ok(q() < open * 0.5);
  for (let i = 0; i < 5; i++) {
    s.play('tick');
    await go(1);
    assert.ok(q() < open * 0.5, `секунда ${i + 1}`);
  }
  s.play('capOn');
  await go(0.2);
  assert.equal(q(), open);
  s.play('cap');
  await go(4);
  assert.equal(q(), open, 'забытая крышка не глушит навсегда');
});
test('кот мурлычет и мяукает, а не говорит', async () => {
  const { s, go } = await scene();
  s.unlock();
  await go(0.1);
  const log = [],
    shot = s.bank.shot.bind(s.bank);
  s.bank.shot = (ac, n) => (log.push(n), shot(ac, n));
  s.voice('cat', 'Мр-р.');
  s.voice('cat', 'Мяу!', 'cross');
  assert.deepEqual(log, ['purr', 'meow']);
  assert.equal(s.speaker.busy, 0);
});

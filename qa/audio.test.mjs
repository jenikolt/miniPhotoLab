// Звук без браузера: рецепты, края и громкость записей, характер ключевых звуков, голоса, партитуры, поведение тракта на поддельном Web Audio.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { A, cook, fake, LOOPS, median, mix, MOODS, peak, PEOPLE, pitch, power, scene, share, SOUNDS, starts } from './audio-lib.mjs';
test('у каждого имени контракта есть звук', () => {
  assert.ok(SOUNDS.length > 40);
  for (const n of SOUNDS) assert.ok(A.SHOTS[n], `нет звука ${n}`);
  for (const n of LOOPS) for (const l of A.LOOPS[n] ?? assert.fail(`нет петли ${n}`)) assert.ok(A.BEDS[l.bed], l.bed);
});
test('записи: без NaN, без щелчка на краях, громкость как задумана', () => {
  for (const [n, o] of Object.entries(A.SHOTS))
    for (let i = 0; i < (o.n ?? 1); i++) {
      const { d, sr } = cook(n, i),
        p = peak(d);
      assert.ok(d.every(Number.isFinite), `${n}: NaN`);
      assert.ok(p > 0.005 && p < 0.95, `${n}: пик ${p}`);
      assert.ok(Math.abs(d[0]) < p * 0.02 && Math.abs(d.at(-1)) < p * 0.002, `${n}: край ${d[0]} ${d.at(-1)}`);
      assert.ok(peak(d.subarray(-Math.round(sr * 0.01))) < p * 0.09, `${n}: хвост оборван`);
      assert.ok(Math.abs(A.loud(d, sr) - o.lv) < 2.5, `${n}: громкость ${A.loud(d, sr)}`);
    }
});
test('варианты одного звука различаются', () => {
  for (const [n, o] of Object.entries(A.SHOTS)) {
    if ((o.n ?? 1) < 2) continue;
    const a = cook(n, 0).d,
      b = cook(n, 1).d;
    let e = 0,
      q = 0;
    for (let i = 0; i < a.length; i++) {
      e += (a[i] - (b[i] ?? 0)) ** 2;
      q += a[i] ** 2;
    }
    assert.ok(e > q * 0.02, n);
  }
});
test('петли бесшовны и ровные', () => {
  for (const n of Object.keys(A.BEDS)) {
    const { d, sr } = cook(n),
      p = peak(d);
    assert.ok(d.every(Number.isFinite), n);
    // стык не заметнее обычного хода сигнала
    let step = 0;
    for (let i = 1; i < d.length; i++) step = Math.max(step, Math.abs(d[i] - d[i - 1]));
    assert.ok(Math.abs(d[0] - d.at(-1)) <= step, `${n}: шов`);
    assert.ok(p < 0.95, `${n}: пик ${p}`);
    const half = d.length >> 1,
      k = A.loud(d.subarray(0, half), sr, true) - A.loud(d.subarray(half), sr, true);
    assert.ok(Math.abs(k) < 2.5, `${n}: перекос ${k}`);
  }
});
test('имена петель и ударов не совпадают', () => {
  for (const n of Object.keys(A.BEDS)) assert.ok(!A.SHOTS[n], n);
});
test('громкость: важное слышно, частое не лезет, фон тише всего', () => {
  const l = n => A.SHOTS[n].lv,
    all = SOUNDS.map(l);
  assert.ok(l('press') === Math.max(...all), 'пресс — самый весомый удар');
  assert.ok(Math.max(...all) - Math.min(...all) <= 17);
  for (const n of ['click', 'focusTick', 'back']) assert.ok(l(n) < l('good') - 5, n);
  for (const n in A.BEDS) assert.ok(A.BEDS[n].lv < -35, n);
  assert.ok(A.BEDS.wash.lv > A.BEDS.lamp.lv + 5 && A.BEDS.lamp.lv > A.BEDS.hush.lv + 5, 'раствор > фонарь > тишина');
});
test('раствор: у петли нет своего ритма, плеск ведёт рука', () => {
  const { d, sr } = cook('wash'),
    w = Math.round(sr * 0.1),
    e = [];
  for (let i = 0; i + w < d.length; i += w) e.push(A.loud(d.subarray(i, i + w), sr, true));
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
test('стекло звенит выше фарфора, пресс низкий, капля короткая и звонкая', () => {
  assert.ok(share(cook('glassTap'), 1000, 12000) > 0.6);
  assert.ok(share(cook('press'), 40, 400) > 0.6);
  const { d, sr } = cook('drip');
  assert.ok(d.length / sr < 0.5 && share(cook('drip'), 400, 3000) > 0.6);
});
// ——— голоса
const speak = (who, text, mood = 'calm') => A.parse(text).map((w, i) => ({ w, ...A.utter(who, w, mood, 40 + i) })),
  heights = list =>
    list.flatMap(({ s }) => {
      const o = [];
      for (let at = 300; at + 1400 < s.d.length; at += 330) {
        const f = pitch(s, at);
        if (f) o.push(f);
      }
      return o;
    });
const TEXT = 'Мадам, прошу вас, не шевелитесь, сейчас вылетит птичка.';
test('слова: без NaN, края тихие, длина по тексту и не бесконечная', () => {
  assert.equal(PEOPLE.length, 5);
  const sec = t => speak('perrin', t).reduce((n, x) => n + x.s.d.length / x.s.sr + x.pause, 0);
  for (const who of PEOPLE)
    for (const m of MOODS)
      for (const { s } of speak(who, 'Ах! КТО погасил фонарь?', m)) {
        assert.ok(s.d.every(Number.isFinite), who);
        const p = peak(s.d);
        assert.ok(p > 0.01 && p < 0.9, `${who} ${m}: пик ${p}`);
        assert.ok(Math.abs(s.d[0]) < 1e-6 && Math.abs(s.d.at(-1)) < p * 0.01, who);
      }
  assert.ok(sec('Ага.') < 0.9 && sec('Ага.') < sec(TEXT));
  assert.ok(sec(TEXT.repeat(20)) < 5, `длинная реплика ${sec(TEXT.repeat(20))}`);
  for (const t of ['…', '?!', '14.03.2011', 'OK', 'ъ', '🙂']) assert.ok(speak('perrin', t).length, t);
});
test('пять голосов вровень по громкости и различимы', () => {
  const v = PEOPLE.map(who => {
    const l = speak(who, TEXT);
    const e = l.reduce((n, x) => n + 10 ** (A.loud(x.s.d, x.s.sr) / 10), 0) / l.length;
    const t = A.TIMBRES[who];
    return { who, f: median(heights(l)), lv: 10 * Math.log10(e), t };
  });
  for (const x of v) assert.ok(Math.abs(x.lv + 29) < 3.5, `${x.who}: ${x.lv}`);
  for (const a of v)
    for (const b of v) {
      if (a.who >= b.who) continue;
      // расстояние в «едва заметных» шагах: высота, голова, темп, придыхание, нос, яркость, размах
      const d = Math.hypot(
        (12 * Math.log2(a.f / b.f)) / 1.5,
        (a.t.size - b.t.size) / 0.05,
        (a.t.rate - b.t.rate) / 0.7,
        (a.t.breath - b.t.breath) / 0.1,
        (a.t.nasal - b.t.nasal) / 0.25,
        Math.log2(a.t.tilt / b.t.tilt) / 0.4,
        (a.t.range - b.t.range) / 2.5,
      );
      assert.ok(d > 2, `${a.who} и ${b.who} похожи: ${d.toFixed(2)}`);
    }
});
test('интонация: вопрос вверх, точка вниз; злость выше и громче, грусть ниже и медленнее', () => {
  for (const who of PEOPLE) {
    const end = t => {
        const h = heights(speak(who, t).slice(-1));
        return median(h.slice(-4)) / median(h.slice(0, 4));
      },
      q = end('Это вы сняли крышку?'),
      p = end('Это вы сняли крышку.');
    assert.ok(q > p * 1.08, `${who}: ${q} ${p}`);
  }
  const m = mood => {
    const l = speak('perrin', TEXT, mood);
    return {
      f: median(heights(l)),
      n: l.reduce((x, q) => x + q.s.d.length, 0),
      e: l.reduce((x, q) => x + A.loud(q.s.d, q.s.sr), 0) / l.length,
    };
  };
  const ok = m('calm'),
    bad = m('cross'),
    sad = m('sad');
  assert.ok(bad.f > ok.f * 1.05 && bad.e > ok.e + 1 && bad.n < ok.n, JSON.stringify([ok, bad]));
  assert.ok(sad.f < ok.f * 0.97 && sad.e < ok.e && sad.n > ok.n, JSON.stringify([ok, sad]));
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
        if (!A.DRUMS.has(h.i)) assert.ok(Math.abs(A.nearest(h.i, h.n) - h.n) <= 6, `${n}: ${h.i} ${h.n}`);
      }
  }
  // запись ноты звучит на своей высоте, до 15 центов
  for (const [k, i] of Object.entries(A.INST)) {
    if (A.DRUMS.has(k)) continue;
    for (const n of i.notes) {
      const { d, sr } = cook(A.keyOf(k, n)),
        f = A.hz(n);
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
    return A.loud(m.d, m.sr, true);
  });
  for (let i = 1; i < lv.length; i++) assert.ok(lv[i] > lv[i - 1] + 0.8 && lv[i] < lv[i - 1] + 10, lv.map(x => x.toFixed(1)).join());
  const back = mix('develop', 60, t => (t < 25 ? 1 : 0)),
    e = (a, b) => A.loud(back.d.subarray(a * back.sr, b * back.sr), back.sr, true);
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
  assert.ok(A.loud(f.d, f.sr, true) > A.loud(m.d, m.sr, true) + 4);
});

// ——— тракт на поддельном Web Audio
test('до первого касания контекста нет', async () => {
  const { s, go, ac } = scene();
  s.play('cap');
  s.loop('liquid', 1);
  s.voice('perrin', 'Где крышка?');
  s.music('work');
  await go(1);
  assert.equal(ac(), null);
  s.unlock();
  assert.equal(ac().state, 'running');
});
test('в проверках (qa) звука нет и ничего не печётся', async () => {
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
  const s = new A.Sound({ events: new A.Emitter(), env: {}, quality: { mobile: false }, qa: true }),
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
  const { s, live, go, ac } = scene();
  s.unlock();
  const base = live.size;
  await go(0.2);
  let most = 0,
    nodes = 0;
  await go(4, i => {
    for (let q = 0; q < 6; q++) s.play(SOUNDS[(i * 6 + q) % SOUNDS.length], { pos: { x: 1, y: 1, z: 0 } });
    for (const l of LOOPS) s.loop(l, 1);
    s.progress(1);
    if (i % 20 === 5) s.voice(PEOPLE[((i / 20) | 0) % 5], TEXT);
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
  const { s, on, go, ac } = scene();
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
  const { s, ac } = scene();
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
  const { s, go } = scene();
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
  const { s, go } = scene();
  s.unlock();
  s.life.update = () => {};
  await go(0.1);
  const got = [],
    shot = s.engine.shot.bind(s.engine);
  s.engine.shot = (b, o) => (got.push(o.rate), shot(b, o));
  for (let i = 0; i < 4; i++) {
    s.play('sparkle');
    await go(0.5);
  }
  await go(5);
  s.play('sparkle');
  assert.ok(got[1] > got[0] && got[2] > got[1] && got[3] > got[2], got.join());
  assert.equal(got[4], got[0]);
});
test('фон следует за камерой; просьба игры его убавляет, но не переносит', async () => {
  const { s, ctx, go } = scene(false, 'studio'),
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
  const { s, go } = scene(false, 'shoot'),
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
  const { s, go } = scene();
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

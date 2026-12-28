// Нью-Йорк: перезагрузка на каждом шаге, осмотр посреди дела, второй вариант, выставка, пластина из Парижа, сброс одного города.
// node qa/ny-play.mjs [--size=390x844 --touch] [--part=resume|show|plate] [--shots]
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { bundle, ROOT } from '../tools/bundle.mjs';
import { attach, slot } from '../tools/page.mjs';
const a = Object.fromEntries(process.argv.slice(2).map(s => (m => [m[1], m[2] || '1'])(s.match(/^--([^=]+)=?(.*)$/)))),
  [w, h] = (a.size ?? '1280x720').split('x').map(Number),
  built = await bundle({}),
  free = await slot();
let bad = 0;
const check = (n, ok, x = '') => (console.log(ok ? '✓' : '✗', n, x), ok || bad++),
  b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
async function part(name, fn) {
  if (a.part && a.part !== name) return;
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: !!a.touch, isMobile: !!a.touch }),
    p = await c.newPage(),
    errs = [];
  p.setDefaultTimeout(8000);
  p.on('pageerror', e => errs.push(e.stack?.slice(0, 400)));
  p.on('console', m => m.type() === 'error' && !/404/.test(m.text()) && errs.push(m.text().slice(0, 300)));
  await attach(p, built);
  const t = {
    p,
    live: sec => p.evaluate(async sec => {
      for (let i = 0; i < sec * 20; i++) {
        __lat.tick(1 / 20);
        if (i % 2 === 0) await new Promise(r => setTimeout(r));
      }
      await new Promise(r => setTimeout(r, 5));
    }, sec),
    async open(city = 'ny') {
      await p.goto(`http://qa.local/?qa&quality=0&city=${city}`);
      await p.waitForFunction(() => document.body.dataset.ready, null, { timeout: 60000 });
      await t.live(1);
    },
    at: () => p.evaluate(() => ({ title: document.querySelector('#body h2')?.textContent ?? '', line: document.querySelector('#body .line')?.textContent ?? '', body: document.querySelector('#panel').innerText, next: !!document.querySelector('#panel [data-next]:enabled'), hidden: document.querySelector('#panel').hidden, job: __game.job?.step ?? null, v: __game.job?.version ?? 0, dlg: document.querySelector('dialog h2')?.textContent ?? '' })),
    async until(f, what, max = 80) {
      for (let i = 0; i < max; i++) {
        const s = await t.at();
        if (f(s)) return s;
        await t.live(0.5);
      }
      await t.shot('lost');
      throw new Error(`${name}: не дождался: ${what}; сейчас ${JSON.stringify(await t.at())}`);
    },
    next: async () => (await p.locator('#panel [data-next]:enabled').first().press('Enter'), await t.live(0.6)),
    async hold(sec) {
      await p.evaluate(() => document.activeElement?.blur());
      await p.keyboard.down('Space');
      await t.live(sec);
      await p.keyboard.up('Space');
    },
    async shot(n) {
      if (!a.shots) return;
      mkdirSync(path.join(ROOT, 'qa/shots'), { recursive: true });
      await p.evaluate(() => __lat.step(1 / 30, 1));
      await p.screenshot({ path: path.join(ROOT, 'qa/shots', `nyp-${w}-${name}-${n}.png`) });
    },
    /** Пройти один шаг с клавиатуры. */
    act: {
      async pick() {
        for (let i = 0; i < 12 && !(await t.at()).next; i++) await p.locator('#foot .turn').nth(1).press('Enter');
        await t.next();
      },
      async frame() {
        await t.next();
        await t.until(s => s.title === 'Резкость', 'наводка');
        const win = p.locator('#panel .win');
        await win.focus();
        for (let i = 0; i < 80; i++) await p.keyboard.press('ArrowLeft');
        for (let i = 0; i < 160 && !(await p.locator('#panel .main[data-next]').count()); i++) await p.keyboard.press('ArrowRight');
        await t.next();
      },
      async strip() {
        for (let i = 0; i < 4 && !/Коснитесь/.test((await t.at()).line); i++) await t.hold(2.4);
        await t.until(s => /Коснитесь/.test(s.line), 'выбор полоски');
        for (let i = 1; i <= 5; i++) {
          await p.evaluate(() => document.activeElement?.blur());
          await p.keyboard.press('Digit' + i);
          if (await p.locator('#panel .main[data-next]:enabled').count()) break;
        }
        await t.next();
      },
      async filter() {
        await p.locator('#panel [data-pick]').press('Enter');
        await t.next();
      },
      async hand() {
        for (let i = 0; i < 12 && !(await t.at()).next; i++) await t.hold(2);
        await t.hold(2);
        await t.next();
      },
      async develop() {
        for (let i = 0; i < 30 && !(await p.locator('#panel .main[data-next]:enabled').count()); i++) await t.hold(1.5);
        await t.next();
        await t.until(s => /акрепител/.test(s.title), 'закрепитель');
        for (let i = 0; i < 30 && !(await t.at()).next; i++) await t.hold(1.5);
        await t.next();
        await t.until(s => s.title === 'При белом свете' && s.next, 'белый свет');
        await t.next();
      },
    },
  };
  try {
    await fn(t);
  } catch (e) {
    check(name + ': сбой', false, e.stack.slice(0, 600));
  }
  check(name + ': без ошибок в консоли', !errs.length, [...new Set(errs)].join('\n').slice(0, 900));
  await c.close();
}
const talk = async (t, step) => {
  for (let i = 0; i < 20; i++) {
    const s = await t.until(q => q.job === step && /Шаг/.test(q.body) || q.next, 'разговор');
    if (/Шаг/.test(s.body)) return;
    await t.next();
  }
};
await Promise.all([
  part('resume', async t => {
    const { p } = t;
    await t.open();
    await p.locator('#starts .main').press('Enter');
    await t.until(s => s.next, 'доска');
    await t.next();
    await talk(t, 'pick');
    for (const step of ['pick', 'frame', 'strip', 'filter', 'hand', 'develop', 'view']) {
      await t.until(s => s.job === step && !s.hidden && /Шаг/.test(s.body), step);
      await t.live(1);
      await t.open();
      const s0 = await p.locator('#starts .main').textContent();
      await p.locator('#starts .main').press('Enter');
      const s = await t.until(q => q.job && !q.hidden && /Шаг/.test(q.body), 'продолжение');
      check(`${step}: продолжение с того же шага`, /Продолжить/.test(s0) && s.job === step, s.job);
      await t.live(1);
      if (step === 'hand') {
        await t.hold(2);
        const was = await p.locator('.lightmap b').textContent();
        await p.keyboard.press('KeyH');
        await t.until(q => q.title === 'Лаборатория', 'осмотр');
        await t.live(2);
        await t.shot('away');
        await t.next();
        await t.until(q => /осталось света/.test(q.body), 'возврат');
        check('осмотр не теряет свет на листе', (await p.locator('.lightmap b').textContent()) === was, was);
      }
      if (step !== 'view') await t.act[step]();
      await t.shot(step);
    }
    await t.next();
    await t.live(1);
    await t.next();
    await t.live(1);
    await t.next();
    await t.live(1);
    await p.locator('#panel .link').press('Enter');
    await p.locator('#panel .row', { hasText: 'Выдержка' }).press('Enter');
    await t.until(s => s.job === 'strip' && s.v === 2, 'второй вариант');
    check('второй вариант с выдержки', true);
    await t.until(s => /у Мэй/.test(s.body), 'готовая у Мэй');
    await p.locator('#panel .ghost', { hasText: 'у Мэй' }).press('Enter');
    await t.until(s => /Коснитесь/.test(s.line), 'готовая полоска');
    await t.act.strip();
    await t.until(s => s.job === 'filter' && /Шаг/.test(s.body), 'фильтр');
    await t.live(2);
    await t.act.filter();
    await t.until(s => /осталось света/.test(s.body), 'руки');
    await t.act.hand();
    await t.until(s => s.title === 'Ванночки', 'ванночки');
    await t.act.develop();
    await t.until(s => s.job === 'view' && s.next, 'стена');
    for (let i = 0; i < 6 && !/Какой/.test((await t.at()).title); i++) await t.next(), await t.live(1.5);
    const s = await t.at();
    check('сравнение двух вариантов', /Какой оставить/.test(s.title), s.title);
    await t.shot('pair');
    await p.locator('.versions .pick').first().press('Enter');
    await t.until(q => !q.job && q.next, 'доска');
    check('на стене остался прежний лист', (await p.evaluate(() => __game.store.works().map(w => w.version).join())) === '1');
    check('шаги пройдены: полоску можно взять готовую', await p.evaluate(() => __game.store.learned().has('strip')));
  }),
  part('show', async t => {
    const { p } = t;
    await t.open();
    // три готовых снимка: печатает сама игра, без шагов
    await p.evaluate(async () => {
      const { k, newJob, light, store, photos } = __game,
        { frames } = await photos();
      let i = 0;
      for (const [order, roll] of [['club', 'club'], ['street', 'street'], ['free', 'city']]) {
        const f = frames[roll][0],
          j = newJob(order, f.id);
        j.crop.turned = f.h > f.w;
        await k.load(j);
        light(k, j);
        const r = k.photo.trial(j.sec, 5, __game.spots(f), 512);
        await store.addWork({ id: j.id, order, frame: f.id, crop: j.crop, sec: j.sec, need: j.need, filter: 5, strokes: [], uneven: 0, flash: 0, soft: 0, dev: 1, plain: r.stats, stats: r.stats, version: 1, wall: i++ }, r.pic);
        store.finish(order);
      }
    });
    await t.open();
    await p.locator('#starts .main').press('Enter');
    const s = await t.until(q => q.next, 'доска');
    check('доска зовёт открыть выставку', /3 |ткрыт/.test(s.body) && !(await p.locator('#panel [data-next]').getAttribute('disabled')));
    await t.shot('desk');
    await t.next();
    for (let i = 0; i < 12 && !(await t.at()).dlg; i++) {
      await t.until(q => q.next || q.dlg, 'слова гостей');
      if (i < 3) await t.live(1), await t.shot('walk' + i);
      if ((await t.at()).next) await t.next();
      await t.live(1);
    }
    const e = await t.until(q => q.dlg, 'итог');
    check('итог выставки', !!e.dlg, e.dlg);
    await t.shot('end');
    check('в итоге три снимка', (await p.locator('dialog figure').count()) === 3);
    await p.locator('dialog [data-next]').press('Enter');
    await t.until(q => q.next && !q.dlg, 'доска после выставки');
    await p.keyboard.press('KeyN');
    check('книжка открывается', /Записная/.test((await t.at()).dlg));
    await t.shot('book');
  }),
  part('plate', async t => {
    const { p } = t;
    // сохранение Парижа, каким его оставляет первая версия
    await t.open('paris');
    await p.evaluate(async () => {
      const c = document.createElement('canvas');
      c.width = 720;
      c.height = 1000;
      const g = c.getContext('2d');
      g.fillStyle = '#333';
      g.fillRect(0, 0, 720, 1000);
      g.fillStyle = '#bbb';
      g.beginPath();
      g.ellipse(360, 360, 90, 120, 0, 0, 7);
      g.fill();
      g.fillRect(220, 500, 280, 400);
      const blob = await new Promise(r => c.toBlob(r, 'image/webp', 0.9)),
        db = await new Promise((ok, no) => {
          const q = indexedDB.open('lat');
          q.onupgradeneeded = () => q.result.createObjectStore('plates');
          q.onsuccess = () => ok(q.result);
          q.onerror = () => no(q.error);
        });
      await new Promise(r => {
        const x = db.transaction('plates', 'readwrite');
        x.objectStore('plates').put(blob, 'w1');
        x.oncomplete = r;
      });
      db.close();
      localStorage.setItem('lat:game-works', JSON.stringify([{ id: 'w1', order: 'singer', who: ['clemence'], process: { dev: 1, uneven: 0 } }]));
      localStorage.setItem('lat:game-boxed', '"w1"');
    });
    const paris = await p.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([k]) => /^lat:game/.test(k)).sort()));
    await t.open();
    await p.evaluate(() => __game.store.finish('club'));
    await p.evaluate(() => __game.store.finish('street'));
    await p.locator('#starts .main').press('Enter');
    const s = await t.until(q => q.next, 'доска');
    check('пластина из Парижа ждёт на доске', /ластин/.test(await p.locator('#panel [data-next]').textContent()), await p.locator('#panel [data-next]').textContent());
    void s;
    await t.next();
    await talk(t, 'frame');
    await t.shot('frame');
    for (const step of ['frame', 'strip', 'filter', 'hand', 'develop']) {
      await t.until(q => q.job === step && /Шаг/.test(q.body), step);
      await t.live(1);
      await t.act[step]();
    }
    await t.until(q => q.job === 'view' && q.next, 'стена');
    await t.shot('wall');
    for (let i = 0; i < 6 && !/Оставить|на стене/i.test((await t.at()).body.split('\n').slice(-2).join()); i++) await t.next(), await t.live(1);
    await t.next();
    await t.until(q => !q.job && q.next, 'доска');
    check('отпечаток 1896 года на стене', (await p.evaluate(() => __game.store.works()[0]?.order)) === 'plate96');
    check('сохранение Парижа не тронуто', (await p.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([k]) => /^lat:game/.test(k)).sort()))) === paris);
    await p.evaluate(() => __game.store.wipe());
    check('сброс Нью-Йорка оставляет Париж', (await p.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([k]) => /^lat:game/.test(k)).sort()))) === paris && (await p.evaluate(() => __game.store.works().length)) === 0);
  }),
]);
await b.close();
free();
process.exitCode = bad ? 1 : 0;

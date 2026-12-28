// Заказ целиком с клавиатуры, с перезагрузкой страницы в начале каждого шага; осмотр ателье посреди дела, меню, книжка, сброс.
// node qa/play.mjs [--size=390x844 --touch] [--part=resume|menu] [--shots] [--log]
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
const errs = [],
  check = (n, ok, x = '') => (console.log(ok ? '✓' : '✗', n, x), ok || bad++),
  b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
try {
  const p = await b.newPage({ viewport: { width: w, height: h }, hasTouch: !!a.touch, isMobile: !!a.touch });
  p.setDefaultTimeout(8000);
  p.on('pageerror', e => errs.push(e.stack?.slice(0, 400)));
  p.on('console', m => m.type() === 'error' && !/404/.test(m.text()) && errs.push(m.text().slice(0, 300)));
  await attach(p, built);
  const open = async () => {
    await p.goto('http://qa.local/?qa&quality=0&city=paris');
    await p.waitForFunction(() => document.body.dataset.ready, null, { timeout: 60000 });
    await live(1);
  };
  const live = sec =>
    p.evaluate(async sec => {
      for (let i = 0; i < sec * 20; i++) {
        __lat.tick(1 / 20);
        if (i % 2 === 0) await new Promise(r => setTimeout(r));
      }
      await new Promise(r => setTimeout(r, 5));
    }, sec);
  const shot = async n => {
    if (!a.shots) return;
    mkdirSync(path.join(ROOT, 'qa/shots'), { recursive: true });
    await p.evaluate(() => __lat.step(1 / 30, 1));
    await p.screenshot({ path: path.join(ROOT, 'qa/shots', `play-${w}-${n}.png`) });
  };
  const at = () =>
      p.evaluate(() => ({
        title: document.querySelector('#body h2')?.textContent ?? '',
        line: document.querySelector('#body .line')?.textContent ?? '',
        next: !!document.querySelector('#panel [data-next]:enabled'),
        hidden: document.querySelector('#panel').hidden,
        job: __game.job?.step ?? null,
      })),
    until = async (f, what, max = 80) => {
      for (let i = 0; i < max; i++) {
        const s = await at();
        if (f(s)) return s;
        await live(0.5);
      }
      const s = await at();
      await shot('lost');
      throw new Error(`не дождался: ${what}; сейчас ${JSON.stringify(s)}`);
    },
    next = async () => {
      await p.locator('#panel [data-next]:enabled').first().press('Enter');
      await live(0.6);
    },
    hold = async sec => {
      await p.evaluate(() => document.activeElement?.blur());
      await p.keyboard.down('Space');
      await live(sec);
      await p.keyboard.up('Space');
    },
    // кот дома всегда: виден в осмотре и отзывается на касание
    cat = async (where, n) => {
      await live(2.5);
      const c = await p.evaluate(() => {
        const { k } = __game,
          b = k.people.nap.body,
          v = b.getWorldPosition(k.ctx.camera.position.clone()).project(k.ctx.camera);
        return { at: k.people.nap.at, x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight };
      });
      await shot('cat-' + n);
      check(`кот на месте: ${where}`, c.at === where && c.x > 8 && c.x < w - 8 && c.y > 0 && c.y < h, JSON.stringify(c));
      await (a.touch ? p.touchscreen.tap(c.x, c.y) : p.mouse.click(c.x, c.y));
      await live(0.3);
      check('кот отзывается', /Магний|Приоткрыл|Клиенты потом|На лежанке/.test(await p.evaluate(() => document.body.innerText)));
    },
    ready = s => !s.hidden && s.next;
  await open();
  if (a.part !== 'menu') {
    await p.locator('#starts .main').press('Enter');
    await until(ready, 'стол');
    await next();
    for (let i = 0; i < 9; i++) {
      const s = await until(q => ready(q) || q.job === 'light' && !q.hidden && /штор/.test(q.line), 'разговор');
      if (/штор/i.test(s.line)) break;
      await next();
    }
    const steps = ['light', 'focus', 'expose', 'develop', 'fix', 'print', 'tone', 'mount'];
    let i = 0;
    const act = {
      async light() {
        for (const [n, k] of [[0, 14], [1, 26]]) {
          await p.locator('#panel .win').nth(n).focus();
          for (let q = 0; q < k; q++) await p.keyboard.press('ArrowRight');
        }
        await live(1);
        await next();
      },
      async focus() {
        const win = p.locator('#panel .win');
        await win.focus();
        // по всей шкале слева направо, пока глаза не станут резкими
        for (let q = 0; q < 50; q++) await p.keyboard.press('ArrowLeft');
        for (let q = 0; q < 50; q++) {
          await p.keyboard.press('ArrowRight');
          await live(0.1);
          if (/резкие/.test((await at()).line)) break;
        }
        await next();
      },
      async expose() {
        await until(s => /Снимите|Снимайте/.test(s.line), 'модель замерла');
        await p.evaluate(() => document.activeElement?.blur());
        await p.keyboard.press('Space');
        await until(s => /Пора|пора/.test(s.line), 'выдержка');
        await p.keyboard.press('Space');
      },
      async develop() {
        for (let q = 0; q < 40 && !/ынимайте/.test((await at()).line); q++) await hold(1.5);
        await next();
      },
      async fix() {
        for (let q = 0; q < 30 && !(await at()).next; q++) await hold(1.5);
        await next();
        await until(s => s.title === 'Негатив' && s.next, 'негатив на просвет');
        await shot('negative');
        await p.locator('#foot button', { hasText: 'Печатать' }).press('Enter');
      },
      async print() {
        await next();
        await until(s => /темнеет|Облако/.test(s.line), 'печать пошла');
        for (let q = 0; q < 60 && !/ынимайте лист|готов/.test((await at()).line); q++) await live(0.7);
        await hold(1);
        await next();
      },
      async tone() {
        for (let n = 0; n < 3; n++) {
          for (let q = 0; q < 40 && !/чистая|Сливовый|Готово/.test((await at()).line); q++) await hold(1);
          await next();
          await live(2);
        }
      },
      async mount() {
        await next();
        await until(s => /рычаг/.test(s.line), 'пресс');
        await hold(2);
      },
    };
    while (i < steps.length) {
      const step = steps[i];
      await until(s => s.job === step && !s.hidden, step);
      await live(1);
      if (step === 'develop' || step === 'light' || step === 'print' || step === 'mount' || step === 'tone' || step === 'fix') {
        // закрыли вкладку и вернулись
        await open();
        check(`${step}: есть «Продолжить»`, /Продолжить/.test(await p.locator('#starts .main').textContent()));
        await p.locator('#starts .main').press('Enter');
        const s = await until(q => q.job && !q.hidden, 'продолжение');
        check(`${step}: продолжение с того же шага`, s.job === step, s.job);
        await live(1);
      }
      if (step === 'light') {
        // клиентка на стуле, кот на лежанке
        await p.keyboard.press('KeyH');
        await until(s => s.title === 'Ателье', 'осмотр');
        await cat('bed', 'bed');
        await next();
        await until(s => s.title === 'Свет', 'возврат к свету');
        await live(2);
      }
      if (step === 'develop') {
        // отойти посреди дела и вернуться
        await hold(2);
        const was = (await at()).title;
        await p.keyboard.press('KeyH');
        await until(s => s.title === 'Ателье', 'осмотр');
        await shot('away');
        await live(1);
        await next();
        check('осмотр ателье не теряет дело', (await until(s => s.title === was, 'возврат')).title === was);
      }
      if (a.log) console.log(step, JSON.stringify(await at()));
      await act[step]();
      await shot(step);
      i++;
    }
    const v = await until(s => /(Не вышло|Сносно|Хорошая|Прекрасная)/.test(s.title), 'ответ заказчика');
    await live(1);
    await shot('verdict');
    check('ответ заказчика', /(Хорошая|Прекрасная)/.test(v.title), `${v.title}: ${v.line}`);
    await next();
    await until(s => s.next && !s.job, 'стол заказов');
    check('работа в альбоме', (await p.evaluate(() => __game.store.works().length)) === 1);
  }
  if (a.part !== 'resume') {
    if (a.part === 'menu') {
      await p.locator('#starts .main').click();
      await until(ready, 'стол');
    }
    await p.keyboard.press('KeyH');
    await until(s => s.title === 'Ателье', 'осмотр');
    await cat('chair', 'chair');
    await next();
    await live(2);
    await p.locator('[aria-label="Записная книжка"]').click();
    check('книжка открывается', (await p.locator('dialog h2').first().textContent()) === 'Записная книжка');
    await live(0.3);
    await shot('book');
    await p.keyboard.press('Escape');
    await p.locator('[aria-label="Меню"]').click();
    await p.locator('dialog label', { hasText: 'левую' }).locator('input').click();
    check('левая рука', await p.evaluate(() => document.body.classList.contains('lefty')));
    await shot('menu');
    await p.locator('dialog .link').click();
    await p.locator('dialog .link').click();
    await p.waitForFunction(() => document.body.dataset.ready && !document.body.classList.contains('started'), null, { timeout: 60000 });
    check('сброс стирает всё', await p.evaluate(() => !__game.store.works().length && !__game.store.job()));
  }
} catch (e) {
  check('сбой', false, e.message.slice(0, 500));
} finally {
  check('без ошибок в консоли', !errs.length, [...new Set(errs)].join('\n'));
  await b.close();
  free();
}
process.exitCode = bad ? 1 : 0;

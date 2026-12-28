// Новичок: видит только экран. Читает строку панели, жмёт предложенную кнопку ([data-next]), повторяет жест руки-подсказки, двигает шкалы.
// Проходит заказы подряд до эпилога 1948 года. Функции игры не зовёт.
// node qa/novice.mjs [--size=390x844 --touch] [--orders=3] [--shots] [--log] [--quality=1]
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
try {
  const p = await b.newPage({ viewport: { width: w, height: h }, hasTouch: !!a.touch, isMobile: !!a.touch }),
    errs = [];
  p.setDefaultTimeout(8000);
  p.on('pageerror', e => errs.push(e.stack?.slice(0, 400)));
  p.on('console', m => m.type() === 'error' && !/404/.test(m.text()) && errs.push(m.text().slice(0, 300)));
  await attach(p, built);
  await p.goto(`http://qa.local/?qa&quality=${a.quality ?? 1}&city=paris`);
  await p.waitForFunction(() => document.body.dataset.ready, null, { timeout: 60000 });
  let clock = 0;
  const live = sec => (
    (clock += sec),
    p.evaluate(async sec => {
      for (let i = 0; i < sec * 20; i++) {
        __lat.tick(1 / 20);
        if (i % 2 === 0) await new Promise(r => setTimeout(r));
      }
      await new Promise(r => setTimeout(r));
    }, sec)
  );
  let pic = 0;
  const shot = async n => {
    if (!a.shots) return;
    mkdirSync(path.join(ROOT, 'qa/shots'), { recursive: true });
    await p.evaluate(() => __lat.step(1 / 30, 1));
    await p.screenshot({ path: path.join(ROOT, 'qa/shots', `nov-${w}-${String(pic++).padStart(2, '0')}-${n}.png`) });
  };
  const look = () =>
    p.evaluate(() => {
      const vis = e => {
          if (!e) return null;
          e.scrollIntoView({ block: 'nearest' });
          const r = e.getBoundingClientRect(),
            x = r.x + r.width / 2,
            y = r.y + r.height / 2,
            top = document.elementFromPoint(x, y);
          return r.width && !e.disabled && top && (top === e || e.contains(top)) ? { x, y, w: r.width, text: e.textContent.trim().slice(0, 50) } : null;
        },
        q = s => document.querySelector(s),
        dlg = q('dialog'),
        root = dlg ? 'dialog' : document.body.classList.contains('started') ? '#panel' : '#starts',
        hint = q('#hint'),
        m = new DOMMatrix(getComputedStyle(hint).transform);
      return {
        dlg: dlg?.querySelector('h2')?.textContent,
        hidden: root === '#panel' && q('#panel').hidden,
        title: q('#body h2')?.textContent ?? '',
        line: q('#body .line')?.textContent ?? '',
        count: q('.count')?.textContent ?? '',
        next: vis(q(root + ' [data-next]')),
        ghost: [...document.querySelectorAll('#panel #foot .ghost')].map(vis).filter(Boolean),
        scales: [...document.querySelectorAll('#panel .scale .win')].map(vis),
        hint: hint.hidden ? null : { k: hint.dataset.kind, x: m.e, y: m.f },
        free: { ...__lat.stage.free },
      };
    });
  const tap = async q => (a.touch ? p.touchscreen.tap(q.x, q.y) : p.mouse.click(q.x, q.y));
  /** Провести от точки: ход пальца растянут во времени сцены. */
  const drag = async (q, dx, dy, sec = 0.4, hold = 0) => {
    await p.mouse.move(q.x, q.y);
    await p.mouse.down();
    for (let i = 1; i <= 8; i++) {
      await p.mouse.move(q.x + (dx * i) / 8, q.y + (dy * i) / 8);
      await live(sec / 8);
    }
    if (hold) await live(hold);
    await p.mouse.up();
  };
  const swing = async q => {
    await p.mouse.move(q.x, q.y);
    await p.mouse.down();
    for (let i = 0; i < 24; i++) {
      await p.mouse.move(q.x + Math.sin(i / 2.4) * Math.min(90, w * 0.2), q.y);
      await live(0.1);
    }
    await p.mouse.up();
  };
  const cur = [], w2 = q => q.w;
  let sameId = '';
  let idle = 0, dir = 1, off = 9, was = '', stay = 0, orders = 0, ended = '', t0 = 0;
  const steps = [], grades = [];
  for (let n = 0; n < 900 && !ended; n++) {
    const o = await look();
    if (o.dlg) {
      // эпилог: окно без крестика и с кнопкой
      ended = o.dlg;
      await shot('epilogue');
      break;
    }
    const id = o.title + '|' + o.line;
    if (id !== sameId) stay = 0;
    sameId = id;
    if (o.title !== was) {
      if (a.log && was) console.log('   ', was, (clock - t0).toFixed(0) + ' с');
      t0 = clock;
      was = o.title;
      steps.push(o.title);
      stay = 0;
      if (o.title) await shot(o.title.replace(/[^а-яёa-z]/gi, '').slice(0, 14));
    } else stay++;
    if (a.log) console.log(n, id, o.next?.text ?? '-', o.hint?.k ?? '');
    if (stay > 60) {
      await shot('stuck');
      check('не застрял', false, id);
      break;
    }
    if (o.hidden || (!o.next && !o.hint && !o.scales.length && !/ачай|тает|пятно|уходит|снимок светлеет/i.test(o.line))) {
      if (++idle > 60) {
        await shot('idle');
        check('игра предлагает дело', false, id);
        break;
      }
      await live(0.6);
      continue;
    }
    idle = 0;
    const mid = { x: o.free.x + o.free.w / 2, y: o.free.y + o.free.h / 2 },
      L = o.line;
    if (/(Не вышло|Сносно|Хорошая|Прекрасная)/.test(o.title)) {
      grades.push(`${o.title}: ${L}`);
      orders++;
      console.log(`   заказ ${orders}, ${clock.toFixed(0)} с сцены —`, o.title, '—', L);
      await tap(o.next);
      await live(1);
      was = '';
      continue;
    }
    if (o.scales.length === 2) {
      // шторы: понемногу правее, пока игра не скажет, что хватит
      const open = async i => {
        cur[i] = Math.min(0.42, (cur[i] ?? -0.2) + 0.12);
        await drag(o.scales[i], w2(o.scales[i]) * cur[i], 0);
      };
      if (/Темно|темноват/.test(L) || !o.next) await open(n % 2);
      else if (/боковую/.test(L)) await open(1);
      else if (/верх/.test(L)) await open(0);
      else {
        await shot('light-ok');
        await tap(o.next);
      }
      await live(0.8);
      continue;
    }
    if (o.scales.length === 1) {
      // наводка: стало хуже — в другую сторону
      const k = /расплыл/.test(L) ? 3 : /уже видно/.test(L) ? 2 : /Почти/.test(L) ? 1 : /резкие/.test(L) ? 0 : 4;
      if (k === 0) {
        await shot('sharp');
        await tap(o.next);
        await live(1);
        continue;
      }
      if (k > off || (k === off && stay % 9 === 8)) dir = -dir;
      off = k;
      await drag(o.scales[0], dir * (k === 1 ? 10 : k === 3 ? 60 : 26), 0, 0.2);
      await live(0.2);
      continue;
    }
    if (o.count) {
      if (/вертится|Не сидится/.test(L)) {
        if (o.ghost[0] && stay > 3) await tap(o.ghost[0]);
        await live(0.3);
      } else if (/Снимайте|Снимите|Пора|пора|Закрывайте/.test(L) && o.next) {
        await tap(o.next);
        await live(0.3);
      } else await live(0.25);
      continue;
    }
    if (/рычаг/.test(L)) {
      await drag(o.hint ?? mid, 0, 150);
      await live(1);
      continue;
    }
    if (/акройте/.test(L) && o.ghost[0]) {
      await tap(o.ghost[0]);
      await live(1);
      continue;
    }
    if (/Загляните/.test(L) || o.hint?.k === 'pull') {
      // заглянуть кнопкой: пока рамка открыта, видно и лист, и совет
      if (o.ghost[0] && n % 2) await tap(o.ghost[0]);
      else await drag({ x: mid.x, y: mid.y + 60 }, 0, -140, 0.5, 0.8);
      await live(0.7);
      const s = await look();
      if (/вынимайте/i.test(s.line)) {
        await shot('peek');
        await tap(s.next);
      } else if (/акройте/.test(s.line) && s.ghost[0]) await tap(s.ghost[0]);
      await live(0.5);
      continue;
    }
    if (o.next && /ынимайте|Переложите|Готово|чистое|вынимать|чернеет|сошла/.test(L)) {
      await shot('ready');
      await tap(o.next);
      await live(1);
      continue;
    }
    if (/ачай|тает|пятно|уходит|ветлеет|коричнев|стоит на месте|Проступает|фонар|Опустите/i.test(L) || o.hint?.k === 'swing') {
      if (/Опустите/.test(L) && o.ghost[0]) await tap(o.ghost[0]);
      else await swing(o.hint ?? mid);
      if (stay === 3) await shot('mid');
      continue;
    }
    if (/Лист темнеет|Облако|рано/.test(L)) {
      await live(1);
      continue;
    }
    if (o.next) await tap(o.next);
    await live(0.9);
  }
  if (a.log) console.log(steps.join(' → '));
  check(`${w}×${h}: новичок дошёл до 1948 года`, !!ended, `${ended || 'не дошёл'}, заказов ${orders}, ${(clock / 60).toFixed(1)} мин сцены`);
  check('снимки новичка приняты', grades.length >= 3 && !grades.some(g => /^Не вышло/.test(g)));
  if (ended) {
    await tap((await look()).next);
    await live(2);
    check('после эпилога снова стол заказов', !(await look()).hidden && !(await look()).dlg);
  }
  check('без ошибок в консоли', !errs.length, [...new Set(errs)].join('\n'));
} catch (e) {
  check('сбой', false, e.stack.slice(0, 700));
} finally {
  await b.close();
  free();
}
process.exitCode = bad ? 1 : 0;

// Новичок: делает только то, что игра сейчас явно предлагает, и доходит до конца. Настоящие касания, без вызова функций игры.
// Предложение — это рука в сцене (#hint), варианты ответа, кнопка следующего шага ([data-next]) или красная метка (.spot.mark).
// node qa/novice.mjs --part=lunch|clean [--size=390x844 --touch] [--shots=14] [--seed=N] [--log]
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { bundle, ROOT } from '../tools/bundle.mjs';
import { attach, slot } from '../tools/page.mjs';
const a = Object.fromEntries(process.argv.slice(2).map(s => (m => [m[1], m[2] || '1'])(s.match(/^--([^=]+)=?(.*)$/)))),
  [w, h] = (a.size ?? '1280x720').split('x').map(Number),
  part = a.part ?? 'lunch',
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
  p.on('console', m => m.type() === 'error' && errs.push(m.text().slice(0, 300)));
  await attach(p, built);
  await p.goto('http://qa.local/?qa&quality=1' + (a.seed ? '&seed=' + a.seed : ''));
  await p.waitForFunction(() => document.body.dataset.ready, null, { timeout: 60000 });
  const live = sec =>
    p.evaluate(async sec => {
      for (let i = 0; i < sec * 20; i++) {
        __lat.tick(1 / 20);
        if (i % 2 === 0) await new Promise(r => setTimeout(r));
      }
      __lat.step(1 / 30, 1);
    }, sec);
  const shot = async n => {
    if (!a.shots) return;
    mkdirSync(path.join(ROOT, 'qa/shots'), { recursive: true });
    await p.screenshot({ path: path.join(ROOT, 'qa/shots', `novice-${part}-${w}${a.seed ? '-s' + a.seed : ''}-${n}.png`) });
  };
  const tap = async (x, y) => (a.touch ? p.touchscreen.tap(x, y) : p.mouse.click(x, y));
  await live(1);
  await shot('00');
  {
    const at = await p.locator(part === 'clean' ? '#starts .ghost' : '#starts .main').boundingBox();
    await tap(at.x + at.width / 2, at.y + at.height / 2);
  }
  let idle = 0,
    n = 0,
    same = '',
    again = 0,
    worst = 0,
    step = 0;
  const seen = [];
  while (n < 420 && idle < 80) {
    await live(0.7);
    const o = await p.evaluate(n => {
      const box = (e, k) => {
          const r = e.getBoundingClientRect(),
            x = r.x + r.width / 2,
            y = r.y + r.height / 2,
            top = document.elementFromPoint(x, y);
          return r.width && top && (top === e || e.contains(top)) ? { k, x, y, text: e.textContent.trim().slice(0, 60) } : null;
        },
        title = document.querySelector('#body h2')?.textContent ?? '';
      if (document.querySelector('dialog')) return { k: 'end' };
      if (document.body.classList.contains('busy')) return null;
      const hint = document.querySelector('#hint'),
        answers = [...document.querySelectorAll('#panel.ask #body .row:enabled')],
        next = document.querySelector('#panel [data-next]:enabled'),
        mark = document.querySelector('.spot.mark:not([hidden])');
      if (answers.length) {
        const e = answers[n % answers.length];
        e.scrollIntoView({ block: 'nearest' });
        return box(e, 'answer');
      }
      if (hint && !hint.hidden && hint.dataset.kind !== 'here') {
        const m = new DOMMatrix(getComputedStyle(hint).transform);
        const top = document.elementFromPoint(m.e, m.f);
        return { k: hint.dataset.kind, x: m.e, y: m.f, text: title, over: top?.id !== 'scene' && (top?.id || top?.className) };
      }
      // метка на сцене и кнопка ведут в одно место: пробуем то одно, то другое
      const m = mark && box(mark, 'mark'),
        q = next && (next.scrollIntoView({ block: 'nearest' }), box(next, 'next'));
      return n % 3 === 2 ? m || q : q || m;
    }, n);
    if (!o) {
      idle++;
      continue;
    }
    if (o.k === 'end') break;
    idle = 0;
    n++;
    const id = [o.k, o.text, Math.round(o.x / 6), Math.round(o.y / 6)].join();
    again = id === same ? again + 1 : 0;
    worst = Math.max(worst, again);
    same = id;
    if (a.log) console.log(n, o.k, o.text, Math.round(o.x), Math.round(o.y), o.over || '');
    if (seen.at(-1) !== o.k + o.text) {
      seen.push(o.k + o.text);
      if (step++ < +(a.shots ?? 0)) await shot(String(step).padStart(2, '0'));
    }
    if (again > 9) {
      await shot('stuck');
      check('не застрял', false, id);
      break;
    }
    if (o.k === 'rub' || o.k === 'pump') {
      // ведём по пятну; если с прошлого раза не всё стёрлось, шире
      const r = 26 + (again % 5) * 16;
      await p.mouse.move(o.x, o.y);
      await p.mouse.down();
      for (let i = 0; i < 46; i++) await p.mouse.move(o.x + (o.k === 'pump' ? 0 : i % 2 ? r : -r), o.y + (o.k === 'pump' ? (i % 2 ? 34 : -14) : ((i % 23) / 11 - 1) * r * 0.8));
      await p.mouse.up();
    } else await tap(o.x, o.y);
  }
  const end = await p.locator('dialog h2').first().textContent({ timeout: 2000 }).catch(() => '');
  if (!end) {
    await shot('lost');
    console.log(
      '  ',
      await p.evaluate(() => {
        const c = __game.clean(),
          l = __game.lunch(),
          h = document.querySelector('#hint');
        return JSON.stringify({ pose: __lat.rig.pose, hint: [h.hidden, h.dataset.kind, h.style.transform], ...(c && { busy: c.busy, bag: c.bag, lull: c.lull, job: c.plan.job && [c.plan.job.k, c.plan.job.ref?.at.toArray(), c.plan.job.ref?.m.zone, c.plan.job.ref?.left] }), ...(l && { busy: l.busy, tip: l.tip, sel: l.sel }) });
      }),
    );
  }
  check(`${part} ${w}×${h}: новичок дошёл до конца`, !!end && end !== 'Меню', `${end || 'застрял'}, нажатий ${n}, повторов подряд до ${worst}`);
  await shot('end');
  check('без ошибок в консоли', !errs.length, [...new Set(errs)].join('\n'));
} catch (e) {
  check('сбой', false, e.message.slice(0, 500));
} finally {
  await b.close();
  free();
}
process.exitCode = bad ? 1 : 0;

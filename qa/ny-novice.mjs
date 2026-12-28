// Новичок в Нью-Йорке: видит только экран. Жмёт зовущую кнопку ([data-next] с классом main), держит палец там, где рука-подсказка, двигает шкалы.
// Доходит до открытия выставки. Функции игры не зовёт.
// node qa/ny-novice.mjs [--size=390x844 --touch] [--shots] [--log] [--quality=0] [--stop=название шага] [--from=заказов уже сделано]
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
  p.on('pageerror', e => errs.push(e.stack?.slice(0, 500)));
  p.on('console', m => m.type() === 'error' && !/404/.test(m.text()) && errs.push(m.text().slice(0, 300)));
  await attach(p, built);
  await p.goto(`http://qa.local/?qa&quality=${a.quality ?? 0}&city=ny`);
  await p.waitForFunction(() => document.body.dataset.ready, null, { timeout: 60000 });
  let clock = 0, pic = 0;
  const live = sec => (
    (clock += sec),
    p.evaluate(async sec => {
      for (let i = 0; i < sec * 20; i++) {
        __lat.tick(1 / 20);
        if (i % 2 === 0) await new Promise(r => setTimeout(r));
      }
      await new Promise(r => setTimeout(r, 2));
    }, sec)
  );
  const shot = async n => {
    if (!a.shots) return;
    mkdirSync(path.join(ROOT, 'qa/shots'), { recursive: true });
    await p.evaluate(() => __lat.step(1 / 30, 1));
    await p.screenshot({ path: path.join(ROOT, 'qa/shots', `nyn-${w}-${String(pic++).padStart(2, '0')}-${n.replace(/[^а-яёa-z0-9]/gi, '').slice(0, 16)}.png`) });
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
          return r.width && !e.disabled && top && (top === e || e.contains(top)) ? { x, y, w: r.width, text: e.textContent.trim().slice(0, 40), main: !e.classList.contains('ghost') } : null;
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
        trail: q('#trail span')?.textContent ?? '',
        next: vis(q(root + ' [data-next]')),
        picks: [...document.querySelectorAll('#panel .bands button, #panel .glasses button')].map(vis).filter(Boolean),
        on: [...document.querySelectorAll('#panel .bands button, #panel .glasses button')].findIndex(e => e.classList.contains('on')),
        pick: vis(q('#panel [data-pick]')),
        tape: vis(q('#panel .scale .win:has(.tape)')),
        rhythm: !!q('#panel .rhythm'),
        bare: q('#panel [data-tool=wand]') && !q('#panel .tools button').classList.contains('on') ? vis(q('#panel .tools button')) : null,
        burn: !!q('#panel [data-tool=hole]'),
        base: !!q('#panel [data-tool=wand]'),
        hint: hint.hidden ? null : { k: hint.dataset.kind, x: m.e, y: m.f },
        free: { ...__lat.stage.free },
      };
    });
  const tap = async q => (a.touch ? p.touchscreen.tap(q.x, q.y) : p.mouse.click(q.x, q.y));
  // на телефоне касания настоящие: рука держится выше пальца
  const cdp = a.touch ? await p.context().newCDPSession(p) : null,
    finger = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }),
    to = (x, y) => (a.touch ? finger('touchMove', x, y) : p.mouse.move(x, y));
  const press = async (q, sec, sway = 0, name = '') => {
    if (a.touch) await finger('touchStart', q.x, q.y);
    else await p.mouse.move(q.x, q.y), await p.mouse.down();
    for (let i = 0; i < sec * 5; i++) {
      if (sway) await to(q.x + Math.sin(i / 1.2) * sway, q.y);
      await live(0.2);
      if (name && i === 3) await shot(name);
    }
    if (a.touch) await finger('touchEnd');
    else await p.mouse.up();
  };
  let was = '', stay = 0, idle = 0, ended = '', dir = 1, tries = 0, orders = 0, burnt = 0, same = '';
  const lines = new Set(),
    longs = new Set();
  await shot('title');
  for (let n = 0; n < 700 && !ended; n++) {
    const o = await look();
    if (o.dlg) {
      ended = o.dlg;
      await shot('end');
      break;
    }
    const id = `${o.trail}|${o.title}`;
    if (id !== was) {
      was = id;
      stay = tries = burnt = 0;
      dir = 1;
      await live(1.2);
      await shot(o.title || 'x');
      if (/Шаг 7/.test(o.trail)) orders++;
      if (a.stop && o.title.includes(a.stop)) break;
    }
    if (o.line + id === same) stay++;
    else stay = 0;
    same = o.line + id;
    if (o.line.length > 95) longs.add(o.line);
    lines.add(`${o.trail} · ${o.title}: ${o.line}`);
    if (a.log) console.log(n, clock.toFixed(0), id, '|', o.line, '|', o.next?.text ?? '-', o.next?.main ?? '', o.hint?.k ?? '');
    if (stay > 45) {
      await shot('stuck');
      check('не застрял', false, id + ' ' + o.line);
      break;
    }
    const mid = { x: o.free.x + o.free.w / 2, y: o.free.y + o.free.h / 2 };
    if (o.hidden) {
      if (++idle > 40) {
        check('игра предлагает дело', false, id);
        break;
      }
      await live(0.5);
      continue;
    }
    idle = 0;
    if (o.picks.length) {
      if (o.on >= 0 && o.next?.main && (o.pick ? tries > 0 : true)) await tap(o.next);
      else if (!tries++) await tap(o.pick ?? o.picks[2]);
      else await tap(o.picks[(tries * 2 + 1) % 5]);
      await live(0.6);
      continue;
    }
    if (o.tape && !o.next?.main) {
      await p.mouse.move(o.tape.x, o.tape.y);
      await p.mouse.down();
      await p.mouse.move(o.tape.x + dir * 18, o.tape.y, { steps: 3 });
      await p.mouse.up();
      await live(0.1);
      if (++tries % 34 === 0) dir = -dir;
      if (tries % 34) stay = 0;
      continue;
    }
    if (o.rhythm && !o.next?.main) {
      await press(o.hint ?? mid, 1.6, Math.min(80, w * 0.18));
      continue;
    }
    if (o.bare && /без рук|уберите|уведите|отведите|довольно|хватит/i.test(o.line)) {
      // просят убрать тень: дальше светим на весь лист
      await tap(o.bare);
      await live(0.3);
      continue;
    }
    if (o.base || (o.burn && o.hint && burnt++ < 2)) {
      const t = o.hint ?? mid;
      await press({ x: t.x, y: t.y }, 1.4, 10, stay ? '' : o.base ? 'свет' : 'добавка');
      await live(0.2);
      continue;
    }
    if (o.hint && !o.next?.main) {
      await press(o.hint, o.hint.k === 'swing' ? 0.6 : 2.4, o.hint.k === 'swing' ? 40 : 0);
      continue;
    }
    if (o.next) await tap(o.next);
    await live(0.8);
  }
  if (!a.stop) check(`${w}×${h}: новичок дошёл до выставки`, !!ended, `${ended || 'не дошёл'}, снимков ${orders}, ${(clock / 60).toFixed(1)} мин сцены`);
  if (ended) {
    await tap((await look()).next);
    await live(2.5);
    check('после выставки снова доска заказов', !(await look()).hidden && !(await look()).dlg);
  }
  const long = [...longs];
  check('строки короткие', !long.length, long.slice(0, 3).join(' / '));
  check('без ошибок в консоли', !errs.length, [...new Set(errs)].join('\n').slice(0, 900));
  if (a.lines) console.log([...lines].join('\n'));
} catch (e) {
  check('сбой', false, e.stack.slice(0, 700));
} finally {
  await b.close();
  free();
}
process.exitCode = bad ? 1 : 0;

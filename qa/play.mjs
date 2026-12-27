// Обе игры целиком в Chrome, время идёт только через tick: быстро и без нагрузки на процессор.
// node qa/play.mjs [--size=390x844 --touch] [--part=lunch|clean|pieces|menu] [--shots] [--seed=N]
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { bundle, ROOT } from '../tools/bundle.mjs';
import { attach, slot } from '../tools/page.mjs';
const a = Object.fromEntries(process.argv.slice(2).map(s => (m => [m[1], m[2] || '1'])(s.match(/^--([^=]+)=?(.*)$/)))),
  [w, h] = (a.size ?? '1280x720').split('x').map(Number),
  tag = `play-${w}`,
  built = await bundle({}),
  free = await slot();
let bad = 0;
const errs = [];
const check = (n, ok, x = '') => (console.log(ok ? '✓' : '✗', n, x), ok || bad++),
  b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
try {
  const p = await b.newPage({ viewport: { width: w, height: h }, hasTouch: !!a.touch, isMobile: !!a.touch });
  p.setDefaultTimeout(8000);
  p.on('pageerror', e => errs.push(e.stack?.slice(0, 400)));
  p.on('console', m => m.type() === 'error' && errs.push(m.text().slice(0, 300)));
  await attach(p, built);
  await p.goto('http://qa.local/?qa&quality=1');
  await p.waitForFunction(() => document.body.dataset.ready, null, { timeout: 60000 });
  /** Прожить sec секунд сцены; обещания успевают выполниться. */
  const live = (sec = 1) =>
    p.evaluate(async sec => {
      for (let i = 0; i < sec * 20; i++) {
        __lat.tick(1 / 20);
        if (i % 2 === 0) await new Promise(r => setTimeout(r));
      }
    }, sec);
  const settle = async (max = 90) => {
    for (let i = 0; i < max; i++) {
      await live(1);
      if (!(await p.evaluate(() => __game.lunch()?.busy || __game.clean()?.busy))) return true;
    }
    return false;
  };
  const shot = async n => {
    if (!a.shots) return;
    await p.evaluate(() => __lat.step(1 / 30, 1));
    mkdirSync(path.join(ROOT, 'qa/shots'), { recursive: true });
    await p.screenshot({ path: path.join(ROOT, 'qa/shots', `${tag}-${n}.png`) });
  };
  await live(1);
  await shot('title');
  if (a.part === 'pieces') {
    // каждый шедевр разобрать указателем
    const seen = new Set();
    for (let seed = 1; seed < 400 && seen.size < 12; seed++) {
      const id = await p.evaluate(s => __game.pieceOf(s), seed);
      if (seen.has(id)) continue;
      seen.add(id);
      await p.evaluate(s => (__lat.ui.start(), __game.startClean(s, [], true)), seed);
      await settle();
      let ok = false;
      for (let i = 0; i < 12 && !ok; i++) {
        await p.evaluate(() => __game.clean().busy || __game.clean().goto(__game.clean().piece.pose));
        await live(1.6);
        if (i === 0) await shot('pc-' + id);
        const [x, y] = await p.evaluate(() => {
          const f = __game.clean(),
            T = __lat.THREE,
            v = new T.Box3().setFromObject(f.piece.target(f.stage)).getCenter(new T.Vector3()).project(__lat.ctx.camera);
          return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight];
        });
        await p.mouse.move(x, y);
        await p.mouse.down();
        for (let k = 0; k < 44; k++) await p.mouse.move(x + (k % 2 ? 20 : -20), y + (k % 5) * 3 - 6);
        await p.mouse.up();
        await live(2);
        ok = await p.evaluate(() => __game.clean().stage >= __game.clean().stages);
      }
      check('шедевр ' + id, ok && id === (await p.evaluate(() => __game.clean().party.piece.id)));
    }
  } else if (a.part === 'menu') {
    // смена игры из меню, без перезагрузки
    const open = () => p.locator('[aria-label="Меню"]').click(),
      go = name => p.locator('dialog .modes button', { hasText: name }).click(),
      state = () => p.evaluate(() => ({ lunch: !!__game.lunch(), clean: !!__game.clean(), pose: __lat.ctx.rig.pose, kids: __lat.ctx.live.children.length, dark: document.getElementById('fade').classList.contains('on') }));
    await p.locator('#starts .main').click();
    await settle();
    await open();
    await shot('menu');
    await go('Уборка');
    await settle();
    let s = await state();
    check('обед → уборка сразу, пока терять нечего', s.clean && !s.lunch && !s.dark, JSON.stringify(s));
    await shot('menu-clean');
    await p.evaluate(() => __game.clean().goto('table'));
    await live(2);
    await p.evaluate(() => { const f = __game.clean(); void f.grab(f.mess.bits.find(b => b.m.k === 'trash')); });
    await live(2);
    await open();
    await go('Обед');
    await shot('menu-ask');
    check('начатую уборку не бросает молча', !(await state()).lunch);
    await p.locator('dialog button', { hasText: 'Остаться' }).click();
    check('остаться можно', (await state()).clean);
    await open();
    await go('Обед');
    await p.locator('dialog button', { hasText: 'Да, бросить' }).click();
    await settle();
    s = await state();
    check('уборка → обед', s.lunch && !s.clean && !s.dark, JSON.stringify(s));
    await shot('menu-lunch');
    // туда и обратно: на сцене ничего не копится
    const kids = [];
    for (let i = 0; i < 4; i++) {
      for (const n of ['Уборка', 'Обед']) (await open(), await go(n), await settle(), await live(3));
      kids.push((await state()).kids);
    }
    check('сцена не засоряется', kids.at(-1) <= kids[0], kids.join(' '));
    await p.evaluate(() => void __game.lunch().goto('fridgeL'));
    await live(2);
    await open();
    await p.locator('dialog button', { hasText: 'На заставку' }).click();
    await live(3);
    check('на заставку', await p.evaluate(() => !document.body.classList.contains('started')));
    await p.locator('#starts button', { hasText: 'Уборка' }).click();
    await settle();
    check('с заставки снова в игру', (await state()).clean && (await p.evaluate(() => document.body.classList.contains('started'))));
  } else if (a.part !== 'clean') {
    await p.locator('#starts .main').click();
    check('обед начался', await settle());
    await shot('lunch');
    // каждую станцию открыть с панели или метки
    for (const s of ['fridgeL', 'fridgeR', 'micro', 'coffee', 'sink', 'board', 'table']) {
      await p.evaluate(s => void __game.lunch()?.goto(s), s);
      await live(1.6);
      await shot('st-' + s);
      if (s.startsWith('fridge')) {
        // настоящий щелчок по видимому предмету
        // кадр нужен и без снимков: матрицы сцены для луча обновляет отрисовка
        await p.evaluate(() => __lat.step(1 / 30, 1));
        const at = await p.evaluate(s => {
          const L = __game.lunch(),
            side = s === 'fridgeL' ? 'left' : 'right',
            t = L.rules.state.things.find(q => q.at.fridge === side && q.at.depth === 0),
            v = new __lat.THREE.Vector3(...L.things.objs.get(t.uid).position.toArray());
          v.y += 0.05;
          v.project(__lat.ctx.camera);
          return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight };
        }, s);
        a.touch ? await p.touchscreen.tap(at.x, at.y) : await p.mouse.click(at.x, at.y);
        await live(0.4);
        check(`${s}: предмет выбирается касанием`, await p.evaluate(() => __game.lunch().sel !== null));
        await shot('item-' + s);
        await p.evaluate(() => __game.lunch().back());
      }
    }
    // дальше — бот через кнопки панели, как игрок
    let n = 0;
    while (n++ < 70 && (await p.evaluate(() => !!__game.lunch()))) {
      await settle();
      const did = await p.evaluate(n => {
        const L = __game.lunch();
        if (!L) return 'конец';
        const s = L.rules.state,
          can = q => L.rules.can(q).ok;
        if (s.asking) {
          const id = s.asking.id;
          const c = [...document.querySelectorAll('#body .row:enabled')];
          c[n % c.length]?.click();
          return 'выбор ' + id;
        }
        const tray = L.tray(),
          free = s.things.filter(t => typeof t.at === 'object' && can({ a: 'take', uid: t.uid }));
        const fish = tray.find(t => t.temp === 'cold' && can({ a: 'heat', uid: t.uid, min: 3 }));
        if (tray.length < 3 && free.length) return void L.act({ a: 'take', uid: free[(n * 7) % free.length].uid }), 'взял';
        if (fish && n < 14) return L.heat(fish.uid, 3), 'греет';
        if (n < 18 && can({ a: 'coffee', drink: 'latte' })) return void L.act({ a: 'coffee', drink: 'latte' }), 'кофе';
        if (can({ a: 'eat' }) && n > 14) return void L.act({ a: 'eat' }), 'ест';
        return void L.act({ a: 'wait' }), 'ждёт';
      }, n);
      if (a.log) console.log(n, did);
      if (/выбор/.test(did) && !a['ask']) (await shot('ask'), (a.ask = 1));
      if (did === 'греет' && !a.smelt) {
        await live(9);
        await shot('micro');
        a.smelt = 1;
      }
    }
    check('обед закончился', n < 70, `ходов ${n}`);
    for (let i = 0; i < 40 && !(await p.locator('dialog').count()); i++) {
      await live(1);
      if (i === 1) await shot('photo');
    }
    check('итог обеда показан', (await p.locator('dialog .award').count()) === 1);
    await shot('result');
    await p.locator('dialog .main').click();
    await live(4);
    check('уборка началась после обеда', await p.evaluate(() => !!__game.clean()));
  } else {
    await p.evaluate(s => __game.startClean(s, ['fish']), +(a.seed ?? 77));
    await p.evaluate(() => __lat.ui.start());
    await live(3);
  }
  if (a.part !== 'lunch' && a.part !== 'pieces' && a.part !== 'menu') {
    await settle();
    await shot('clean');
    const info = await p.evaluate(() => {
      const f = __game.clean();
      return { title: f.party.title, bits: f.mess.bits.length, piece: f.party.piece.id, chores: f.party.chores.map(c => c.id) };
    });
    console.log(' ', JSON.stringify(info));
    // убрать всё настоящими движениями указателя
    const drag = async pts => {
      await p.mouse.move(pts[0][0], pts[0][1]);
      await p.mouse.down();
      for (const [x, y] of pts.slice(1)) await p.mouse.move(x, y);
      await p.mouse.up();
    };
    const zig = (x, y, r, n = 26) => [[x, y]].concat(Array.from({ length: n }, (_, i) => [x + (i % 2 ? r : -r), y + ((i / n) * 2 - 1) * r * 0.8]));
    const px = v => p.evaluate(v => ((q => [((q.x + 1) / 2) * innerWidth, ((1 - q.y) / 2) * innerHeight, q.z])(new __lat.THREE.Vector3(...v).project(__lat.ctx.camera))), v);
    const stuck = [],
      why = new Set();
    for (let i = 0; i < 160; i++) {
      const j = await p.evaluate(() => {
        const f = __game.clean();
        if (!f || f.busy) return null;
        if (f.finding) return { k: 'find' };
        const c = f.chores.find(q => q.k < 1);
        if (c) return { k: 'chore', id: c.c.id };
        const s = f.mess.bits.findIndex(b => !b.done && !b.skip);
        if (s >= 0) return ((b => ({ k: b.dish === 'sink' ? 'wash' : b.stain ? 'stain' : 'thing', i: s, at: b.at.toArray(), pose: f.poseOf(b), zone: b.m.zone, look: b.m.look ?? b.m.stain }))(f.mess.bits[s]));
        return f.stage < f.stages ? { k: 'piece' } : null;
      });
      if (!j) {
        if (!(await p.evaluate(() => __game.clean()?.busy))) break;
        await live(2);
        continue;
      }
      if (j.k === 'find') {
        await shot('find');
        await p.locator('#body .row').first().click();
      } else if (j.k === 'chore') {
        const at = await p.evaluate(async id => {
          const f = __game.clean(),
            pose = { sink: 'sink', coffee: 'coffee', micro: 'micro', fridge: 'fridges', mugs: 'sink', cassette: 'office' }[id];
          if (__lat.ctx.rig.pose !== pose) f.goto(pose);
          return f.constructor.name && window.__chore?.[id];
        }, j.id);
        void at;
        await live(1.5);
        const v = await p.evaluate(id => __game.choreAt(id).toArray(), j.id),
          [x, y] = await px(v);
        await drag(j.id === 'sink' ? Array.from({ length: 30 }, (_, i) => [x, y + (i % 2 ? 40 : -10)]) : zig(x, y, 40, 40));
      } else if (j.k === 'piece') {
        await p.evaluate(() => __game.clean().goto(__game.clean().piece.pose));
        await live(1.6);
        await shot('piece' + (await p.evaluate(() => __game.clean().stage)));
        const v = await p.evaluate(() => {
            const f = __game.clean(),
              T = __lat.THREE;
            return new T.Box3().setFromObject(f.piece.target(f.stage)).getCenter(new T.Vector3()).toArray();
          }),
          [x, y] = await px(v);
        await drag(zig(x, y, 22, 40));
      } else {
        await p.evaluate(([q, i, k]) => {
          const f = __game.clean();
          f.goto(q);
          if (k !== 'wash') f.aim(f.mess.bits[i]);
        }, [j.pose, j.i, j.k]);
        await live(1.4);
        const [x, y] = await px(j.k === 'wash' ? [-0.1, 0.8, -2.08] : j.at);
        const over = await p.evaluate(([x, y]) => (e => e?.id || e?.closest?.('[id]')?.id || String(e))(document.elementFromPoint(x, y)), [x, y]);
        if (over !== 'scene') why.add(`${j.zone}: под ${over} @${j.pose} ` + (await p.evaluate(([x, y, at]) => { const f = __game.clean(), r = __lat.ctx.rig; return `экран ${x | 0},${y | 0} точка ${at.map(v => v.toFixed(2))} камера ${r.pose} t ${r.cur.t.toArray().map(v => v.toFixed(2))} цель ${r.goal.t.toArray().map(v => v.toFixed(2))} d ${r.cur.d.toFixed(1)}/${r.goal.d.toFixed(1)} занят ${f.busy} находка ${!!f.finding}`; }, [x, y, j.at])));
        if (j.k === 'thing') await p.mouse.click(x, y);
        else await drag(zig(x, y, j.k === 'wash' ? 45 : 60, 34));
      }
      await live(1);
      await p.evaluate(i => {
        const b = __game.clean()?.mess.bits[i];
        if (b && !b.done) b.tries = (b.tries ?? 0) + 1;
        if (b && b.tries > 6) b.skip = true;
      }, j.i ?? -1);
      if (j.i !== undefined && (await p.evaluate(i => __game.clean()?.mess.bits[i]?.skip, j.i))) stuck.push(`${j.k}:${j.look}@${j.zone}`);
      if (i === 20) await shot('clean-mid');
    }
    check('всё убирается руками', !stuck.length, [...new Set(stuck)].join(', '));
    if (why.size) console.log('  закрыто интерфейсом:', [...why].join('; '));
    await p.evaluate(() => __game.clean()?.skipAll());
    for (let i = 0; i < 60 && !(await p.locator('dialog').count()); i++) {
      await live(1);
      if (i === 7 || i === 9) await shot('recap' + i);
    }
    if (!(await p.locator('dialog').count())) console.log('  ', await p.evaluate(() => (f => JSON.stringify({ busy: document.body.className, pose: __lat.rig.pose, title: document.querySelector('#body h2')?.textContent, f: f && { busy: f.busy, todo: f.todo(), bag: f.bag, finding: !!f.finding, bagged: f.bagged.length, said: [...f.said], out: f.bagsOut } }))(__game.clean())));
    check('итог уборки и код', /^[A-Z0-9]{6}$/.test(await p.locator('dialog .code').textContent()));
    await shot('end');
  }
  check('без ошибок в консоли', !errs.length, [...new Set(errs)].join('\n'));
} catch (e) {
  check('сбой', false, e.message.slice(0, 500) + '\n' + errs.join('\n'));
} finally {
  await b.close();
  free();
}
process.exitCode = bad ? 1 : 0;

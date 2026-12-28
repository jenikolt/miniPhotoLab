// Готовая сборка: что грузится сразу и что по выбору города, работа без сети, обновление со старой версии, автономный файл. Сначала node tools/build.mjs.
import { chromium } from 'playwright-core';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { serve } from '../tools/serve.mjs';
import { ROOT } from '../tools/bundle.mjs';
import { slot } from '../tools/page.mjs';
const open = async () => {
    const s = await serve();
    return { url: `http://127.0.0.1:${s.address().port}/`, close: () => (s.close(), s.closeAllConnections()) };
  },
  free = await slot(),
  b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
let bad = 0;
const check = (n, ok, x = '') => (console.log(ok ? '✓' : '✗', n, x), ok || bad++),
  ready = p => p.waitForFunction(() => document.body.dataset.ready, null, { timeout: 45000 }),
  letter = (p, c) => p.locator(`.letter.${c}`),
  // waitForFunction не дожидается обещаний, поэтому опрашиваем сами
  until = async (p, f, x, ms = 40000) => {
    for (const t = Date.now(); Date.now() - t < ms; await p.waitForTimeout(200)) if (await p.evaluate(f, x)) return;
    throw new Error('не дождались: ' + f);
  },
  active = p => until(p, async () => (await navigator.serviceWorker.getRegistration())?.active?.state === 'activated'),
  has = (p, pack) => until(p, async k => (await (await caches.open('lat-files')).keys()).some(r => r.url.endsWith('/pack-' + k)), pack),
  watch = p => {
    const err = [];
    p.on('pageerror', e => err.push(e.message));
    p.on('console', m => /недоступ|не собрался|Модуль/.test(m.text()) && err.push(m.text()));
    return err;
  },
  safe = async (n, f) => {
    try {
      await f();
    } catch (e) {
      check(n, false, e.message.slice(0, 300));
    }
  };
await Promise.all([
  safe('сайт', async () => {
    const s = await open(),
      c = await b.newContext(),
      p = await c.newPage(),
      got = [];
    c.on('response', async r => got.push([new URL(r.url()).pathname.slice(1) || 'index.html', +(r.headers()['content-length'] ?? 0)]));
    await p.goto(s.url);
    await letter(p, 'ny').waitFor();
    await active(p);
    const heavy = got.filter(([f]) => /^(models|audio|photos|textures)\//.test(f));
    check('стартовый стол не тянет мастерские', !heavy.length, `файлов ${got.length}, ${Math.round(got.reduce((a, [, n]) => a + n, 0) / 1024)} КБ ${heavy.slice(0, 3)}`);
    await letter(p, 'paris').click();
    await ready(p);
    check('Париж не тянет Нью-Йорк', !got.some(([f]) => /\/ny\//.test(f)));
    await has(p, 'paris');
    await p.close();
    s.close();
    await c.setOffline(true);
    const q = await c.newPage(),
      err = watch(q);
    q.on('requestfailed', r => console.log('  не дошло', r.url().slice(s.url.length), r.failure()?.errorText));
    await q.goto(s.url);
    check('без сети: подпись о закрытом конверте', /интернет/.test(await letter(q, 'ny').textContent()), await letter(q, 'ny').textContent());
    await letter(q, 'paris').click();
    await ready(q);
    await q.waitForTimeout(1500);
    check('без сети Париж работает', !err.length, err.join('; '));
    check('лицензии в сборке', (await q.evaluate(async () => (await (await fetch('licenses.txt')).text()).length)) > 1000);
  }),
  safe('Нью-Йорк', async () => {
    const s = await open(),
      c = await b.newContext(),
      p = await c.newPage(),
      got = [];
    c.on('request', r => got.push(new URL(r.url()).pathname));
    await p.goto(s.url);
    await letter(p, 'ny').click();
    await ready(p);
    check('Нью-Йорк не тянет Париж', !got.some(f => /\/paris\//.test(f)));
    await has(p, 'ny');
    await p.close();
    s.close();
    const q = await c.newPage(),
      err = watch(q);
    await q.goto(s.url + '?city=ny');
    await ready(q);
    await q.waitForTimeout(1500);
    check('без сети Нью-Йорк работает', !err.length, err.join('; '));
  }),
  safe('обновление', async () => {
    // у игрока первой версии весь Париж лежал в кэше lat-<номер>
    const s = await open(),
      c = await b.newContext(),
      p = await c.newPage();
    await p.route('**/sw.js', r => r.abort());
    await p.goto(s.url);
    await p.evaluate(async () => {
      await caches.open('lat-0123abcd');
      localStorage.setItem('lat:game', JSON.stringify({}));
    });
    await p.unroute('**/sw.js');
    await p.reload();
    await active(p);
    await has(p, 'paris');
    const names = await p.evaluate(() => caches.keys());
    check('обновление с первой версии: Париж остаётся без сети', names.length === 1 && names[0] === 'lat-files', names.join());
    s.close();
  }),
  safe('телефон', async () => {
    const s = await open();
    await Promise.all([[390, 844], [844, 390]].map(async ([width, height]) => {
      const t = await (await b.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true })).newPage();
      await t.goto(s.url);
      await letter(t, 'ny').tap({ timeout: 5000 });
      await ready(t);
      await t.locator('#starts .main').tap({ timeout: 5000 });
      check(`первый вход с телефона ${width}×${height}`, await t.evaluate(() => document.body.classList.contains('started')));
      await t.context().close();
    }));
    s.close();
  }),
  safe('автономный файл', async () => {
    for (const city of ['paris', 'ny']) {
      const f = await (await b.newContext()).newPage(),
        err = watch(f);
      await f.goto(pathToFileURL(path.join(ROOT, 'dist/miniPhotoLab.html')).href);
      await letter(f, city).click();
      await ready(f);
      check('автономный файл открывается с диска: ' + city, !err.length, err.join('; '));
    }
  }),
]);
await b.close();
free();
process.exitCode = bad ? 1 : 0;

// Готовая сборка в настоящем времени: обычный цикл кадров, без ?qa. Свет → наводка → съёмка → проявка, частота кадров и ошибки. Сначала node tools/build.mjs.
import { chromium } from 'playwright-core';
import { serve } from '../tools/serve.mjs';
const s = await serve(),
  b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
let bad = 0;
const check = (n, ok, x = '') => (console.log(ok ? '✓' : '✗', n, x), ok || bad++);
try {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }),
    p = await c.newPage(),
    errs = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  p.setDefaultTimeout(20000);
  await p.goto(`http://127.0.0.1:${s.address().port}/?city=paris`);
  await p.waitForFunction(() => document.body.dataset.ready, null, { timeout: 45000 });
  await p.screenshot({ path: 'qa/shots/live-title.png' });
  const next = () => p.locator('#panel [data-next]:enabled').first().tap(),
    line = t => p.waitForFunction(t => new RegExp(t).test(document.querySelector('#body .line')?.textContent ?? ''), t),
    title = t => p.waitForFunction(t => document.querySelector('#body h2')?.textContent === t && !document.querySelector('#panel').hidden, t),
    fps = () => p.evaluate(() => new Promise(ok => { let n = 0; const t = performance.now(), f = () => (n++, performance.now() - t < 1500 ? requestAnimationFrame(f) : ok(Math.round(n / 1.5))); requestAnimationFrame(f); })),
    rates = {};
  await p.locator('#starts .main').tap();
  await title('Заказы на сегодня');
  await next();
  for (;;) {
    await p.waitForSelector('#panel [data-next]');
    if ((await p.locator('#body h2').textContent()) === 'Свет') break;
    await next().catch(() => {});
    await p.waitForTimeout(500);
  }
  for (const [i, x] of [[0, 0.45], [1, 0.75]]) {
    const r = await p.locator('#panel .win').nth(i).boundingBox();
    await p.mouse.click(r.x + r.width * x, r.y + r.height / 2);
  }
  rates.свет = await fps();
  await next();
  await title('Наводка');
  const win = p.locator('#panel .win');
  await win.focus();
  for (let i = 0; i < 50; i++) await p.keyboard.press('ArrowLeft');
  for (let i = 0; i < 50; i++) {
    await p.keyboard.press('ArrowRight');
    await p.waitForTimeout(60);
    if (/резкие/.test(await p.locator('#body .line').textContent())) break;
  }
  rates.наводка = await fps();
  await next();
  await line('Снимите|Снимайте');
  await next();
  rates.съёмка = await fps();
  await line('Пора|пора');
  await next();
  await title('Проявка');
  const box = await p.evaluate(() => ({ ...__lat.stage.free })),
    x = box.x + box.w / 2,
    y = box.y + box.h / 2;
  await p.mouse.move(x, y);
  await p.mouse.down();
  for (let i = 0; i < 260 && !/ынимайте/.test(await p.locator('#body .line').textContent()); i++) {
    await p.mouse.move(x + Math.sin(i / 3) * 70, y);
    await p.waitForTimeout(80);
  }
  await p.mouse.up();
  rates.проявка = await fps();
  await p.screenshot({ path: 'qa/shots/live-dev.png' });
  check('проявка дошла до конца в живом времени', /ынимайте/.test(await p.locator('#body .line').textContent()));
  await p.setViewportSize({ width: 844, height: 390 });
  await p.waitForTimeout(900);
  await p.screenshot({ path: 'qa/shots/live-turn.png' });
  console.log('кадров в секунду', JSON.stringify(rates));
  check('без ошибок', !errs.length, [...new Set(errs)].join('\n').slice(0, 600));
} catch (e) {
  check('сбой', false, e.message.slice(0, 400));
} finally {
  await b.close();
  s.close();
  s.closeAllConnections();
}
process.exitCode = bad ? 1 : 0;

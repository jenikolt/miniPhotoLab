// Готовая сборка: звук приходит после сцены, раскодируется браузером и из кэша без сети, и из автономного файла. Сначала node tools/build.mjs.
// node qa/audio-load.mjs [--city=ny]
import { chromium } from 'playwright-core';
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { serve } from '../tools/serve.mjs';
import { ROOT } from '../tools/bundle.mjs';
import { slot } from '../tools/page.mjs';
const CITY = process.argv.find(a => a.startsWith('--city='))?.slice(7) ?? 'paris',
  all = readdirSync(path.join(ROOT, 'assets/audio', CITY)).filter(f => f.endsWith('.mp3')).length;
let bad = 0;
const check = (n, ok, x = '') => (console.log(ok ? '✓' : '✗', n, x), ok || bad++),
  // считаем раскодированные наборы: у каждого должна найтись метка
  spy = () => {
    const P = OfflineAudioContext.prototype,
      f = P.decodeAudioData,
      log = (window.__decoded = []);
    P.decodeAudioData = async function (b) {
      const at = performance.now(),
        r = await f.call(this, b),
        d = r.getChannelData(0);
      log.push({
        ready: !!document.body.dataset.ready,
        at: Math.round(at),
        ms: Math.round(performance.now() - at),
        sr: r.sampleRate,
        sec: r.duration,
        mark: d.findIndex(x => Math.abs(x) > 0.3) / r.sampleRate,
      });
      return r;
    };
  },
  open = async (c, url) => {
    const p = await c.newPage(),
      err = [];
    p.on('pageerror', e => err.push(e.message));
    p.on('console', m => /недоступ/.test(m.text()) && err.push(m.text()));
    await p.addInitScript(spy);
    await p.goto(url + '?city=' + CITY);
    await p.waitForFunction(() => document.body.dataset.ready, null, { timeout: 45000 });
    await p.waitForFunction(n => window.__decoded.length >= n, all, { timeout: 30000 }).catch(() => {});
    return { p, err, log: await p.evaluate(() => window.__decoded) };
  },
  judge = (n, { err, log }) =>
    check(
      n,
      log.length === all && !err.length && log.every(l => l.ready && l.mark > 0.09 && l.mark < 0.2),
      JSON.stringify(log.map(l => [l.at, l.ms, l.sr, +l.sec.toFixed(1), +l.mark.toFixed(3)])) + err.join('; '),
    );
const free = await slot(),
  s = await serve(),
  url = `http://127.0.0.1:${s.address().port}/`;
let b;
try {
  b = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'],
  });
  const c = await b.newContext(),
    a = await open(c, url);
  judge('сайт: все наборы после первого кадра', a);
  // waitForFunction не дожидается обещаний, поэтому опрашиваем сами
  for (
    let i = 0;
    i < 150 &&
    !(await a.p.evaluate(async n => (await (await caches.open('lat-files')).keys()).some(r => r.url.endsWith(n)), '/pack-' + CITY));
    i++
  )
    await a.p.waitForTimeout(200);
  await a.p.close();
  s.close();
  s.closeAllConnections();
  judge('без сети: из кэша', await open(c, url));
  judge('автономный файл', await open(await b.newContext(), pathToFileURL(path.join(ROOT, 'dist/miniPhotoLab.html')).href));
} catch (e) {
  check('сбой', false, e.message.slice(0, 300));
} finally {
  await b?.close();
  s.close();
  free();
}
process.exitCode = bad ? 1 : 0;

// Лист всех негативов Нью-Йорка, напечатанных с верной выдержкой: фильтры 3, 5 и 7 или лучший. Смотреть глазами.
// node qa/ny-prints.mjs [--roll=club] → qa/shots/prints-<плёнка>.png
import { chromium } from 'playwright-core';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { bundle, ROOT } from '../tools/bundle.mjs';
import { attach, slot } from '../tools/page.mjs';
const a = Object.fromEntries(process.argv.slice(2).map(s => (m => [m[1], m[2] || '1'])(s.match(/^--([^=]+)=?(.*)$/)))),
  built = await bundle({}),
  free = await slot(),
  b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
try {
  const p = await b.newPage({ viewport: { width: 640, height: 360 } });
  p.on('pageerror', e => console.log('ошибка', e.message));
  await attach(p, built);
  await p.goto('http://qa.local/?qa&quality=0&city=ny');
  await p.waitForFunction(() => document.body.dataset.ready, null, { timeout: 60000 });
  const out = await p.evaluate(async only => {
    const { k, newJob } = __game, { frames } = await __game.photos(), res = [];
    for (const [roll, list] of Object.entries(frames)) {
      if (only && roll !== only) continue;
      const c = document.createElement('canvas'), g = c.getContext('2d'), W = 300, H = 250;
      c.width = W * 4;
      c.height = H * list.length;
      g.fillStyle = '#777';
      g.fillRect(0, 0, c.width, c.height);
      g.font = '14px sans-serif';
      for (const [i, f] of list.entries()) {
        const job = newJob('free', f.id);
        job.crop = { x: 0.5, y: 0.5, zoom: 1, turned: f.h > f.w };
        await k.load(job);
        const light = __game.light(k, job), at = __game.spots(f), pics = {}, all = {};
        void light;
        for (const n of [1, 3, 5, 7, 10]) {
          const r = k.photo.trial(job.sec, n, at, 280);
          pics[n] = r.pic;
          all[n] = r.stats;
        }
        const best = k.rules.grade(f, all);
        [3, 5, 7, 10].forEach((n, x) => {
          const q = pics[n], s = Math.min(290 / q.width, 220 / q.height);
          g.drawImage(q, x * W + 5, i * H + 22, q.width * s, q.height * s);
          g.fillStyle = n === best ? '#ff0' : '#fff';
          g.fillText(`${f.id} №${n} главное ${all[n].main.mean.toFixed(2)}${n === best ? ' лучший' : ''}`, x * W + 6, i * H + 16);
        });
      }
      res.push([roll, c.toDataURL('image/png')]);
    }
    return res;
  }, a.roll);
  for (const [roll, d] of out) writeFileSync(path.join(ROOT, 'qa/shots', `prints-${roll}.png`), Buffer.from(d.split(',')[1], 'base64'));
  console.log(out.map(o => o[0]).join(' '));
} finally {
  await b.close();
  free();
}

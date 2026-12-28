// Куда уходит процессор: профиль живого цикла готовой сборки. node qa/cpu.mjs [--pose=home] [--quality=1] [--ruby=1]. Сначала node tools/build.mjs.
import { chromium } from 'playwright-core';
import { bundle } from '../tools/bundle.mjs';
import { attach, slot } from '../tools/page.mjs';
const a = Object.fromEntries(process.argv.slice(2).map(s => (m => [m[1], m[2] || '1'])(s.match(/^--([^=]+)=?(.*)$/)))),
  built = await bundle({}),
  free = await slot(),
  b = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'],
  });
try {
  const c = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }),
    p = await c.newPage();
  await attach(p, built);
  await p.goto(`http://qa.local/?qa&quality=${a.quality ?? 1}&city=${a.city ?? 'paris'}`);
  await p.waitForFunction(() => document.body.dataset.ready, null, { timeout: 60000 });
  const cdp = await c.newCDPSession(p);
  await p.evaluate(
    async ([pose, ruby]) => {
      __lat.set({ ruby: +ruby });
      await __lat.ctx.rig.go(pose, { instant: true });
      __lat.step(1 / 30, 20);
    },
    [a.pose ?? 'home', a.ruby ?? 0],
  );
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
  await cdp.send('Profiler.start');
  const r = await p.evaluate(async () => {
    const N = 150,
      t = performance.now(),
      mod = {};
    for (const q of __lat.parts) {
      const f = q.part.update;
      if (f)
        q.part.update = function (dt, tt) {
          const s = performance.now();
          f.call(this, dt, tt);
          mod[q.name] = (mod[q.name] || 0) + performance.now() - s;
        };
    }
    let tick = 0;
    for (let i = 0; i < N; i++) {
      const s = performance.now();
      __lat.step(1 / 30, 1);
      tick += performance.now() - s;
      if (i % 10 === 0) await new Promise(ok => setTimeout(ok));
    }
    return {
      frame: tick / N,
      mod: Object.fromEntries(Object.entries(mod).map(([k, v]) => [k, +(v / N).toFixed(2)])),
      info: __lat.step(1 / 30, 1),
    };
  });
  const { profile } = await cdp.send('Profiler.stop'),
    self = new Map(),
    dt = profile.timeDeltas,
    byId = new Map(profile.nodes.map(n => [n.id, n]));
  let all = 0;
  profile.samples.forEach((id, i) => {
    const n = byId.get(id).callFrame,
      k = `${n.functionName || '(без имени)'} :${n.lineNumber + 1}`;
    self.set(k, (self.get(k) || 0) + dt[i]);
    all += dt[i];
  });
  console.log(`кадр ${r.frame.toFixed(2)} мс`, JSON.stringify(r.mod), JSON.stringify(r.info));
  for (const [k, v] of [...self].sort((x, y) => y[1] - x[1]).slice(0, 26)) console.log(((v / all) * 100).toFixed(1).padStart(5) + '%', k);
} finally {
  await b.close();
  free();
}

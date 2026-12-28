// Нагрузка звука в Chrome: загрузка и нарезка наборов, память, update и рендер тракта; обычный процессор и замедленный вчетверо.
// node qa/audio-cpu.mjs [--city=ny]
import { chromium } from 'playwright-core';
import { build } from 'esbuild';
import path from 'node:path';
import { ROOT } from '../tools/bundle.mjs';
import { slot } from '../tools/page.mjs';
const CITY = process.argv.find(a => a.startsWith('--city='))?.slice(7) ?? 'paris',
  /** Обстановка города и самые тяжёлые его минуты. */
  FIRST = {
    paris: { env: { roof: 1, side: 1, ruby: 1, sun: 1, eye: 0, cloth: 0 }, who: 'perrin', big: 'finale' },
    ny: { env: { amber: 1, white: 0, beam: 1, height: 0.35, hall: 1, show: 1, sign: 1, train: 1, eye: 1 }, who: 'sol', big: 'show' },
  }[CITY];
const js = (
  await build({
    stdin: {
      contents: `import {Sound} from './${CITY}/audio/sound';import {Emitter} from './core/events';import {PerspectiveCamera} from 'three';Object.assign(window,{Sound,Emitter,PerspectiveCamera})`,
      resolveDir: 'src',
    },
    bundle: true,
    write: false,
    format: 'iife',
    minify: true,
  })
).outputFiles[0].text;
const only = (await build({ entryPoints: [`src/${CITY}/audio/index.ts`], bundle: true, write: false, format: 'iife', minify: true }))
  .outputFiles[0].text;
console.log('код, КБ', (only.length / 1024).toFixed(0));
const free = await slot();
let b;
try {
  b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--disable-gpu'] });
  const p = await b.newPage();
  await p.route('http://qa.local/**', r => {
    const u = new URL(r.request().url());
    return u.pathname.startsWith('/audio/')
      ? r.fulfill({ path: path.join(ROOT, 'assets', u.pathname) })
      : r.fulfill({ contentType: 'text/html', body: '<!doctype html>' });
  });
  await p.goto('http://qa.local/');
  await p.addScriptTag({ content: js });
  for (const slow of [1, 4]) {
    const c = await p.context().newCDPSession(p);
    await c.send('Emulation.setCPUThrottlingRate', { rate: slow });
    console.log(
      'замедление',
      slow,
      await p.evaluate(async FIRST => {
        const mk = () => {
          const cam = new PerspectiveCamera(26, 1.7, 0.5, 200);
          cam.position.set(0, 2, 12);
          cam.updateMatrixWorld();
          return new Sound({
            camera: cam,
            rig: { pose: 'dev' },
            env: { ...FIRST.env },
            events: new Emitter(),
            quality: { mobile: false },
            assets: { url: p => p },
            qa: true,
          });
        };
        let s = mk();
        const st = [];
        const t0 = performance.now();
        while (s.bank.left) {
          const a = performance.now();
          s.bank.work(2);
          st.push(performance.now() - a);
          await new Promise(r => setTimeout(r));
        }
        const load = performance.now() - t0;
        st.sort((a, b) => b - a);
        const mb = s.bank.bytes / 1048576;
        const run = async f => {
          const ac = new OfflineAudioContext(2, 48000 * 20, 48000);
          s = Object.assign(mk(), {});
          const bank = window.B;
          const q = s;
          Object.defineProperty(q, 'bank', { value: bank });
          q.attach(ac);
          let up = 0,
            mx = 0,
            i = 0;
          const tick = () => {
            f(q, i++);
            const a = performance.now();
            q.update(1 / 30);
            const d = performance.now() - a;
            up += d;
            mx = Math.max(mx, d);
          };
          tick();
          for (let k = 1; k < 599; k++)
            ac.suspend(k / 30).then(() => {
              tick();
              ac.resume();
            });
          const a = performance.now();
          await ac.startRendering();
          return {
            update: +(up / 599).toFixed(3),
            max: +mx.toFixed(2),
            render: +(((performance.now() - a - up) / 20000) * 100).toFixed(1) + '% ядра',
          };
        };
        window.B = s.bank;
        return JSON.stringify(
          {
            loadMs: Math.round(load),
            steps: st.length,
            worst: st.slice(0, 6).map(x => +x.toFixed(1)),
            mb: +mb.toFixed(1),
            empty: await run(() => {}),
            develop: await run((s, i) => {
              if (!i) s.music('develop');
              s.progress(1);
              s.loop('liquid', Math.abs(Math.cos(i / 10)));
            }),
            [FIRST.big]: await run((s, i) => {
              if (!i) s.music(FIRST.big);
              if (i % 150 == 20) s.voice(FIRST.who, 'Ха-ха!', 'laugh');
              if (i % 30 == 9) s.play('sparkle');
            }),
            // всё сразу: петли, приёмник, руки
            storm: await run((s, i) => {
              if (!i) {
                s.music('work');
                for (const l of s.loops.list) s.loop(l.n, 1);
              }
              if (i % 4 == 0) s.play(['paper', 'slosh', 'drip', 'steps'][(i / 4) % 4], { pos: { x: 0, y: 1, z: -1 } });
            }),
          },
          null,
          1,
        );
      }, FIRST),
    );
  }
} finally {
  await b?.close();
  free();
}

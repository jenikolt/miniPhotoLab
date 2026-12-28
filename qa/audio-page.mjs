// Страница для прослушивания: каждый звук и каждый дубль на кнопке, места, качание ванночки, музыка. Играет настоящий модуль игры.
// node qa/audio-page.mjs → qa/tmp/sounds.html (открывается двойным щелчком, сервер не нужен)
import { build } from 'esbuild';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from '../tools/bundle.mjs';
const DIR = path.join(ROOT, 'assets/audio/paris'),
  OUT = path.join(ROOT, 'qa/tmp/sounds.html'),
  files = Object.fromEntries(
    readdirSync(DIR)
      .filter(f => f.endsWith('.mp3'))
      .map(f => ['audio/' + f, 'data:audio/mpeg;base64,' + readFileSync(path.join(DIR, f)).toString('base64')]),
  ),
  credits = Object.values(JSON.parse(readFileSync(path.join(ROOT, 'tools/audio/credits.json'), 'utf8')).files),
  from = {};
for (const c of credits) for (const n of c.use.split(', ')) (from[n.replace(/^music: /, 'i-')] ??= []).push(`${c.title} — ${c.author}`);
const page = `
import { PerspectiveCamera } from 'three';
import { Sound } from './audio/sound';
import { PACKS } from './audio/bank';
import { CHIMES } from './audio/chimes';
const FILES = ${JSON.stringify(files)}, FROM = ${JSON.stringify(from)};
const cam = new PerspectiveCamera(26, 16 / 9, 0.5, 200);
cam.position.set(0, 2, 9); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
const env = { roof: 0.5, side: 0.8, ruby: 1, sun: 1, eye: 0, cloth: 0 },
  rig = { pose: 'studio' },
  s = new Sound({ camera: cam, env, rig, entities: {}, quality: { mobile: false }, assets: { url: p => FILES[p] }, qa: false });
for (const n of ['studio', 'lab', 'balcony', 'stove']) s.loop(n, 0);
const el = (t, x, p) => { const e = document.createElement(t); e.textContent = x; p.append(e); return e; },
  main = document.querySelector('main'),
  btn = (p, x, f, tip) => { const b = el('button', x, p); b.title = tip ?? ''; b.onclick = () => { s.unlock(); f(b); }; return b; },
  box = h => { el('h2', h, main); const d = document.createElement('div'); main.append(d); return d; },
  say = t => (document.querySelector('#now').textContent = t);
const take = (n, i) => {
  const e = s.engine, b = s.bank.buffer(e.ac, n + ':' + i);
  if (!b) return say(n + ': набор ещё грузится');
  e.shot(b, { bus: 'room', gain: 1, rate: 1 });
  say(n + ' №' + (i + 1) + ' · ' + b.duration.toFixed(2) + ' с · ' + (FROM[n] ?? []).join('; '));
};
const TITLE = { first: 'Меню, бумага, ткань', hands: 'Работа рук', people: 'Люди (без слов)', life: 'Кот, птицы, улица, двери' };
{ const d = box('Сигналы (сыграны инструментами)'); for (const n in CHIMES) btn(d, n, () => (s.play(n), say(n))); }
for (const p in TITLE) {
  const d = box(TITLE[p]);
  for (const n in PACKS[p].takes) {
    const g = document.createElement('span'); g.className = 'g'; d.append(g); el('b', n, g);
    PACKS[p].takes[n].forEach((_, i) => btn(g, String(i + 1), () => take(n, i), (FROM[n] ?? []).join('\\n')));
  }
}
{ const d = box('Места: фон вместе со случайными гостями');
  const set = (pose, on) => { rig.pose = pose; for (const n of ['studio', 'lab', 'balcony', 'stove']) s.loop(n, on ? 1 : 0); };
  for (const [t, pose] of [['ателье', 'studio'], ['тёмная комната', 'dev'], ['балкон', 'sun'], ['общий вид', 'home']]) btn(d, t, () => (set(pose, true), say('Фон: ' + t)));
  btn(d, 'тишина', () => (set('studio', false), say('')));
}
let rock = 0;
{ const d = box('Качание ванночки: ползунок — скорость руки'); const r = document.createElement('input'); Object.assign(r, { type: 'range', min: 0, max: 100, value: 0 }); r.oninput = () => (s.unlock(), (rock = r.value / 100)); d.append(r); }
{ const d = box('Музыка');
  for (const t of ['title', 'work', 'develop', 'finale']) btn(d, t, () => (s.music(t), say('Музыка: ' + t)));
  btn(d, 'стоп', () => (s.music(null), say('')));
  el('label', ' ход проявления (для develop) ', d); const r = document.createElement('input'); Object.assign(r, { type: 'range', min: 0, max: 100, value: 0 }); r.oninput = () => s.progress(r.value / 100); d.append(r);
}
let last = performance.now(), t = 0;
const tick = now => { const dt = Math.min(0.1, (now - last) / 1000); last = now; t += dt; s.loop('liquid', rock * Math.abs(Math.cos(t * (1.6 + 1.6 * rock)))); s.update(dt); requestAnimationFrame(tick); };
requestAnimationFrame(tick);
window.S = s;
`;
const js = (
  await build({
    stdin: { contents: page, resolveDir: path.join(ROOT, 'src'), loader: 'js' },
    bundle: true,
    write: false,
    format: 'iife',
    minify: true,
    logLevel: 'error',
  })
).outputFiles[0].text;
mkdirSync(path.dirname(OUT), { recursive: true });
writeFileSync(
  OUT,
  `<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Скрытое изображение: все звуки</title>
<style>body{font:16px system-ui;margin:0;background:#201713;color:#f1e6d6}main{padding:0 20px 40px;max-width:1100px}h1{font-size:22px;padding:16px 20px 0;margin:0}h2{font-size:17px;margin:22px 0 8px}
button{font:inherit;color:inherit;background:#4a3426;border:0;border-radius:6px;padding:6px 11px;margin:2px;cursor:pointer}button:hover{background:#6d4c36}.g{display:inline-block;margin:0 14px 8px 0}.g b{font-weight:500;margin-right:4px}
#now{position:sticky;top:0;background:#2e211b;padding:10px 20px;min-height:22px;margin-top:10px}input{width:320px;vertical-align:middle}</style>
<h1>Все звуки игры</h1><div id="now">Нажмите любую кнопку. Подсказка на номере дубля — откуда запись.</div><main></main><script>${js.replace(/<\/script/gi, '<\\/script')}</script></html>`,
);
console.log(OUT + '\n' + pathToFileURL(OUT).href);

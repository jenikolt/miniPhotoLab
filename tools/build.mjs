// Сайт → dist/site (GitHub Pages, PWA): оболочка грузится сразу, мастерские — по выбору. Автономная страница → dist/miniPhotoLab.html (открывается двойным щелчком).
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { bundle, CITIES, html, packed, packFiles, ROOT } from './bundle.mjs';
const site = path.join(ROOT, 'dist/site'),
  A = path.join(ROOT, 'assets'),
  sha = b => createHash('sha1').update(b).digest('hex').slice(0, 8),
  put = (f, d) => (mkdirSync(path.dirname(path.join(site, f)), { recursive: true }), writeFileSync(path.join(site, f), d));
rmSync(site, { recursive: true, force: true });
mkdirSync(site, { recursive: true });
const [parts, whole] = await Promise.all([bundle({ minify: true, split: true }), bundle({ minify: true })]);
/** Кто в каком наборе: набор → { путь: отпечаток }. */
const packs = Object.fromEntries(['core', 'common', ...CITIES].map(p => [p, {}]));
const add = (pack, f, d) => (put(f, d), (packs[pack][f] = sha(d)));
// ——— код: набор куска выясняем по тому, кто его зовёт
const out = parts.meta.outputs,
  short = p => p.replace(/^dist\/js\//, ''),
  reach = f => {
    const seen = new Set(),
      go = k => {
        if (seen.has(k) || !out[k]) return;
        seen.add(k);
        out[k].imports.filter(i => i.kind === 'import-statement').forEach(i => go(i.path));
      };
    go(f);
    return seen;
  },
  entry = src => Object.keys(out).find(k => out[k].entryPoint === src),
  core = reach(entry('src/main.ts')),
  used = Object.fromEntries(CITIES.map(c => [c, reach(entry(`src/${c}/index.ts`))]));
let js = '',
  css = '';
for (const f of parts.files) {
  const key = path.relative(ROOT, f.path).replace(/\\/g, '/'),
    own = CITIES.filter(c => used[c].has(key));
  if (!out[key]) throw new Error('нет в описании сборки: ' + key);
  const pack = core.has(key) || /\.(css|woff2)$/.test(key) ? 'core' : own.length === 1 ? own[0] : 'common';
  add(pack, short(key), f.contents);
  if (out[key].entryPoint === 'src/main.ts' && key.endsWith('.js')) js = short(key);
  if (key.endsWith('.css')) css = short(key);
}
// ——— картинки, модели, звук
for (const d of ['icons', 'start']) for (const f of readdirSync(path.join(A, d))) add('core', `${d}/${f}`, readFileSync(path.join(A, d, f)));
for (const p of ['common', ...CITIES]) for (const f of packFiles(p)) add(p, f, packed(f));
put('.nojekyll', '');
// код и шрифты под чужими лицензиями: их тексты едут вместе с игрой; записи звука — общественное достояние, авторов называем по доброй воле
const sounds = readdirSync(path.join(ROOT, 'tools/audio'))
  .filter(f => /^credits.*\.json$/.test(f))
  .flatMap(f => Object.values(JSON.parse(readFileSync(path.join(ROOT, 'tools/audio', f), 'utf8')).files));
add(
  'core',
  'licenses.txt',
  Buffer.from(
    [
      ['three.js', 'three'],
      ['Old Standard TT', '@fontsource/old-standard-tt'],
      ['Marck Script', '@fontsource/marck-script'],
      ['Alegreya Sans', '@fontsource/alegreya-sans'],
      ['Oswald', '@fontsource/oswald'],
      ['Neucha', '@fontsource/neucha'],
    ]
      .map(([n, d]) => `${n}\n\n${readFileSync(path.join(ROOT, 'node_modules', d, 'LICENSE'), 'utf8')}`)
      .concat(
        `Sound recordings (public domain, CC0 1.0: https://creativecommons.org/publicdomain/zero/1.0/)\n\n${[...new Set(sounds.map(s => `${s.title} — ${s.author} — ${s.url}`))].join('\n')}`,
      )
      .join('\n\n'),
  ),
);
add(
  'core',
  'manifest.webmanifest',
  Buffer.from(
    JSON.stringify(
      {
        id: './',
        name: 'Скрытое изображение',
        short_name: 'Фотоателье',
        description: 'Старые фотомастерские: Париж 1896 года и Нью-Йорк 1948-го. Снять, проявить и напечатать снимок своими руками',
        lang: 'ru',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'any',
        background_color: '#2a1b12',
        theme_color: '#2a1b12',
        categories: ['games', 'entertainment'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      null,
      2,
    ),
  ),
);
// отпечатки нужны странице: по ним она просит именно те файлы, с которыми собрана
const stamps = Object.assign({}, packs.common, ...CITIES.map(c => packs[c]));
for (const f of Object.keys(stamps)) if (f.endsWith('.js')) delete stamps[f];
add(
  'core',
  'index.html',
  Buffer.from(
    html({
      head: `<link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icons/icon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="icons/apple-touch-icon.png"><link rel="stylesheet" href="${css}">`,
      script: `<script>window.__FILES__=${JSON.stringify(stamps)}</script><script type="module" src="${js}"></script>`,
    }),
  ),
);
put('sw.js', readFileSync(path.join(ROOT, 'tools/sw.js'), 'utf8').replace('__PACKS__', JSON.stringify(packs)));
// ——— автономная страница: всё внутри
const mime = { glb: 'model/gltf-binary', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', mp3: 'audio/mpeg' },
  data = f => `data:${mime[f.split('.').pop()]};base64,${readFileSync(path.join(site, f)).toString('base64')}`,
  inline = Object.fromEntries(Object.keys(stamps).map(f => [f, data(f)])),
  safe = s => s.replace(/<\/script/gi, '<\\/script');
writeFileSync(
  path.join(ROOT, 'dist/miniPhotoLab.html'),
  html({
    head: `<style>${whole.css.replace(/url\("?(start\/[^")]+)"?\)/g, (_, f) => `url(${data(f)})`)}</style>`,
    script: `<script>window.__ASSETS__=${JSON.stringify(inline)}</script><script>${safe(whole.js)}</script>`,
  }),
);
const size = p => Object.keys(packs[p]).reduce((s, f) => s + statSync(path.join(site, f)).size, 0),
  mb = n => (n / 1048576).toFixed(2) + ' МБ';
for (const p of Object.keys(packs)) console.log(p.padEnd(7), mb(size(p)), `файлов ${Object.keys(packs[p]).length}`);
console.log('сайт', mb(Object.keys(packs).reduce((s, p) => s + size(p), 0)), '· автономная страница', mb(statSync(path.join(ROOT, 'dist/miniPhotoLab.html')).size));

// Сайт → dist/site (GitHub Pages, PWA). Автономная страница → dist/miniPhotoLab.html (открывается двойным щелчком).
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { bundle, html, ROOT, textures } from './bundle.mjs';
const site = path.join(ROOT, 'dist/site'),
  A = path.join(ROOT, 'assets');
rmSync(site, { recursive: true, force: true });
mkdirSync(site, { recursive: true });
const { js, css } = await bundle({ minify: true }),
  put = (f, d) => writeFileSync(path.join(site, f), d);
cpSync(path.join(A, 'icons'), path.join(site, 'icons'), { recursive: true });
mkdirSync(path.join(site, 'models'));
for (const f of existsSync(path.join(A, 'models')) ? readdirSync(path.join(A, 'models')).filter(f => f.endsWith('.glb')) : [])
  put('models/' + f, gzipSync(readFileSync(path.join(A, 'models', f)), { level: 9 })); // Pages не сжимает .glb
mkdirSync(path.join(site, 'textures'));
for (const f of textures()) cpSync(path.join(A, 'textures', f), path.join(site, 'textures', f));
mkdirSync(path.join(site, 'photos'));
for (const f of existsSync(path.join(A, 'photos')) ? readdirSync(path.join(A, 'photos')) : [])
  cpSync(path.join(A, 'photos', f), path.join(site, 'photos', f));
mkdirSync(path.join(site, 'audio'));
for (const f of existsSync(path.join(A, 'audio')) ? readdirSync(path.join(A, 'audio')).filter(f => f.endsWith('.mp3')) : [])
  cpSync(path.join(A, 'audio', f), path.join(site, 'audio', f));
put('app.js', js);
put('app.css', css);
put('.nojekyll', '');
// код и шрифты под чужими лицензиями: их тексты едут вместе с игрой; записи звука — общественное достояние, авторов называем по доброй воле
const sounds = Object.values(JSON.parse(readFileSync(path.join(ROOT, 'tools/audio/credits.json'), 'utf8')).files);
put(
  'licenses.txt',
  [
    ['three.js', 'three'],
    ['Old Standard TT', '@fontsource/old-standard-tt'],
    ['Marck Script', '@fontsource/marck-script'],
    ['Alegreya Sans', '@fontsource/alegreya-sans'],
  ]
    .map(([n, d]) => `${n}\n\n${readFileSync(path.join(ROOT, 'node_modules', d, 'LICENSE'), 'utf8')}`)
    .concat(
      `Sound recordings (public domain, CC0 1.0: https://creativecommons.org/publicdomain/zero/1.0/)\n\n${[...new Set(sounds.map(s => `${s.title} — ${s.author} — ${s.url}`))].join('\n')}`,
    )
    .join('\n\n'),
);
put(
  'manifest.webmanifest',
  JSON.stringify(
    {
      id: './',
      name: 'Скрытое изображение',
      short_name: 'Фотоателье',
      description: 'Фотоателье в Париже 1896 года: снять, проявить и напечатать портрет своими руками',
      lang: 'ru',
      start_url: './',
      scope: './',
      display: 'standalone',
      orientation: 'any',
      background_color: '#2b1d14',
      theme_color: '#432818',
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
);
const v = createHash('sha1')
  .update(js + css)
  .digest('hex')
  .slice(0, 8);
put(
  'index.html',
  html({
    head: `<link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icons/icon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="icons/apple-touch-icon.png"><link rel="stylesheet" href="app.css?${v}">`,
    script: `<script src="app.js?${v}"></script>`,
  }),
);
const list = d =>
  readdirSync(d, { withFileTypes: true }).flatMap(e =>
    e.isDirectory() ? list(path.join(d, e.name)) : [path.relative(site, path.join(d, e.name)).replace(/\\/g, '/')],
  );
const files = list(site).filter(f => f !== '.nojekyll' && f !== 'index.html'),
  hash = createHash('sha1');
for (const f of ['index.html', ...files]) hash.update(readFileSync(path.join(site, f)));
put(
  'sw.js',
  readFileSync(path.join(ROOT, 'tools/sw.js'), 'utf8')
    .replace('__V__', hash.digest('hex').slice(0, 10))
    .replace('__FILES__', JSON.stringify(['./', ...files])),
);
const mime = { glb: 'model/gltf-binary', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', mp3: 'audio/mpeg', woff2: 'font/woff2' },
  inline = Object.fromEntries(
    files
      .filter(f => /^(models|textures|photos|audio)\//.test(f))
      .map(f => [f, `data:${mime[f.split('.').pop()]};base64,${readFileSync(path.join(site, f)).toString('base64')}`]),
  );
const safe = s => s.replace(/<\/script/gi, '<\\/script');
writeFileSync(
  path.join(ROOT, 'dist/miniPhotoLab.html'),
  html({
    head: `<style>${css}</style>`,
    script: `<script>window.__ASSETS__=${JSON.stringify(inline)}</script><script>${safe(js)}</script>`,
  }),
);
const mb = f => (statSync(f).size / 1048576).toFixed(2) + ' МБ',
  total = list(site).reduce((s, f) => s + statSync(path.join(site, f)).size, 0);
console.log(
  `сайт ${(total / 1048576).toFixed(2)} МБ (код ${mb(path.join(site, 'app.js'))}), автономная страница ${mb(path.join(ROOT, 'dist/miniPhotoLab.html'))}`,
);

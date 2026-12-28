// Общая сборка TypeScript. Для съёмки и автономной страницы — один файл, для сайта — куски: оболочка, общее ядро, каждый город отдельно.
import esbuild from 'esbuild';
import path from 'node:path';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
export const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export const CITIES = ['paris', 'ny'];
/** Модули города, которые можно подменить пустышкой при съёмке. */
const PART = { world: 'createWorld', decor: 'createDecor', entities: 'createEntities', audio: 'createAudio', game: 'createGame' };
const KIND = { models: /\.glb$/, textures: /\.(webp|png|jpg)$/, photos: /\.(webp|jpg)$/, audio: /\.mp3$/ };
const ls = d => {
  try {
    return readdirSync(path.join(ROOT, d)).sort();
  } catch {
    return [];
  }
};
/** Файлы набора (common или город): пути внутри assets. */
export const packFiles = pack => Object.entries(KIND).flatMap(([k, re]) => ls(`assets/${k}/${pack}`).filter(f => re.test(f)).map(f => `${k}/${pack}/${f}`));
/** Файл в том виде, в каком он едет на сайт: Pages не сжимает .glb, сжимаем сами. */
export const packed = f => {
  const b = readFileSync(path.join(ROOT, 'assets', f));
  return f.endsWith('.glb') ? gzipSync(b, { level: 9 }) : b;
};
const textures = () => Object.fromEntries(['common', ...CITIES].map(c => [c, ls(`assets/textures/${c}`).filter(f => KIND.textures.test(f)).map(f => `${c}/${f}`)]));
/** Вес мастерской для подписи на конверте, МБ. weigh — честно, со сжатием; иначе на глаз по размеру файлов. */
const weights = weigh => {
  const size = c => packFiles(c).reduce((s, f) => s + (weigh ? packed(f).length : statSync(path.join(ROOT, 'assets', f)).size * (f.endsWith('.glb') ? 0.45 : 1)), 0);
  const common = size('common');
  return Object.fromEntries(CITIES.map(c => [c, +((common + size(c)) / 1048576 + 0.4).toFixed(1)]));
};
export async function bundle({ minify = false, only = null, split = false } = {}) {
  const stubs = only ? Object.keys(PART).filter(k => !only.includes(k)) : [];
  const r = await esbuild.build({
    absWorkingDir: ROOT,
    entryPoints: { app: 'src/main.ts' },
    outdir: 'dist/js',
    bundle: true,
    write: false,
    metafile: true,
    format: split ? 'esm' : 'iife',
    splitting: split,
    ...(split ? { entryNames: '[name]-[hash]', chunkNames: 'js/[name]-[hash]', assetNames: 'fonts/[name]' } : {}),
    target: ['es2022', 'safari16.4'],
    minify,
    sourcemap: minify ? false : 'inline',
    logLevel: 'error',
    legalComments: 'none',
    define: { __TEXTURES__: JSON.stringify(textures()), __PACKS__: JSON.stringify(weights(split)) },
    loader: { '.woff2': split ? 'file' : 'dataurl', '.glsl': 'text' },
    external: ['start/*'],
    plugins: [
      {
        name: 'stubs',
        setup(b) {
          b.onLoad({ filter: /src[\\/](paris|ny)[\\/](world|decor|entities|audio|game)[\\/]index\.ts$/ }, a => {
            const k = path.basename(path.dirname(a.path));
            return stubs.includes(k) ? { contents: `export const ${PART[k]} = () => ({});`, loader: 'ts' } : null;
          });
        },
      },
    ],
  });
  if (split) return { files: r.outputFiles, meta: r.metafile };
  const get = e => r.outputFiles.find(f => f.path.endsWith(e))?.text ?? '';
  return { js: get('.js'), css: get('.css') };
}
export function html({ head, script }) {
  return readFileSync(path.join(ROOT, 'src/index.html'), 'utf8')
    .replace('<!--HEAD-->', () => head)
    .replace('<!--SCRIPT-->', () => script);
}

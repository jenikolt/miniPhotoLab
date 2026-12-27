// Общая сборка: TypeScript → один файл. only — список модулей, остальные заменяются пустышками (для съёмки своей части).
import esbuild from 'esbuild';
import path from 'node:path';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
export const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const PART = {
  world: ['world/index.ts', 'createWorld'],
  decor: ['decor/index.ts', 'createDecor'],
  entities: ['entities/index.ts', 'createEntities'],
  audio: ['audio/index.ts', 'createAudio'],
  game: ['game/index.ts', 'createGame'],
};
export const textures = () => {
  try {
    return readdirSync(path.join(ROOT, 'assets/textures'))
      .filter(f => /\.(webp|png|jpg)$/.test(f))
      .sort();
  } catch {
    return [];
  }
};
export async function bundle({ minify = false, only = null } = {}) {
  const stubs = only ? Object.keys(PART).filter(k => !only.includes(k)) : [];
  const r = await esbuild.build({
    absWorkingDir: ROOT,
    entryPoints: ['src/main.ts'],
    outfile: 'dist/app.js',
    bundle: true,
    write: false,
    format: 'iife',
    target: ['es2022', 'safari16.4'],
    minify,
    sourcemap: minify ? false : 'inline',
    logLevel: 'error',
    legalComments: 'none',
    define: { __TEXTURES__: JSON.stringify(textures()) },
    loader: { '.woff2': 'dataurl', '.glsl': 'text' },
    plugins: [
      {
        name: 'stubs',
        setup(b) {
          b.onLoad({ filter: /src[\\/](world|decor|entities|audio|game)[\\/]index\.ts$/ }, a => {
            const rel = path.relative(path.join(ROOT, 'src'), a.path).replace(/\\/g, '/'),
              k = stubs.find(s => PART[s][0] === rel);
            return k ? { contents: `export const ${PART[k][1]} = () => ({});`, loader: 'ts' } : null;
          });
        },
      },
    ],
  });
  const get = e => r.outputFiles.find(f => f.path.endsWith(e))?.text ?? '';
  return { js: get('.js'), css: get('.css') };
}
export function html({ head, script }) {
  return readFileSync(path.join(ROOT, 'src/index.html'), 'utf8')
    .replace('<!--HEAD-->', () => head)
    .replace('<!--SCRIPT-->', () => script);
}

// Значки приложения из assets/icons/icon.svg: node tools/icons.mjs
import sharp from 'sharp';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT } from './bundle.mjs';
const D = path.join(ROOT, 'assets/icons'),
  svg = readFileSync(path.join(D, 'icon.svg'), 'utf8'),
  // iOS и Android сами скругляют: фон до краёв, рисунок в безопасной зоне
  full = svg.replace('rx="112" fill', 'rx="0" fill').replace('<g id="art">', '<g id="art" transform="translate(51 51) scale(.8)">');
const out = (s, size, f) => sharp(Buffer.from(s), { density: 300 }).resize(size, size).png({ compressionLevel: 9 }).toFile(path.join(D, f));
await Promise.all([out(svg, 192, 'icon-192.png'), out(svg, 512, 'icon-512.png'), out(full, 180, 'apple-touch-icon.png'), out(full, 512, 'icon-maskable-512.png')]);

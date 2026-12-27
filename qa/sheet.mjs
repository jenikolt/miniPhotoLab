// Лист из снимков: node qa/sheet.mjs <куда> <ширина плитки> <файлы…>
import sharp from 'sharp';
const [out, w, ...f] = process.argv.slice(2),
  W = +w,
  im = await Promise.all(f.map(x => sharp(x).resize({ width: W }).png().toBuffer({ resolveWithObject: true }))),
  H = Math.max(...im.map(i => i.info.height)),
  n = Math.min(f.length, Math.max(1, Math.floor(1900 / W)));
await sharp({ create: { width: n * W, height: Math.ceil(f.length / n) * H, channels: 3, background: '#222' } })
  .composite(im.map((i, k) => ({ input: i.data, left: (k % n) * W, top: Math.floor(k / n) * H })))
  .png()
  .toFile(out);

// Пластина из первого города: сохранение Парижа читается, но не меняется.
import { plateBox } from '../../game/plates';
import { NEG } from '../../photo/paper';
import { dec, density } from '../../photo/plate';
import type { Frame } from '../photo/types';
interface ParisWork { id: string; order: string; who: string[] | string; process: { dev: number; uneven: number } }
export interface Heir {
  id: string;
  who: 'red' | 'family' | 'cat';
  frame: Frame;
}
const read = <T>(k: string, d: T): T => {
  try {
    return JSON.parse(localStorage.getItem('lat:' + k) ?? 'null') ?? d;
  } catch {
    return d;
  }
};
/** Кто на пластине, которую игрок убрал в коробку. null — в Париже её не подписали. */
export function heir(): Heir | null {
  const id = read<string | null>('game-boxed', null),
    w = read<ParisWork[]>('game-works', []).find(q => q.id === id);
  if (!w || typeof w.who === 'string') return null;
  const who = w.who[0] === 'clemence' ? 'red' : w.who[0] === 'cat' ? 'cat' : 'family',
    main = { red: [0.5, 0.36, 0.13, 0.12], family: [0.5, 0.42, 0.22, 0.14], cat: [0.5, 0.5, 0.2, 0.16] }[who] as Frame['main'];
  return {
    id: w.id,
    who,
    frame: {
      id: 'heir', n: 1, w: 720, h: 1000, title: { red: 'Певица в красном платье', family: 'Мальчик и двое взрослых', cat: 'Кот на стопке нот' }[who], by: 'Ателье мадам Перрен', year: 1896, best: true,
      main, dodge: [[0.5, 0.75, 0.22, 0.13]], burn: [[0.5, 0.08, 0.35, 0.06]], crop: [0.5, 0.5, 1, 1],
    },
  };
}
/** Негатив для увеличителя: плотность стекла, царапины и трещина за полвека. */
export async function heirNegative(h: Heir): Promise<HTMLCanvasElement | null> {
  const img = await plateBox('').get(h.id),
    w = read<ParisWork[]>('game-works', []).find(q => q.id === h.id);
  if (!img || !w) return null;
  // лежачий кадр в Париже ложился на пластину боком: миниатюра помнит, как он стоит
  const t = new Image();
  t.src = read<string>('game-thumb-' + h.id, '');
  const turned = await t.decode().then(() => t.naturalWidth > t.naturalHeight, () => false);
  const iw = img.naturalWidth,
    ih = img.naturalHeight,
    c = document.createElement('canvas');
  c.width = turned ? ih : iw;
  c.height = turned ? iw : ih;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  if (turned) {
    g.translate(0, iw);
    g.rotate(-Math.PI / 2);
  }
  g.drawImage(img, 0, 0);
  g.resetTransform();
  const d = g.getImageData(0, 0, c.width, c.height),
    lut = Array.from({ length: 256 }, (_, v) => Math.round(Math.min(1, (density(dec(v / 255), Math.max(0.3, w.process.dev)) * 0.72 + 0.06) / NEG) * 255));
  for (let i = 0; i < d.data.length; i += 4) d.data[i] = d.data[i + 1] = d.data[i + 2] = lut[d.data[i]];
  g.putImageData(d, 0, 0);
  // трещина: свет проходит насквозь, край осколка даёт тень
  const W = c.width,
    H = c.height,
    path = [[1, 0.13], [0.86, 0.17], [0.79, 0.24], [0.66, 0.27], [0.58, 0.25]];
  const crack = (dx: number, color: string, width: number) => {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    path.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x * W + dx, y * H));
    g.stroke();
    g.beginPath();
    g.moveTo(0.79 * W + dx, 0.24 * H);
    g.lineTo(0.83 * W + dx, 0.36 * H);
    g.lineTo(0.96 * W + dx, 0.43 * H);
    g.stroke();
  };
  crack(W * 0.003, '#d8d8d8', W * 0.004);
  crack(0, '#101010', W * 0.0035);
  h.frame.w = W;
  h.frame.h = H;
  return c;
}

// Снимки соседей: кадр n лежит в клетке n−1 атласа плёнки (4×3, плотность негатива), при загрузке печатаются в атлас декора у каждого со своим контрастом.
import type { RollId } from '../photo/types';
import { ROLLS } from '../photo';
import type { G2, Kit } from './kit';
const COLS = 4, ROWS = 3;
interface Shot { img: HTMLImageElement; i: number; tall: boolean; id: string }
interface Want { key: string; tall: boolean; roll: RollId; n: number; hard: number }
export class Prints {
  private wants: Want[] = [];
  constructor(private k: Kit) {}
  /** Отпечаток: roll и n — желаемый кадр, hard — жёсткость 0..1. Пока снимка нет, лист серый. */
  cell(roll: RollId, n: number, tall: boolean, px: number, hard = 0.5) {
    const key = `print:${roll}:${n}:${tall}:${hard}`,
      w = tall ? Math.round(px / 1.5) : px,
      h = tall ? px : Math.round(px / 1.5);
    if (!this.wants.some(q => q.key === key)) this.wants.push({ key, tall, roll, n, hard });
    return this.k.cell(key, w, h, (g, a, b) => blank(g, a, b));
  }
  /** Загрузить плёнки и напечатать всё, что просили. */
  load() {
    const ids = [...new Set(this.wants.map(w => w.roll))];
    for (const id of ids) {
      const frames = ROLLS[id] ?? [];
      if (!frames.length) continue;
      const img = new Image();
      img.onload = () => {
        const shots: Shot[] = frames.map(f => ({ img, i: f.n - 1, tall: f.h > f.w, id: f.id }));
        for (const w of this.wants) {
          if (w.roll !== id) continue;
          const same = shots.filter((s: Shot) => s.tall === w.tall),
            s = same[w.n % Math.max(1, same.length)] ?? shots[w.n % shots.length];
          this.k.repaint(w.key, (g, a, b) => develop(g, a, b, s, w));
        }
      };
      img.src = this.k.ctx.assets.url(`photos/ny/contact-${id}.webp`);
    }
  }
}
function blank(g: G2, w: number, h: number) {
  const r = g.createLinearGradient(0, 0, w * 0.3, h);
  r.addColorStop(0, '#8d8a84');
  r.addColorStop(1, '#3b3936');
  g.fillStyle = r;
  g.fillRect(-4, -4, w + 8, h + 8);
}
function develop(g: G2, w: number, h: number, s: Shot, want: Want) {
  const cw = s.img.naturalWidth / COLS,
    ch = s.img.naturalHeight / ROWS,
    c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const q = c.getContext('2d', { willReadFrequently: true })!,
    x = (s.i % COLS) * cw,
    y = Math.floor(s.i / COLS) * ch;
  if (s.tall) {
    // стоячий кадр лежит на плёнке боком, верхом влево
    q.translate(w, 0);
    q.rotate(Math.PI / 2);
  }
  const W = s.tall ? h : w, H = s.tall ? w : h, z = Math.max(W / cw, H / ch);
  q.drawImage(s.img, x + 2, y + 2, cw - 4, ch - 4, (W - cw * z) / 2, (H - ch * z) / 2, cw * z, ch * z);
  const d = q.getImageData(0, 0, w, h),
    hist = new Uint32Array(256);
  for (let p = 0; p < d.data.length; p += 4) hist[d.data[p]]++;
  const cut = w * h * (0.004 + want.hard * 0.05), at = (from: number, step: number) => {
    let n = 0, v = from;
    while (v > 0 && v < 255 && (n += hist[v]) < cut) v += step;
    return v;
  }, lo = at(0, 1), hi = Math.max(lo + 24, at(255, -1));
  for (let p = 0; p < d.data.length; p += 4) {
    let t = Math.min(1, Math.max(0, (d.data[p] - lo) / (hi - lo)));
    t += (t * t * (3 - 2 * t) - t) * want.hard;
    d.data[p] = 22 + t * 214;
    d.data[p + 1] = 21 + t * 210;
    d.data[p + 2] = 20 + t * 200;
  }
  q.putImageData(d, 0, 0);
  g.fillStyle = '#6f6c66';
  g.fillRect(-4, -4, w + 8, h + 8);
  g.drawImage(c, 0, 0);
}

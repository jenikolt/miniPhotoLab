// Снимки на верёвке и плёнка: настоящие кадры из атласов плёнок (4×3 кадра, плотность негатива), печатаются в атлас декора при загрузке.
import type { RollId } from '../photo/types';
import { ROLLS } from '../photo';
export type G = CanvasRenderingContext2D;
export type Draw = (g: G, w: number, h: number) => void;
const COLS = 4,
  ROWS = 3;
export interface Shot { roll: RollId; /** номер кадра на плёнке, с единицы */ n: number; /** жёсткость печати */ hard?: number; dark?: number; /** засвечен: подпись поверх */ fog?: string }
/** Что допечатать, когда плёнка загрузится: снимок на лист или кадры на плёнку. */
export type Later = { print: Shot } | { film: RollId; from: number; count: number; tail: number };
const rect = (g: G, c: string, x: number, y: number, w: number, h: number) => ((g.fillStyle = c), g.fillRect(x, y, w, h));
export const blank: Draw = (g, w, h) => {
  rect(g, '#eeece6', -4, -4, w + 8, h + 8);
  const m = Math.min(w, h) * 0.05;
  rect(g, '#4b4845', m, m, w - 2 * m, h - 2 * m);
};
export const bare: Draw = (g, w, h) => {
  rect(g, '#2b2726', -4, -4, w + 8, h + 8);
  const p = (w * 4.75) / 35;
  for (let y = p * 0.3; y < h; y += p) for (const x of [0.058, 0.862]) rect(g, '#8d7a68', w * x, y, w * 0.08, p * 0.4);
};
type Img = HTMLImageElement;
/** Кадр n в прямоугольник w×h: стоячий лежит на плёнке верхом влево. */
function frame(img: Img, n: number, w: number, h: number, turn: boolean) {
  const cw = img.naturalWidth / COLS,
    ch = img.naturalHeight / ROWS,
    c = document.createElement('canvas');
  c.width = Math.round(w);
  c.height = Math.round(h);
  const q = c.getContext('2d', { willReadFrequently: true })!,
    W = turn ? h : w,
    H = turn ? w : h,
    z = Math.max(W / cw, H / ch);
  if (turn) {
    q.translate(w, 0);
    q.rotate(Math.PI / 2);
  }
  q.drawImage(img, ((n - 1) % COLS) * cw + 2, Math.floor((n - 1) / COLS) * ch + 2, cw - 4, ch - 4, (W - cw * z) / 2, (H - ch * z) / 2, cw * z, ch * z);
  return { c, q };
}
/** Печать: растянуть тон от бумаги до чёрного. */
function develop(c: HTMLCanvasElement, q: CanvasRenderingContext2D, hard: number, dark: number, fog: boolean) {
  const d = q.getImageData(0, 0, c.width, c.height),
    p = d.data,
    hist = new Uint32Array(256);
  for (let i = 0; i < p.length; i += 4) hist[p[i]]++;
  const cut = c.width * c.height * (0.004 + hard * 0.04),
    edge = (v: number, step: number) => {
      let n = 0;
      while (v > 0 && v < 255 && (n += hist[v]) < cut) v += step;
      return v;
    },
    lo = edge(0, 1),
    hi = Math.max(lo + 24, edge(255, -1));
  for (let i = 0; i < p.length; i += 4) {
    let t = Math.min(1, Math.max(0, (p[i] - lo) / (hi - lo)));
    t = (t + (t * t * (3 - 2 * t) - t) * hard) * (1 - dark);
    if (fog) t = 0.1 + t * 0.17;
    p[i] = 20 + t * 214;
    p[i + 1] = 19 + t * 211;
    p[i + 2] = 18 + t * 203;
  }
  q.putImageData(d, 0, 0);
}
function printed(img: Img, s: Shot): Draw {
  return (g, w, h) => {
    const f = (ROLLS[s.roll] ?? []).find(q => q.n === s.n),
      m = Math.min(w, h) * 0.05;
    blank(g, w, h);
    if (!f) return;
    const { c, q } = frame(img, s.n, w - 2 * m, h - 2 * m, f.h > f.w);
    develop(c, q, s.hard ?? 0.4, s.dark ?? 0, !!s.fog);
    g.drawImage(c, m, m);
    if (s.fog) {
      g.font = `400 ${h * 0.085}px "Neucha", cursive`;
      g.fillStyle = '#e0483c';
      g.textAlign = 'center';
      g.save();
      g.translate(w / 2, h * 0.3);
      g.rotate(-0.09);
      g.fillText(s.fog, 0, 0, w * 0.84);
      g.restore();
    }
  };
}
function filmed(img: Img, o: { film: RollId; from: number; count: number; tail: number }): Draw {
  return (g, w, h) => {
    bare(g, w, h);
    const list = (ROLLS[o.film] ?? []).map(f => f.n),
      f = w * 0.686,
      step = (h * (1 - o.tail)) / o.count;
    if (!list.length) return;
    for (let i = 0; i < o.count; i++) {
      const { c, q } = frame(img, list[(o.from + i) % list.length], step * 0.948, f, false);
      // на плёнке светлое и тёмное наоборот
      q.setTransform(1, 0, 0, 1, 0, 0);
      q.globalCompositeOperation = 'difference';
      rect(q, '#fff', 0, 0, c.width, c.height);
      g.save();
      g.translate(w / 2, h * o.tail + step * (i + 0.5));
      g.rotate(Math.PI / 2);
      g.drawImage(c, -step * 0.474, -f / 2);
      rect(g, 'rgba(44,38,42,.42)', -step * 0.474, -f / 2, step * 0.948, f);
      g.restore();
    }
  };
}
/** Загрузить нужные плёнки; paint зовётся для каждого листа, когда его кадр готов. */
export function develops(list: [id: string, l: Later][], url: (p: string) => string, paint: (id: string, d: Draw) => void) {
  const roll = (l: Later) => ('print' in l ? l.print.roll : l.film);
  for (const r of new Set(list.map(q => roll(q[1])))) {
    const img = new Image();
    img.onload = () => {
      for (const [id, l] of list) if (roll(l) === r) paint(id, 'print' in l ? printed(img, l.print) : filmed(img, l));
    };
    img.onerror = () => console.warn('Декор Б: нет плёнки', r);
    img.src = url(`photos/ny/contact-${r}.webp`);
  }
}

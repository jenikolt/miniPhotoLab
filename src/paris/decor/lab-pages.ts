// Бумаги и следы декоратора Б. Надписи по-французски, почерк мадам — Marck Script, печать — Old Standard TT.
import { rng } from '../../core/anim';
export type G = CanvasRenderingContext2D;
export type Draw = (g: G, w: number, h: number) => void;
export interface Page {
  w: number;
  h: number;
  /** пикселей на метр */ dens: number;
  draw: Draw;
}
const HAND = '"Marck Script", cursive',
  PRINT = '"Old Standard TT", serif',
  BROWN = '#4a2c1a',
  BLUE = '#28324f',
  RED = '#a02818';
type Opt = { hand?: boolean; bold?: boolean; color?: string; align?: CanvasTextAlign; rot?: number; max?: number };
/** Строка: кегль px, не шире max. */
function t(g: G, s: string, x: number, y: number, px: number, o: Opt = {}) {
  const f = (q: number) => (g.font = `${o.bold ? 700 : 400} ${q}px ${o.hand ? HAND : PRINT}`);
  f(px);
  if (o.max) {
    const w = g.measureText(s).width;
    if (w > o.max) f((px * o.max) / w);
  }
  g.fillStyle = o.color ?? (o.hand ? BLUE : BROWN);
  g.textAlign = o.align ?? 'center';
  g.textBaseline = 'middle';
  g.save();
  g.translate(x, y);
  g.rotate(((o.rot ?? 0) * Math.PI) / 180);
  g.fillText(s, 0, 0);
  g.restore();
}
function ln(g: G, p: number[], color: string, w: number) {
  g.strokeStyle = color;
  g.lineWidth = w;
  g.lineCap = g.lineJoin = 'round';
  g.beginPath();
  for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]);
  g.stroke();
}
/** Старая бумага: тон, пожелтевшие края, пятна. */
function aged(g: G, w: number, h: number, base = '#e9dcbd', seed = 1, spots = 5) {
  g.fillStyle = base;
  g.fillRect(-4, -4, w + 8, h + 8);
  const r = rng(seed),
    m = Math.min(w, h);
  for (let i = 0; i < spots; i++) {
    const x = r() * w,
      y = r() * h,
      q = m * (0.08 + r() * 0.22),
      c = g.createRadialGradient(x, y, 0, x, y, q);
    c.addColorStop(0, 'rgba(120,80,30,.13)');
    c.addColorStop(0.8, 'rgba(120,80,30,.07)');
    c.addColorStop(1, 'rgba(120,80,30,0)');
    g.fillStyle = c;
    g.fillRect(0, 0, w, h);
  }
  g.strokeStyle = 'rgba(110,70,25,.22)';
  g.lineWidth = m * 0.05;
  g.strokeRect(0, 0, w, h);
}
/** Аптечный ярлык: рамка, строка печатная и строка от руки. */
const label =
  (main: string, sub = '', o: { base?: string; frame?: string; poison?: boolean; hand?: boolean } = {}): Draw =>
  (g, w, h) => {
    aged(g, w, h, o.base ?? '#efe4c8', main.length * 7 + sub.length, 3);
    const c = o.frame ?? BROWN;
    ln(g, [w * 0.05, h * 0.08, w * 0.95, h * 0.08, w * 0.95, h * 0.92, w * 0.05, h * 0.92, w * 0.05, h * 0.08], c, Math.max(1.5, h * 0.028));
    ln(g, [w * 0.08, h * 0.13, w * 0.92, h * 0.13, w * 0.92, h * 0.87, w * 0.08, h * 0.87, w * 0.08, h * 0.13], c, 1);
    const y = sub ? (o.poison ? 0.36 : 0.4) : 0.5;
    t(g, main, w / 2, h * y, h * (o.hand === false ? 0.27 : 0.38), { hand: o.hand !== false, bold: o.hand === false, max: w * 0.8 });
    if (o.poison) {
      g.fillStyle = RED;
      g.fillRect(w * 0.08, h * 0.6, w * 0.84, h * 0.27);
      t(g, sub, w / 2, h * 0.745, h * 0.2, { bold: true, color: '#f3e7cd', max: w * 0.7 });
    } else if (sub) t(g, sub, w / 2, h * 0.7, h * 0.18, { max: w * 0.78 });
    // потёк от горлышка
    const s = g.createLinearGradient(w * 0.7, 0, w * 0.82, 0);
    s.addColorStop(0, 'rgba(110,60,15,0)');
    s.addColorStop(0.5, 'rgba(110,60,15,.28)');
    s.addColorStop(1, 'rgba(110,60,15,0)');
    g.fillStyle = s;
    g.fillRect(w * 0.7, 0, w * 0.12, h * (0.5 + ((main.length * 13) % 5) / 10));
  };
/** Табличка у ванночки: номер и название крупно, под ним коротко рукой. */
const plaque =
  (n: string, name: string, hint: string): Draw =>
  (g, w, h) => {
    g.fillStyle = '#f2ecdc';
    g.fillRect(-4, -4, w + 8, h + 8);
    ln(g, [h * 0.09, h * 0.09, w - h * 0.09, h * 0.09, w - h * 0.09, h * 0.91, h * 0.09, h * 0.91, h * 0.09, h * 0.09], '#20222c', h * 0.035);
    g.fillStyle = '#20222c';
    g.beginPath();
    g.arc(h * 0.52, h * 0.5, h * 0.28, 0, 7);
    g.fill();
    t(g, n, h * 0.52, h * 0.52, h * 0.42, { bold: true, color: '#f2ecdc' });
    t(g, name, h * 0.98, h * 0.38, h * 0.4, { bold: true, color: '#20222c', align: 'left', max: w - h * 1.25 });
    t(g, hint, h * 0.98, h * 0.72, h * 0.27, { hand: true, align: 'left', max: w - h * 1.25 });
    // скол эмали
    g.fillStyle = '#2b2f38';
    g.beginPath();
    g.ellipse(w - 2, h - 3, h * 0.13, h * 0.09, -0.5, 0, 7);
    g.fill();
  };
/** Лист письма рукой: строки одна под другой. */
const letter =
  (rows: string[], o: { base?: string; head?: string; color?: string; seed?: number; sign?: string; px?: number } = {}): Draw =>
  (g, w, h) => {
    aged(g, w, h, o.base, o.seed ?? 3);
    const n = rows.length + (o.head ? 1.6 : 0) + (o.sign ? 1.1 : 0),
      s = (h * 0.88) / n,
      px = o.px ? o.px * w : s * 0.82;
    let y = h * 0.06 + s * 0.5;
    if (o.head) {
      t(g, o.head, w / 2, y + s * 0.15, s * 0.8, { bold: true, max: w * 0.86 });
      ln(g, [w * 0.2, y + s * 0.75, w * 0.8, y + s * 0.75], BROWN, 1.2);
      y += s * 1.6;
    }
    for (const r of rows) {
      t(g, r, w * 0.07, y, px, { hand: true, align: 'left', max: w * 0.88, color: o.color, rot: -0.4 });
      y += s;
    }
    if (o.sign) t(g, o.sign, w * 0.92, y, px * 1.1, { hand: true, align: 'right', max: w * 0.6, rot: -3 });
  };
const SEPIA = '#3b2116';
/** Сепийная карточка: фон, виньетка и фигура. */
const print =
  (fig: Draw): Draw =>
  (g, w, h) => {
    g.fillStyle = '#eadfc6';
    g.fillRect(-4, -4, w + 8, h + 8);
    const m = w * 0.05,
      c = g.createRadialGradient(w / 2, h * 0.42, w * 0.1, w / 2, h * 0.5, h * 0.62);
    c.addColorStop(0, '#c9ab84');
    c.addColorStop(1, '#6b442c');
    g.fillStyle = c;
    g.fillRect(m, m, w - 2 * m, h - 2 * m);
    g.save();
    g.beginPath();
    g.rect(m, m, w - 2 * m, h - 2 * m);
    g.clip();
    fig(g, w, h);
    g.restore();
  };
/** Погрудный силуэт с мягким лицом. */
function bust(g: G, x: number, y: number, s: number, o: { face?: string; coat?: string; hat?: boolean; tache?: boolean; bun?: boolean; alpha?: number } = {}) {
  g.save();
  g.globalAlpha = o.alpha ?? 1;
  g.translate(x, y);
  g.scale(s, s);
  const e = (a: number, b: number, rx: number, ry: number, c: string) => {
    g.fillStyle = c;
    g.beginPath();
    g.ellipse(a, b, rx, ry, 0, 0, 7);
    g.fill();
  };
  const coat = o.coat ?? SEPIA;
  g.fillStyle = coat;
  g.beginPath();
  g.moveTo(-0.62, 1.4);
  g.bezierCurveTo(-0.62, 0.5, -0.3, 0.42, 0, 0.42);
  g.bezierCurveTo(0.3, 0.42, 0.62, 0.5, 0.62, 1.4);
  g.fill();
  e(0, 0.33, 0.12, 0.2, '#b48e6a');
  if (o.bun) e(0, -0.42, 0.17, 0.14, SEPIA);
  e(0, -0.09, 0.3, 0.33, SEPIA);
  e(0, 0, 0.235, 0.31, o.face ?? '#dcc09a');
  e(0.1, 0.03, 0.12, 0.26, 'rgba(110,70,40,.22)');
  for (const q of [-0.09, 0.09]) {
    e(q, -0.03, 0.028, 0.018, SEPIA);
    ln(g, [q - 0.045, -0.085, q + 0.045, -0.09], SEPIA, 0.018);
  }
  ln(g, [0.0, -0.01, 0.018, 0.075, -0.012, 0.082], 'rgba(80,45,25,.6)', 0.014);
  ln(g, [-0.05, 0.155, 0.05, 0.155], '#6e3c28', 0.022);
  if (o.tache) for (const q of [-1, 1]) ln(g, [0, 0.115, q * 0.08, 0.12, q * 0.16, 0.08], SEPIA, 0.045);
  e(0, 0.47, 0.17, 0.06, '#e6d8bc');
  if (o.hat) {
    g.fillStyle = SEPIA;
    g.fillRect(-0.2, -0.66, 0.4, 0.42);
    e(0, -0.25, 0.36, 0.05, SEPIA);
  }
  g.restore();
}
function paw(g: G, x: number, y: number, s: number, a: number) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  for (const [p, q, rx, ry] of [
    [0, 0.12, 0.3, 0.23],
    [-0.33, -0.17, 0.11, 0.15],
    [-0.12, -0.34, 0.11, 0.16],
    [0.12, -0.34, 0.11, 0.16],
    [0.33, -0.17, 0.11, 0.15],
  ]) {
    g.beginPath();
    g.ellipse(p * s, q * s, rx * s, ry * s, 0, 0, 7);
    g.fill();
  }
  g.restore();
}
/** Негатив для стойки: светлое и тёмное поменялись местами. */
const neg =
  (o: Parameters<typeof bust>[4]): Draw =>
  (g, w, h) => {
    g.fillStyle = '#8d8a80';
    g.fillRect(-4, -4, w + 8, h + 8);
    const c = g.createRadialGradient(w / 2, h * 0.4, w * 0.1, w / 2, h * 0.5, h * 0.7);
    c.addColorStop(0, '#6a675f');
    c.addColorStop(1, '#a9a59a');
    g.fillStyle = c;
    g.fillRect(w * 0.04, h * 0.03, w * 0.92, h * 0.94);
    bust(g, w / 2, h * 0.42, w * 0.62, { coat: '#cdc9bd', face: '#1b1a1c', ...o });
  };
const staff = (g: G, w: number, h: number, seed: number, title = '') => {
  aged(g, w, h, '#ece2c9', seed, 4);
  const r = rng(seed);
  if (title) t(g, title, w / 2, h * 0.06, h * 0.045, { bold: true, max: w * 0.8 });
  for (let i = 0; i < 6; i++) {
    const y = h * (0.13 + i * 0.145),
      s = h * 0.0135;
    for (let j = 0; j < 5; j++) ln(g, [w * 0.07, y + j * s, w * 0.93, y + j * s], 'rgba(50,35,25,.75)', 0.9);
    for (const x of [0.07, 0.355, 0.64, 0.93]) ln(g, [w * x, y, w * x, y + 4 * s], '#3a2a20', 1.2);
    // вальс: бас на раз, два аккорда
    for (let b = 0; b < 3; b++)
      for (let k = 0; k < 3; k++) {
        const x = w * (0.12 + b * 0.286 + k * 0.08),
          q = y + (k ? r() * 2.2 : 3.1 + r()) * s;
        g.fillStyle = '#2a1d18';
        g.beginPath();
        g.ellipse(x, q, s * 0.85, s * 0.6, -0.4, 0, 7);
        g.fill();
        ln(g, [x + s * 0.75, q, x + s * 0.75, q - s * 3], '#2a1d18', 1.2);
      }
  }
};
const cal: Draw = (g, w, h) => {
  aged(g, w, h, '#efe5cd', 11, 4);
  g.fillStyle = '#7c2a20';
  g.fillRect(w * 0.05, h * 0.04, w * 0.9, h * 0.2);
  t(g, 'OCTOBRE', w / 2, h * 0.115, h * 0.095, { bold: true, color: '#f2e6ca', max: w * 0.8 });
  t(g, '1896', w / 2, h * 0.195, h * 0.055, { color: '#f2e6ca' });
  'L M M J V S D'.split(' ').forEach((d, i) => t(g, d, w * (0.11 + i * 0.13), h * 0.3, h * 0.045, { bold: true, color: i === 6 ? RED : BROWN }));
  // первое октября 1896 года — четверг
  for (let d = 1; d <= 31; d++) {
    const c = (d + 2) % 7,
      row = Math.floor((d + 2) / 7),
      x = w * (0.11 + c * 0.13),
      y = h * (0.385 + row * 0.088);
    t(g, String(d), x, y, h * 0.055, { color: c === 6 ? RED : BROWN });
    if (d < 20 && d !== 6) ln(g, [x - w * 0.035, y + h * 0.022, x + w * 0.035, y - h * 0.022], 'rgba(40,50,79,.6)', 1.6);
    if (d === 6 || d === 24) {
      g.strokeStyle = d === 6 ? BLUE : RED;
      g.lineWidth = 2.2;
      g.beginPath();
      g.ellipse(x, y, w * 0.055, h * 0.036, 0.2, 0, 6.8);
      g.stroke();
    }
  }
  t(g, '6: le Tsar, rues barrées', w * 0.07, h * 0.87, h * 0.052, { hand: true, align: 'left', max: w * 0.86 });
  t(g, '24: le vitrier, enfin', w * 0.07, h * 0.935, h * 0.052, { hand: true, align: 'left', color: RED, max: w * 0.86 });
};
const chart: Draw = (g, w, h) => {
  aged(g, w, h, '#ebe1c8', 21, 3);
  g.globalAlpha = 0.3;
  for (let x = 0.12; x < 0.96; x += 0.056) ln(g, [w * x, h * 0.18, w * x, h * 0.84], '#7a8fa0', 0.8);
  for (let y = 0.18; y < 0.86; y += 0.073) ln(g, [w * 0.12, h * y, w * 0.96, h * y], '#7a8fa0', 0.8);
  g.globalAlpha = 1;
  t(g, 'PATIENCE', w / 2, h * 0.09, h * 0.1, { bold: true });
  ln(g, [w * 0.12, h * 0.16, w * 0.12, h * 0.84, w * 0.96, h * 0.84], BROWN, 2.4);
  const p: number[] = [];
  for (let i = 0; i <= 30; i++) {
    const k = i / 30;
    p.push(w * (0.12 + 0.8 * k), h * (0.84 - 0.62 / (1 + Math.exp(-(k - 0.42) * 10))));
  }
  g.fillStyle = 'rgba(160,40,24,.2)';
  g.fillRect(w * 0.5, h * 0.18, w * 0.16, h * 0.66);
  ln(g, p, RED, 3);
  t(g, 'ici!', w * 0.58, h * 0.72, h * 0.1, { hand: true, color: RED, rot: -6 });
  t(g, 'trop tôt', w * 0.26, h * 0.6, h * 0.085, { hand: true });
  t(g, 'trop tard', w * 0.82, h * 0.5, h * 0.085, { hand: true });
  t(g, 'temps', w * 0.88, h * 0.92, h * 0.07);
  t(g, 'densité', w * 0.055, h * 0.45, h * 0.07, { rot: -90 });
};
const TONES: [string, string, string][] = [
  ['#c06a3a', '#7e3517', 'sans or'],
  ['#a5694a', '#5a2c18', 'brun'],
  ['#8d6456', '#452420', 'chocolat'],
  ['#7d6266', '#35202b', 'prune'],
  ['#78808c', '#262c3a', 'ardoise'],
];
const tones: Draw = (g, w, h) => {
  aged(g, w, h, '#efe6d0', 31, 2);
  t(g, 'Virage à l’or', w * 0.05, h * 0.13, h * 0.15, { hand: true, align: 'left' });
  TONES.forEach(([a, b, n], i) => {
    const x = w * (0.035 + i * 0.19),
      q = w * 0.17,
      c = g.createLinearGradient(x, h * 0.25, x, h * 0.76);
    c.addColorStop(0, '#eadcc4');
    c.addColorStop(0.35, a);
    c.addColorStop(1, b);
    g.fillStyle = c;
    g.fillRect(x, h * 0.25, q, h * 0.51);
    t(g, n, x + q / 2, h * 0.86, h * 0.115, { hand: true, max: q * 1.04, color: i === 3 ? RED : BLUE });
  });
  const x = w * (0.035 + 3 * 0.19);
  ln(g, [x - 3, h * 0.23, x + w * 0.17 + 3, h * 0.22, x + w * 0.17 + 4, h * 0.78, x - 4, h * 0.785, x - 3, h * 0.23], RED, 2.4);
};
const dial: Draw = (g, w, h) => {
  g.fillStyle = '#f3ecda';
  g.fillRect(-4, -4, w + 8, h + 8);
  const R = w / 2;
  g.save();
  g.translate(R, R);
  for (let i = 0; i < 60; i++) {
    const a = (i * Math.PI) / 30,
      k = i % 5 ? 0.9 : 0.86;
    ln(g, [Math.sin(a) * R * k, -Math.cos(a) * R * k, Math.sin(a) * R * 0.95, -Math.cos(a) * R * 0.95], '#1d1a1c', i % 5 ? 1 : 2.2);
  }
  ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((s, i) => {
    const a = (i * Math.PI) / 6;
    t(g, s, Math.sin(a) * R * 0.7, -Math.cos(a) * R * 0.7, R * 0.2, { bold: true, color: '#1d1a1c' });
  });
  // тонкая трещина эмали
  ln(g, [R * 0.2, R * 0.1, R * 0.5, R * 0.32, R * 0.62, R * 0.7], 'rgba(60,50,40,.4)', 1);
  g.restore();
};
/** Страница журнала заказов. */
const ledger =
  (rows: [string, string, string][], head: string, seed: number): Draw =>
  (g, w, h) => {
    aged(g, w, h, '#eee4cc', seed, 2);
    t(g, head, w / 2, h * 0.055, h * 0.045, { bold: true, max: w * 0.8 });
    for (let y = 0.12; y < 0.97; y += 0.057) ln(g, [w * 0.05, h * y, w * 0.95, h * y], 'rgba(90,120,150,.4)', 0.9);
    for (const x of [0.17, 0.74]) ln(g, [w * x, h * 0.1, w * x, h * 0.96], 'rgba(170,60,50,.45)', 1);
    rows.forEach(([a, b, c], i) => {
      const y = h * (0.15 + i * 0.057);
      t(g, a, w * 0.11, y, h * 0.043, { hand: true, max: w * 0.11 });
      t(g, b, w * 0.19, y, h * 0.046, { hand: true, align: 'left', max: w * 0.53 });
      t(g, c, w * 0.76, y, h * 0.043, { hand: true, align: 'left', max: w * 0.19, color: c === 'refait' ? RED : BLUE });
    });
  };
/** Картон ателье: поле, рамка, тиснение. */
const mount =
  (base: string, ink: string): Draw =>
  (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(-4, -4, w + 8, h + 8);
    ln(g, [w * 0.05, h * 0.035, w * 0.95, h * 0.035, w * 0.95, h * 0.965, w * 0.05, h * 0.965, w * 0.05, h * 0.035], ink, 1.8);
    t(g, 'Vve Perrin', w * 0.09, h * 0.915, h * 0.06, { hand: true, align: 'left', color: ink });
    t(g, 'PARIS', w * 0.91, h * 0.915, h * 0.042, { bold: true, align: 'right', color: ink });
  };
const seal: Draw = (g, w, h) => {
  g.fillStyle = '#efe6d2';
  g.fillRect(-4, -4, w + 8, h + 8);
  const ring = (dx: number, c: string) => {
    g.save();
    g.translate(dx, dx);
    for (const q of [0.42, 0.33]) {
      g.strokeStyle = c;
      g.lineWidth = h * 0.02;
      g.beginPath();
      g.ellipse(w / 2, h / 2, h * q * 1.25, h * q, 0, 0, 7);
      g.stroke();
    }
    t(g, 'PERRIN', w / 2, h * 0.43, h * 0.19, { bold: true, color: c });
    t(g, 'PARIS', w / 2, h * 0.62, h * 0.12, { bold: true, color: c });
    g.restore();
  };
  ring(1.6, '#fffaf0');
  ring(0, 'rgba(120,95,60,.55)');
};
const page = (w: number, h: number, dens: number, draw: Draw): Page => ({ w, h, dens, draw });
const lab = (a: string, b?: string, o?: Parameters<typeof label>[2]) => page(0.046, 0.033, 3400, label(a, b, o));
export const PAGES: Record<string, Page> = {
  pyro: lab('Pyrogallol', 'TOXIQUE', { poison: true }),
  soude: lab('Soude', 'CARBONATE'),
  hypo: lab('Hyposulfite', 'DE SOUDE'),
  bromure: lab('Bromure', 'DE POTASSIUM'),
  alun: lab('Alun', 'POUR L’ÉTÉ'),
  craie: lab('Craie lavée', 'POUR L’OR'),
  eau: lab('Eau distillée', 'NE PAS BOIRE'),
  vernis: lab('Vernis', 'À NÉGATIFS', { base: '#e3cfa0' }),
  cognac: lab('Cognac', 'USAGE PHOTOGRAPHIQUE', { base: '#e8d3a4', frame: RED }),
  what: lab('???', 'NE PAS JETER', { base: '#ddd0b2' }),
  or: lab('Or', 'CHLORURE', { base: '#f1dfa8' }),
  colle: lab('Colle', 'AMIDON'),
  p1: page(0.105, 0.034, 3600, plaque('1', 'RÉVÉLATEUR', 'doucement, comme un berceau')),
  p2: page(0.105, 0.034, 3600, plaque('2', 'EAU', 'changer souvent')),
  p3: page(0.105, 0.034, 3600, plaque('3', 'FIXATEUR', 'jamais dans le 1!')),
  p4: page(0.105, 0.034, 3600, plaque('4', 'BAIN D’OR', 'surveiller les demi-teintes')),
  rules: page(0.21, 0.29, 1900, letter(['1. On frappe. Toujours.', '2. La main du fixateur', '    ne touche pas au révélateur.', '3. On berce la cuvette,', '    on ne la secoue pas.', '4. On compte à voix haute.', '5. Manqué? On refait.', '    Caché? Jamais.'], { head: 'CHAMBRE NOIRE', sign: 'Vve Perrin', seed: 5 })),
  lampnote: page(0.095, 0.07, 3000, letter(['Regarder', 'à travers,', 'pas dessus.'], { seed: 8, base: '#e6d6b0' })),
  chart: page(0.21, 0.155, 2000, chart),
  calendar: page(0.17, 0.24, 1900, cal),
  bye: page(0.12, 0.09, 2400, letter(['Madame, je pars tourner', 'la manivelle au', 'cinématographe.', 'Le tablier est propre,', 'enfin presque.'], { sign: 'Gaston', seed: 13 })),
  tones: page(0.15, 0.062, 3400, tones),
  dial: page(0.047, 0.047, 5200, dial),
  crate: page(0.24, 0.055, 1700, (g, w, h) => {
    g.fillStyle = '#a77c4c';
    g.fillRect(-4, -4, w + 8, h + 8);
    t(g, 'PLAQUES SÈCHES', w / 2, h * 0.32, h * 0.42, { bold: true, color: '#2c1a10', max: w * 0.94 });
    t(g, 'FRAGILE · HAUT', w / 2, h * 0.76, h * 0.3, { bold: true, color: RED, max: w * 0.8 });
  }),
  box13: page(0.13, 0.034, 2600, (g, w, h) => {
    aged(g, w, h, '#d9c08a', 17, 2);
    ln(g, [4, 4, w - 4, 4, w - 4, h - 4, 4, h - 4, 4, 4], '#3a2416', 2);
    t(g, 'L’AURORE', w * 0.27, h * 0.4, h * 0.36, { bold: true, max: w * 0.42 });
    t(g, '12 plaques 13 × 18', w * 0.27, h * 0.75, h * 0.23, { max: w * 0.42 });
    t(g, 'ouvrir au rouge!', w * 0.73, h * 0.5, h * 0.36, { hand: true, color: RED, max: w * 0.45, rot: -3 });
  }),
  box9: page(0.1, 0.03, 2600, (g, w, h) => {
    aged(g, w, h, '#8f9c86', 19, 2);
    ln(g, [4, 4, w - 4, 4, w - 4, h - 4, 4, h - 4, 4, 4], '#26302a', 2);
    t(g, 'VIDE?', w * 0.5, h * 0.52, h * 0.56, { hand: true, color: '#1d2433' });
  }),
  dryPaw: page(0.13, 0.18, 1500, print((g, w, h) => {
    bust(g, w * 0.5, h * 0.42, w * 0.6, { tache: true });
    g.fillStyle = 'rgba(38,18,10,.82)';
    paw(g, w * 0.55, h * 0.36, w * 0.36, 0.3);
    paw(g, w * 0.3, h * 0.78, w * 0.36, 0.15);
  })),
  dryTwo: page(0.13, 0.18, 1500, print((g, w, h) => {
    bust(g, w * 0.43, h * 0.42, w * 0.56, { hat: true, tache: true, alpha: 0.75 });
    bust(g, w * 0.62, h * 0.45, w * 0.54, { bun: true, alpha: 0.55 });
  })),
  dryChair: page(0.13, 0.18, 1500, print((g, w, h) => {
    const c = SEPIA;
    g.fillStyle = 'rgba(50,28,16,.35)';
    g.fillRect(0, h * 0.76, w, h);
    ln(g, [w * 0.36, h * 0.3, w * 0.36, h * 0.86], c, 5);
    ln(g, [w * 0.64, h * 0.3, w * 0.64, h * 0.86], c, 5);
    g.strokeStyle = c;
    g.lineWidth = 5;
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.36, w * 0.14, h * 0.13, 0, 0, 7);
    g.stroke();
    g.fillStyle = c;
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.59, w * 0.19, h * 0.035, 0, 0, 7);
    g.fill();
    // шляпа забыта
    g.fillRect(w * 0.42, h * 0.47, w * 0.16, h * 0.1);
    g.fillRect(w * 0.36, h * 0.555, w * 0.28, h * 0.018);
  })),
  dryLady: page(0.13, 0.18, 1500, print((g, w, h) => bust(g, w * 0.5, h * 0.44, w * 0.68, { bun: true, coat: '#54301f' }))),
  negA: page(0.09, 0.12, 1700, neg({ tache: true })),
  negB: page(0.09, 0.12, 1700, neg({ bun: true })),
  negC: page(0.09, 0.12, 1700, neg({ hat: true })),
  ledgerL: page(0.148, 0.208, 1900, ledger([['41', 'M. Dubreuil, notaire', 'payé'], ['42', 'le même, plus digne', 'refait'], ['43', 'Mlle Zoé, avec oiseau', 'payé'], ['44', 'l’oiseau, sans Mlle Zoé', 'payé'], ['45', 'deux jumeaux', 'payé'], ['46', 'un jumeau, deux fois', 'refait'], ['47', 'noces Lambert', 'payé'], ['48', 'belle-mère Lambert', 'à part'], ['49', 'M. Oudry, pompier', 'payé'], ['50', 'son casque', 'payé']], 'SEPTEMBRE', 23)),
  ledgerR: page(0.148, 0.208, 1900, ledger([['51', 'vitrier: douze carreaux', 'payé'], ['52', 'Mme Roche, profil', 'payé'], ['53', 'Mme Roche, l’autre', 'refait'], ['54', 'chien Azor, flou', 'refait'], ['55', 'chien Azor, endormi', 'payé'], ['56', 'Mlle Clémence, 11 h', '…'], ['57', 'famille, un enfant (!)', '…']], 'OCTOBRE', 29)),
  bill: page(0.1, 0.13, 2100, letter(['Douze carreaux, posés', 'après la trombe', 'du 10 septembre.', 'Le vent: gratuit.'], { head: 'VITRERIE DU TOIT', sign: 'Acquitté', seed: 33, base: '#dfd6be' })),
  flyer: page(0.1, 0.07, 2300, (g, w, h) => {
    aged(g, w, h, '#d9b7a0', 37, 2);
    t(g, 'VUES ANIMÉES', w / 2, h * 0.26, h * 0.2, { bold: true, max: w * 0.88 });
    ln(g, [w * 0.2, h * 0.41, w * 0.8, h * 0.41], BROWN, 1.6);
    t(g, 'le train arrive, le public part', w / 2, h * 0.55, h * 0.12, { max: w * 0.86 });
    t(g, 'entrée: 1 franc', w / 2, h * 0.76, h * 0.16, { bold: true, color: RED });
  }),
  cream: page(0.11, 0.165, 1700, mount('#eee2c6', '#9a7434')),
  green: page(0.11, 0.165, 1700, mount('#39493c', '#c9a659')),
  black: page(0.11, 0.165, 1700, mount('#1f1c1e', '#c9a659')),
  seal: page(0.075, 0.055, 2600, seal),
  album: page(0.15, 0.08, 1700, (g, w, h) => {
    g.fillStyle = '#7a2a22';
    g.fillRect(-4, -4, w + 8, h + 8);
    t(g, 'Nos Modèles', w / 2, h * 0.42, h * 0.42, { hand: true, color: '#e0b860', max: w * 0.9 });
    t(g, 'HONORABLES ET AUTRES', w / 2, h * 0.8, h * 0.15, { bold: true, color: '#d0a850', max: w * 0.9 });
  }),
  musicL: page(0.15, 0.22, 1450, (g, w, h) => staff(g, w, h, 41, 'VALSE DU CINQUIÈME ÉTAGE')),
  musicR: page(0.15, 0.22, 1450, (g, w, h) => {
    staff(g, w, h, 43);
    t(g, 'compter 4 s ici', w * 0.5, h * 0.36, h * 0.05, { hand: true, color: RED, rot: -4 });
    t(g, 'plus lent!', w * 0.68, h * 0.8, h * 0.05, { hand: true, color: RED, rot: 3 });
  }),
  freckles: page(0.1, 0.055, 2500, letter(['Taches de rousseur:', 'NE PAS retoucher.', 'Elle y tient.'], { seed: 47, base: '#e4d6b4' })),
};
/** Пятно с мягким краем: свет не меняет, только темнит. */
const blob =
  (c: string, a: number, hard = 0): Draw =>
  (g, w, h) => {
    g.translate(w / 2, h / 2);
    g.scale(w / 2, h / 2);
    const q = g.createRadialGradient(0, 0, hard, 0, 0, 1);
    q.addColorStop(0, `rgba(${c},${a})`);
    q.addColorStop(0.45, `rgba(${c},${a * 0.6})`);
    q.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = q;
    g.beginPath();
    g.arc(0, 0, 1, 0, 7);
    g.fill();
  };
export const STAINS = {
  shade: { w: 96, h: 96, draw: blob('8,5,4', 0.62, 0.35) },
  /** Мокрое кольцо от донышка: разорвано там, где протёрли. */
  ring: {
    w: 128, h: 128,
    draw: (g: G, w: number, h: number) => {
      const r = rng(5);
      for (let i = 0; i < 90; i++) {
        const a = (i / 90) * 5.5 + 0.4,
          q = w * (0.41 + (r() - 0.5) * 0.018);
        g.strokeStyle = `rgba(22,7,3,${0.4 + r() * 0.35})`;
        g.lineWidth = w * (0.018 + r() * 0.022);
        g.beginPath();
        g.arc(w / 2, h / 2, q, a, a + 0.09);
        g.stroke();
      }
    },
  },
  /** Лужица с тёмной каймой. */
  puddle: {
    w: 160, h: 112,
    draw: (g: G, w: number, h: number) => {
      g.beginPath();
      for (let i = 0; i <= 60; i++) {
        const a = (i / 60) * Math.PI * 2,
          k = 0.8 + 0.1 * Math.sin(a * 3 + 1) + 0.07 * Math.sin(a * 5);
        g.lineTo(w / 2 + Math.cos(a) * w * 0.46 * k, h / 2 + Math.sin(a) * h * 0.46 * k);
      }
      g.closePath();
      g.fillStyle = 'rgba(16,6,3,.34)';
      g.fill();
      g.strokeStyle = 'rgba(14,5,2,.5)';
      g.lineWidth = 2.5;
      g.stroke();
    },
  },
  /** Дорожка капель от ванночки к ванночке. */
  trail: {
    w: 220, h: 60,
    draw: (g: G, w: number, h: number) => {
      const r = rng(9);
      for (let i = 0; i < 22; i++) {
        const q = 1.5 + r() * r() * 7;
        g.fillStyle = `rgba(26,8,3,${0.3 + r() * 0.35})`;
        g.beginPath();
        g.ellipse(10 + (i / 22) * (w - 20) + r() * 6, h / 2 + (r() - 0.5) * h * 0.62, q * 1.2, q, 0, 0, 7);
        g.fill();
      }
    },
  },
  /** Отпечатки пальцев: пирогаллол не отмывается. */
  fingers: {
    w: 128, h: 72,
    draw: (g: G, w: number, h: number) => {
      [[0.16, 0.5, -0.25], [0.38, 0.36, -0.08], [0.6, 0.36, 0.08], [0.82, 0.48, 0.22]].forEach(([x, y, a]) => {
        g.save();
        g.translate(w * x, h * y);
        g.rotate(a);
        for (let i = 1; i < 6; i++) {
          g.strokeStyle = `rgba(38,11,3,${0.66 - i * 0.05})`;
          g.lineWidth = 1.7;
          g.beginPath();
          g.ellipse(0, 0, i * 1.9, i * 3.1, 0, 0, 7);
          g.stroke();
        }
        g.fillStyle = 'rgba(40,12,4,.34)';
        g.beginPath();
        g.ellipse(0, 0, 11, 17, 0, 0, 7);
        g.fill();
        g.restore();
      });
    },
  },
  ink: {
    w: 72, h: 72,
    draw: (g: G, w: number, h: number) => {
      const r = rng(21);
      g.fillStyle = 'rgba(18,22,48,.85)';
      g.beginPath();
      g.arc(w * 0.45, h * 0.5, w * 0.2, 0, 7);
      g.fill();
      for (let i = 0; i < 12; i++) {
        const a = r() * 7,
          q = 0.24 + r() * 0.2;
        g.beginPath();
        g.arc(w * (0.45 + Math.cos(a) * q), h * (0.5 + Math.sin(a) * q), 1 + r() * 3.4, 0, 7);
        g.fill();
      }
    },
  },
} satisfies Record<string, { w: number; h: number; draw: Draw }>;

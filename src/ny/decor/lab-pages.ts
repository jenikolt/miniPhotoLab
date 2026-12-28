// Бумаги тёмной комнаты. Печатное — Oswald, от руки — Neucha: у каждого свой карандаш и свой наклон. Марки вымышлены.
import { rng } from '../../core/anim';
import { bare, blank, type Draw, type G, type Later } from './lab-pics';
export type { Draw, G };
interface Page { w: number; h: number; /** пикселей на метр */ dens: number; draw: Draw; /** снимок появится, когда загрузится плёнка */ later?: Later }
const HAND = '"Neucha", cursive',
  PRINT = '"Oswald", sans-serif',
  INK = '#201d1c',
  SOL = '#14224d',
  NELL = '#93170f',
  MAE = '#10402a',
  EIB = '#1f1b19',
  ROSA = '#5c1a50';
type Opt = { hand?: boolean; bold?: boolean; color?: string; align?: CanvasTextAlign; rot?: number; max?: number };
/** Строка: кегль px, не шире max. По умолчанию печатная и посередине. */
function t(g: G, s: string, x: number, y: number, px: number, o: Opt = {}) {
  const f = (q: number) => (g.font = o.hand ? `400 ${q}px ${HAND}` : `${o.bold ? 600 : 500} ${q}px ${PRINT}`);
  f(px);
  if (o.max) {
    const w = g.measureText(s).width;
    if (w > o.max) f((px * o.max) / w);
  }
  g.fillStyle = o.color ?? (o.hand ? SOL : INK);
  g.textAlign = o.align ?? 'center';
  g.textBaseline = 'middle';
  g.save();
  g.translate(x, y);
  g.rotate(((o.rot ?? 0) * Math.PI) / 180);
  g.fillText(s, 0, 0);
  // нажим карандаша: тонкий шрифт иначе теряется с двух метров
  if (o.hand) {
    g.strokeStyle = g.fillStyle;
    g.lineWidth = px * 0.035;
    g.strokeText(s, 0, 0);
  }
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
const fill = (g: G, c: string, x: number, y: number, w: number, h: number) => ((g.fillStyle = c), g.fillRect(x, y, w, h));
/** Бумага: тон, пятна растворов, потемневшие края. */
function base(g: G, w: number, h: number, c = '#ebe4d2', seed = 1, spots = 3) {
  fill(g, c, -4, -4, w + 8, h + 8);
  const r = rng(seed),
    m = Math.min(w, h);
  for (let i = 0; i < spots; i++) {
    const x = r() * w,
      y = r() * h,
      q = m * (0.06 + r() * 0.16),
      e = g.createRadialGradient(x, y, 0, x, y, q);
    e.addColorStop(0, 'rgba(110,80,45,.10)');
    e.addColorStop(0.82, 'rgba(110,80,45,.17)');
    e.addColorStop(1, 'rgba(110,80,45,0)');
    g.fillStyle = e;
    g.fillRect(0, 0, w, h);
  }
  g.strokeStyle = 'rgba(90,65,35,.18)';
  g.lineWidth = m * 0.03;
  g.strokeRect(0, 0, w, h);
}
/** Полоска малярной ленты с именем. */
const tape =
  (s: string, color: string, rot = 0, c = '#e2d3a6'): Draw =>
  (g, w, h) => {
    base(g, w, h, c, s.length * 5, 2);
    t(g, s, w / 2, h * 0.54, h * 0.86, { hand: true, color, rot, max: w * 0.9 });
  };
/** Ярлык от руки: название, под ним приписка другой рукой. */
const label =
  (main: string, sub = '', o: { c?: string; color?: string; by?: string; band?: string } = {}): Draw =>
  (g, w, h) => {
    base(g, w, h, o.c ?? '#f0ead9', main.length * 3 + sub.length, 2);
    if (o.band) fill(g, o.band, 0, 0, w, h * 0.13);
    const top = o.band ? 0.06 : 0;
    t(g, main, w / 2, h * ((sub ? 0.36 : 0.52) + top), h * 0.42, { hand: true, color: o.color ?? INK, max: w * 0.88, rot: -1.5 });
    if (sub) t(g, sub, w / 2, h * (0.72 + top), h * 0.25, { hand: true, color: o.by ?? NELL, max: w * 0.86, rot: 1 });
    // потёк от горлышка
    const x = w * (0.62 + ((main.length * 7) % 5) * 0.06);
    fill(g, 'rgba(105,66,24,.22)', x, 0, w * 0.035, h * (0.45 + ((main.length * 13) % 5) / 9));
  };
/** Эмалевая табличка у ванночки. */
const plaque =
  (n: string, name: string, hint: string): Draw =>
  (g, w, h) => {
    fill(g, '#f1ede2', -4, -4, w + 8, h + 8);
    fill(g, '#23262b', 0, 0, h * 0.9, h);
    t(g, n, h * 0.45, h * 0.53, h * 0.74, { bold: true, color: '#f1ede2' });
    t(g, name, h * 1.08, h * 0.35, h * 0.44, { bold: true, align: 'left', max: w - h * 1.25 });
    t(g, hint, h * 1.08, h * 0.76, h * 0.33, { hand: true, color: SOL, align: 'left', max: w - h * 1.25 });
    g.fillStyle = '#33302e';
    g.beginPath();
    g.ellipse(w - 2, h - 2, h * 0.11, h * 0.08, -0.5, 0, 7);
    g.fill();
  };
type Row = [s: string, color?: string, dx?: number, rot?: number];
/** Записка: строки одна под другой. */
const note =
  (rows: Row[], o: { c?: string; seed?: number; lined?: boolean; head?: string } = {}): Draw =>
  (g, w, h) => {
    base(g, w, h, o.c, o.seed ?? 3);
    const n = rows.length + (o.head ? 1.35 : 0),
      s = (h * 0.88) / n;
    let y = h * 0.06 + s * 0.5;
    if (o.head) {
      t(g, o.head, w / 2, y + s * 0.1, s * 0.86, { bold: true, max: w * 0.88 });
      y += s * 1.35;
    }
    for (const [q, c, dx = 0, rot = 0] of rows) {
      if (o.lined) ln(g, [0, y + s * 0.42, w, y + s * 0.42], 'rgba(70,100,140,.28)', 1);
      t(g, q, w * (0.07 + dx), y, s * 0.88, { hand: true, align: 'left', max: w * (0.88 - dx), color: c ?? SOL, rot });
      y += s;
    }
  };
const rules: Draw = (g, w, h) => {
  base(g, w, h, '#eee8d8', 17, 5);
  t(g, 'ПРАВИЛА ТЁМНОЙ КОМНАТЫ', w / 2, h * 0.052, h * 0.05, { bold: true, max: w * 0.88 });
  ln(g, [w * 0.06, h * 0.085, w * 0.94, h * 0.085], INK, h * 0.004);
  const R: [string, string, string, number][] = [
    ['1. Занавесей две. Сначала одна, потом другая.', '«Обе сразу» это тоже способ. Плохой. Мэй', MAE, 0.12],
    ['2. Белый свет: только спросив всех.', 'Спросил. Все спали. Эйб', EIB, 0.3],
    ['3. Щипцы из закрепителя в проявитель не носить.', 'НИКОГДА. Сол', SOL, 0.5],
    ['4. В тёмной комнате не курить.', 'А думать как?  В лофте думай!', NELL, 0.22],
    ['5. Не свистеть.', 'Симфонии можно. Собрание, 6 : 5', ROSA, 0.32],
    ['6. Чужой кружок без спроса не брать.', 'ГДЕ МОЙ КОТ??? Нелл', NELL, 0.36],
    ['7. Чужой отпечаток не ругать, пока мокрый.', 'Высохнет, поговорим. Сол', SOL, 0.4],
    ['8. 25 центов в день. Банка у Мэй. Она считает.', 'Был должен. Отдал. Горжусь. Марв', EIB, 0.18],
  ];
  R.forEach(([a, b, c, dx], i) => {
    const y = h * (0.128 + i * 0.098);
    t(g, a, w * 0.06, y, h * 0.032, { align: 'left', max: w * 0.88 });
    t(g, b, w * dx, y + h * 0.042, h * 0.043, { hand: true, align: 'left', color: c, max: w * (0.95 - dx), rot: -1.2 + (i % 3) });
    if (i === 4) ln(g, [w * 0.05, y + 1, w * 0.3, y - 2], ROSA, h * 0.005);
    if (i === 2) for (const q of [0, 0.007]) ln(g, [w * dx, y + h * (0.066 + q), w * 0.9, y + h * (0.063 + q)], SOL, h * 0.003);
  });
  t(g, '9. Кофе и проявитель: В РАЗНОЙ ПОСУДЕ!', w / 2, h * 0.93, h * 0.05, { hand: true, color: NELL, max: w * 0.9, rot: -1.5 });
};
const chart: Draw = (g, w, h) => {
  base(g, w, h, '#e9e3cf', 23, 4);
  t(g, 'СКОЛЬКО ДЕРЖАТЬ', w / 2, h * 0.07, h * 0.085, { hand: true, max: w * 0.86 });
  t(g, 'проявитель, пока качаешь', w / 2, h * 0.14, h * 0.05, { hand: true, color: EIB, max: w * 0.8 });
  const R = [['16°', '2 мин 20'], ['18°', '1 мин 50'], ['20°', '1 мин 30'], ['22°', '1 мин 10'], ['24°', 'как повезёт']];
  R.forEach(([a, b], i) => {
    const y = h * (0.225 + i * 0.078);
    if (i === 2) fill(g, 'rgba(190,40,30,.18)', w * 0.06, y - h * 0.037, w * 0.88, h * 0.074);
    t(g, a, w * 0.24, y, h * 0.066, { hand: true });
    t(g, b, w * 0.64, y, h * 0.066, { hand: true, max: w * 0.5 });
    ln(g, [w * 0.06, y + h * 0.039, w * 0.94, y + h * 0.041], 'rgba(28,47,99,.5)', 1.4);
  });
  ln(g, [w * 0.4, h * 0.18, w * 0.405, h * 0.575], 'rgba(28,47,99,.6)', 1.6);
  ln(g, [w * 0.93, h * 0.36, w * 0.99, h * 0.38, w * 0.93, h * 0.4], NELL, 2.4);
  [['стоп', 'полминуты'], ['закрепитель', '10 минут'], ['вода', 'час. Да, час']].forEach(([a, b], i) => {
    t(g, a, w * 0.08, h * (0.65 + i * 0.065), h * 0.056, { hand: true, align: 'left', color: MAE });
    t(g, b, w * 0.92, h * (0.65 + i * 0.065), h * 0.056, { hand: true, align: 'right', color: MAE });
  });
  t(g, 'Август, 39 градусов в тени:', w / 2, h * 0.87, h * 0.05, { hand: true, color: NELL, max: w * 0.86, rot: -1 });
  t(g, 'лёд класть СНАРУЖИ ванночки!', w / 2, h * 0.93, h * 0.056, { hand: true, color: NELL, max: w * 0.9, rot: -1 });
};
/** Щит кружков: белёная доска, на ней обведены контуры. Место №6 пустует: этим кружком работает игрок. */
const board: Draw = (g, w, h) => {
  base(g, w, h, '#ded8c6', 41, 5);
  const m = w / 0.5,
    X = (i: number) => (0.04 + i * 0.07) * m,
    names: [string, string][] = [['Сол', SOL], ['Нелл', NELL], ['Мэй', MAE], ['Эйб', EIB], ['Роза', ROSA], ['общий', INK], ['Марв', EIB]];
  names.forEach(([s, c], i) => t(g, s, X(i), h * (0.88 + (i % 2) * 0.05), m * 0.026, { hand: true, color: c, max: m * 0.066, rot: ((i * 5) % 7) - 3 }));
  // контур пропавшего кружка
  g.setLineDash([m * 0.007, m * 0.005]);
  g.strokeStyle = '#5a5148';
  g.lineWidth = m * 0.0022;
  g.beginPath();
  g.moveTo(X(5), h * 0.03);
  g.lineTo(X(5), h * 0.5);
  g.stroke();
  g.beginPath();
  g.arc(X(5), h * 0.5 + m * 0.021, m * 0.021, 0, 7);
  g.stroke();
  g.setLineDash([]);
  t(g, 'взял?', X(5), h * 0.7, m * 0.023, { hand: true, color: NELL, rot: -8 });
  t(g, 'верни!', X(5), h * 0.76, m * 0.023, { hand: true, color: NELL, rot: -8 });
};
const dial: Draw = (g, w, h) => {
  fill(g, '#15171a', -4, -4, w + 8, h + 8);
  const R = w / 2;
  g.save();
  g.translate(R, R);
  for (let i = 0; i < 60; i++) {
    const a = (i * Math.PI) / 30;
    if (i % 5) ln(g, [Math.sin(a) * R * 0.86, -Math.cos(a) * R * 0.86, Math.sin(a) * R * 0.9, -Math.cos(a) * R * 0.9], '#b9c3a4', 1.4);
  }
  for (let i = 1; i <= 12; i++) t(g, String(i), Math.sin((i * Math.PI) / 6) * R * 0.6, -Math.cos((i * Math.PI) / 6) * R * 0.6 + R * 0.02, R * 0.21, { bold: true, color: '#e3ecc6' });
  t(g, 'СПЕШАТ НА 4 МИН', 0, R * 0.32, R * 0.075, { color: '#9aa386' });
  g.restore();
};
/** Деревянная линейка в дюймах: прибита к краю стола. */
const ruler: Draw = (g, w, h) => {
  base(g, w, h, '#8f7040', 9, 6);
  for (let i = 0; i <= 18 * 8; i++) {
    const x = (i / 144) * w,
      k = i % 8 === 0 ? 0.62 : i % 4 === 0 ? 0.42 : 0.26;
    ln(g, [x, 0, x, h * k], '#2a1f14', i % 8 ? 1 : 1.8);
    if (i % 8 === 0 && i && i < 144) t(g, String(i / 8), x + h * 0.3, h * 0.58, h * 0.46, { color: '#2a1f14' });
  }
  t(g, 'ПРИБИТА. УНОСИЛИ ЧЕТЫРЕЖДЫ', w * 0.5, h * 0.82, h * 0.34, { hand: true, color: NELL });
};
const wedge: Draw = (g, w, h) => {
  fill(g, '#f0eee8', -4, -4, w + 8, h + 8);
  for (let i = 0; i < 10; i++) {
    const v = Math.round(238 * Math.pow(1 - i / 9, 1.25) + 9),
      y = h * (0.02 + i * 0.096);
    fill(g, `rgb(${v},${v},${v})`, w * 0.08, y, w * 0.84, h * 0.09);
    t(g, String(i + 1), w * 0.24, y + h * 0.046, h * 0.04, { color: i < 5 ? '#222' : '#ddd' });
  }
};
const map: Draw = (g, w, h) => {
  base(g, w, h, '#efe9da', 12, 2);
  // чертёж печати: где придержать, где добавить
  g.strokeStyle = SOL;
  g.lineWidth = 2;
  g.strokeRect(w * 0.08, h * 0.07, w * 0.84, h * 0.42);
  g.beginPath();
  g.ellipse(w * 0.4, h * 0.31, w * 0.13, h * 0.1, 0, 0, 7);
  g.stroke();
  ln(g, [w * 0.08, h * 0.19, w * 0.92, h * 0.15], SOL, 1.6);
  t(g, '+20', w * 0.76, h * 0.115, h * 0.075, { hand: true, color: NELL });
  t(g, '−6', w * 0.4, h * 0.31, h * 0.085, { hand: true, color: NELL });
  t(g, 'лицо: 6 придержать', w * 0.07, h * 0.6, h * 0.082, { hand: true, align: 'left', max: w * 0.88 });
  t(g, 'небо: ещё 20', w * 0.07, h * 0.7, h * 0.082, { hand: true, align: 'left', max: w * 0.88 });
  t(g, 'рукой ШЕВЕЛИТЬ', w * 0.07, h * 0.82, h * 0.09, { hand: true, align: 'left', max: w * 0.88 });
  ln(g, [w * 0.07, h * 0.88, w * 0.8, h * 0.87], SOL, 2);
};
const boxTop =
  (left: string, c = '#2a3350'): Draw =>
  (g, w, h) => {
    base(g, w, h, '#e9e2cd', left.length, 2);
    fill(g, c, 0, 0, w * 0.3, h);
    g.fillStyle = '#efe6c8';
    g.beginPath();
    g.arc(w * 0.15, h * 0.5, h * 0.3, 0, 7);
    g.fill();
    g.fillStyle = c;
    g.beginPath();
    g.arc(w * 0.18, h * 0.44, h * 0.26, 0, 7);
    g.fill();
    t(g, '«ПОЛНОЧЬ»', w * 0.64, h * 0.27, h * 0.36, { bold: true, max: w * 0.62 });
    t(g, 'БУМАГА ДЛЯ УВЕЛИЧЕНИЙ 8 × 10', w * 0.64, h * 0.54, h * 0.17, { max: w * 0.62 });
    t(g, left, w * 0.64, h * 0.79, h * 0.28, { hand: true, color: NELL, max: w * 0.62, rot: -1 });
  };
const strip: Draw = (g, w, h) => {
  fill(g, '#efede6', -4, -4, w + 8, h + 8);
  // пять выдержек одной вывески: слишком светло … слишком темно
  for (let i = 0; i < 5; i++) {
    const v = [226, 186, 128, 74, 30][i],
      y = h * (0.02 + i * 0.192);
    fill(g, `rgb(${v},${v},${v})`, w * 0.07, y, w * 0.86, h * 0.188);
    fill(g, `rgba(12,12,12,${0.18 + i * 0.2})`, w * 0.2, y + h * 0.03, w * 0.22, h * 0.158);
    fill(g, `rgba(12,12,12,${0.12 + i * 0.2})`, w * 0.55, y + h * 0.07, w * 0.3, h * 0.12);
    t(g, ['5', '8', '12', '18', '27'][i], w * 0.8, y + h * 0.035, h * 0.045, { hand: true, color: '#d0281e' });
  }
  ln(g, [w * 0.04, h * 0.41, w * 0.96, h * 0.4, w * 0.97, h * 0.59, w * 0.03, h * 0.595, w * 0.04, h * 0.41], '#d0281e', 2.6);
};
const P = (w: number, h: number, dens: number, draw: Draw): Page => ({ w, h, dens, draw });
export const PAGES = {
  rules: P(0.29, 0.39, 1420, rules),
  chart: P(0.22, 0.3, 1300, chart),
  board: P(0.5, 0.53, 900, board),
  dial: P(0.216, 0.216, 1100, dial),
  ruler: P(0.457, 0.026, 1900, ruler),
  wedge: P(0.034, 0.25, 1100, wedge),
  map: P(0.07, 0.1, 2300, map),
  strip: P(0.045, 0.2, 1500, strip),
  // места на полке
  sol: P(0.1, 0.019, 1900, tape('СОЛ. не трогать', SOL)),
  nell: P(0.085, 0.019, 1900, tape('НЕЛЛ', NELL, -2)),
  mae: P(0.075, 0.019, 1900, tape('Мэй', MAE)),
  eib: P(0.095, 0.019, 1900, tape('рядовой Эйб', EIB, 1)),
  rosa: P(0.08, 0.019, 1900, tape('Роза', ROSA, -1)),
  marv: P(0.12, 0.019, 1600, tape('Общее (и Марв)', EIB)),
  // ванночки
  p1: P(0.15, 0.036, 2000, plaque('1', 'ПРОЯВИТЕЛЬ', 'качать, а не трясти')),
  p2: P(0.15, 0.036, 2000, plaque('2', 'СТОП', 'полминуты, не меньше')),
  p3: P(0.15, 0.036, 2000, plaque('3', 'ЗАКРЕПИТЕЛЬ', 'минута, потом шнур')),
  p4: P(0.15, 0.036, 2000, plaque('4', 'ВОДА', 'и руки, и отпечаток')),
  // ярлыки
  dev: P(0.105, 0.075, 1300, label('Проявитель', 'не чай. Проверено', { band: '#b3261e' })),
  stop: P(0.105, 0.075, 1300, label('Уксус', 'не для салата!', { band: '#d9a21b', color: MAE })),
  fixer: P(0.105, 0.075, 1300, label('Закрепитель', 'свежий. Честно', { band: '#23457e', color: SOL })),
  fixer2: P(0.105, 0.075, 1300, label('Закрепитель?', 'понюхай сам', { band: '#23457e' })),
  metol: P(0.05, 0.042, 1700, label('Метол', 'мыть руки', { color: SOL })),
  hydro: P(0.05, 0.042, 1700, label('Гидрохинон', 'Сол, 3 окт.', { color: SOL, by: SOL })),
  brom: P(0.05, 0.042, 1700, label('Бромид', 'щепотка!', { color: SOL })),
  soda: P(0.05, 0.042, 1700, label('Сода', 'не в пирог', { color: ROSA })),
  soap: P(0.05, 0.042, 1700, label('Мыло', 'исчезает', { color: MAE, by: MAE })),
  what: P(0.05, 0.042, 1700, label('???', 'Марв, твоё?', { color: EIB })),
  hypo: P(0.13, 0.07, 1200, label('ГИПОСУЛЬФИТ', '5 фунтов, было', { color: INK, by: EIB })),
  cookies: P(0.1, 0.05, 1500, label('НЕ ПЕЧЕНЬЕ', 'уже проверяли. М.', { color: MAE, by: NELL })),
  crock: P(0.2, 0.13, 900, note([['ЗАКРЕПИТЕЛЬ, ОБЩИЙ', INK], ['Долил? Распишись:', MAE], ['Сол. Сол. Нелл. Сол.', SOL], ['Роза. Опять Сол.', ROSA, 0.1]], { seed: 6 })),
  bucket: P(0.13, 0.06, 1100, label('СЕРЕБРО!', 'в реку не лить', { color: INK, by: SOL })),
  science: P(0.13, 0.05, 1200, label('НАУКА', 'бумага, 11 долларов', { color: NELL, by: EIB })),
  cup: P(0.075, 0.04, 1900, note([['КОФЕ.', NELL], ['НЕ ПРОЯВИТЕЛЬ', NELL]], { c: '#e9e6dd', seed: 2 })),
  sprout: P(0.06, 0.03, 1700, note([['Живой? День 19', NELL]], { seed: 4 })),
  hands: P(0.07, 0.034, 1500, tape('ДЛЯ РУК', MAE, 0, '#f3efe4')),
  nothands: P(0.08, 0.034, 1500, tape('НЕ ДЛЯ РУК', NELL, 0, '#f3efe4')),
  // коробки бумаги
  paper1: P(0.2, 0.034, 1700, boxTop('осталось 25')),
  paper2: P(0.2, 0.034, 1700, boxTop('осталось 7. Эйб!!!', '#5b2230')),
  paperTop: P(0.24, 0.17, 800, (g, w, h) => {
    boxTop('открывать в темноте')(g, w, h);
    ln(g, [w * 0.36, h * 0.9, w * 0.93, h * 0.88], NELL, 3);
  }),
  // записки
  white: P(0.13, 0.09, 1500, note([['БЕЛЫЙ СВЕТ', NELL], ['Сначала крикни:', EIB], ['«Бумага закрыта?»', EIB], ['Подожди ответа!', NELL, 0.12]], { seed: 8 })),
  wet: P(0.17, 0.055, 1800, note([['Мокрый отпечаток льстит:', SOL], ['высохнет и потемнеет. Сол', SOL, 0.1]], { seed: 5 })),
  debts: P(0.15, 0.2, 1100, note([['Эйб: 7 листов', EIB], ['Роза: 2 листа', ROSA], ['Нелл: 11 (учусь!)', NELL], ['Сол: сам считаю', SOL], ['Марв: 0', EIB], ['и это подозрительно', MAE, 0.1]], { head: 'ДОЛГИ ЗА БУМАГУ', lined: true, seed: 14 })),
  buy: P(0.11, 0.15, 1200, note([['Купить:', MAE], ['уксус', MAE, 0.08], ['марлю', MAE, 0.08], ['лампу 10 ватт', MAE, 0.08], ['терпение', SOL, 0.08, -2], ['ДВА терпения', NELL, 0.08, -2]], { seed: 21 })),
  // снимки на верёвке, лист 8×10
  prShips: { ...P(0.254, 0.203, 800, blank), later: { print: { roll: 'street', n: 4 } } },
  prUnder: { ...P(0.203, 0.254, 800, blank), later: { print: { roll: 'city', n: 3, hard: 0.7 } } },
  prSax: { ...P(0.203, 0.254, 720, blank), later: { print: { roll: 'club', n: 10, hard: 0.7 } } },
  prTanks: { ...P(0.254, 0.203, 720, blank), later: { print: { roll: 'city', n: 4 } } },
  prEl: { ...P(0.254, 0.203, 720, blank), later: { print: { roll: 'city', n: 1, hard: 0.6 } } },
  prBass: { ...P(0.254, 0.203, 720, blank), later: { print: { roll: 'club', n: 5, hard: 0.5 } } },
  prFog: { ...P(0.254, 0.203, 720, blank), later: { print: { roll: 'club', n: 8, fog: '«Кто включил свет?!»' } } },
  prFerry: { ...P(0.127, 0.1, 1300, blank), later: { print: { roll: 'street', n: 5 } } },
  // плёнка
  filmA: { ...P(0.035, 0.42, 1500, bare), later: { film: 'city', from: 0, count: 10, tail: 0.1 } },
  filmB: { ...P(0.035, 0.34, 1500, bare), later: { film: 'club', from: 0, count: 8, tail: 0.1 } },
} satisfies Record<string, Page>;
export type PageId = keyof typeof PAGES;
/** Прозрачные следы. */
const soft =
  (c: string): Draw =>
  (g, w, h) => {
    g.save();
    g.translate(w / 2, h / 2);
    g.scale(w / 2, h / 2);
    const e = g.createRadialGradient(0, 0, 0.35, 0, 0, 1);
    e.addColorStop(0, `rgba(${c},.55)`);
    e.addColorStop(0.55, `rgba(${c},.28)`);
    e.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = e;
    g.fillRect(-1, -1, 2, 2);
    g.restore();
  };
export const STAINS = {
  shade: { w: 128, h: 128, draw: soft('0,0,0') },
  puddle: {
    w: 128, h: 96,
    draw: ((g, w, h) => {
      const r = rng(5);
      for (let i = 0; i < 9; i++) {
        g.fillStyle = 'rgba(18,10,4,.16)';
        g.beginPath();
        g.ellipse(w * (0.3 + r() * 0.4), h * (0.32 + r() * 0.36), w * (0.12 + r() * 0.15), h * (0.12 + r() * 0.17), r() * 3, 0, 7);
        g.fill();
      }
    }) as Draw,
  },
  ring: {
    w: 96, h: 96,
    draw: ((g, w) => {
      for (const [r, a, b] of [[0.4, 0.3, 6.1], [0.385, 0.5, 3.4]]) {
        g.strokeStyle = 'rgba(40,20,6,.42)';
        g.lineWidth = w * 0.035;
        g.beginPath();
        g.arc(w / 2, w / 2, w * r, a, b);
        g.stroke();
      }
    }) as Draw,
  },
} satisfies Record<string, { w: number; h: number; draw: Draw }>;
export type StainId = keyof typeof STAINS;

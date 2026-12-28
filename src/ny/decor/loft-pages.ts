// Бумаги лофта: доска объявлений, график дежурств, афиши, ярлыки. Размер в метрах, dens — пикселей на метр. Надписи сделаны членами кооператива.
import { caps, hand, rule, sheetOf, text, type Draw, type G2 } from './kit';
export interface Page { w: number; h: number; dens: number; draw: Draw }
const INK = '#26304a', RED = '#a83226', DARK = '#2a2622';
const pin = (g: G2, x: number, y: number, c = RED) => {
  g.fillStyle = 'rgba(0,0,0,.25)';
  g.beginPath();
  g.arc(x + 1.5, y + 2, 4.5, 0, 7);
  g.fill();
  g.fillStyle = c;
  g.beginPath();
  g.arc(x, y, 4.2, 0, 7);
  g.fill();
};
/** Записка от руки: первая строка может быть крупнее. */
const note = (w: number, h: number, paper: string, lines: string[], o: { px?: number; head?: number; ink?: string; pin?: string; lined?: boolean } = {}): Page => ({
  w, h, dens: 1000,
  draw(g, W, H) {
    sheetOf(g, W, H, paper, 'rgba(90,70,40,.14)');
    const px = o.px ?? 19,
      head = o.head ?? px,
      top = 14,
      step = (H - top - 6) / lines.length;
    if (o.lined) for (let y = top + step; y < H; y += step) rule(g, 0, W, y, 'rgba(70,110,170,.3)', 1);
    lines.forEach((s, i) => text(g, s, W / 2, top + step * (i + 0.55), hand(i ? px : head), i || !o.head ? (o.ink ?? INK) : RED));
    pin(g, W / 2, 7, o.pin);
  },
});
export const NOTES: Record<string, Page> = {
  room: note(0.17, 0.12, '#f3ecd6', ['Сдам угол фотографу.', 'Ванна общая.', 'Проявлять в ней', 'после десяти.'], { px: 20 }),
  hunt: note(0.2, 0.15, '#f2d98a', ['Фотоохота!', '1. Полицейский смеётся', '2. Кошка в витрине', '3. Зонт без хозяина', 'Плёнка одна на всех'], { px: 19, head: 27 }),
  key: note(0.15, 0.085, '#e9b7a4', ['Кто унёс ключ,', 'тот и подметает'], { px: 21, pin: '#26304a' }),
  sell: note(0.17, 0.13, '#eef0e6', ['Продам увеличитель.', 'Почти не бит.', 'Обмен на пальто', 'или горячий ужин'], { px: 19, lined: true }),
  fare: note(0.16, 0.1, '#dfe6d2', ['Метро уже 10 центов!', 'Ходим пешком,', 'снимаем больше'], { px: 18 }),
  model: note(0.14, 0.11, '#f3ecd6', ['Ищу соседа', 'для съёмки.', 'Курить не надо,', 'сидеть надо'], { px: 18, ink: '#2f5a3c' }),
  cat: note(0.13, 0.09, '#f7f2e4', ['Кота у нас нет.', 'Не приносите.'], { px: 20, pin: '#4c6354' }),
};
export const PAGES: Record<string, Page> = {
  // карандашный тираж в две краски: афиша бала
  ball: {
    w: 0.5, h: 0.72, dens: 620,
    draw(g, w, h) {
      g.fillStyle = '#e8b23c';
      g.fillRect(-4, -4, w + 8, h + 8);
      const ring = (x: number, y: number, r: number, c: string) => ((g.fillStyle = c), g.beginPath(), g.arc(x, y, r, 0, 7), g.fill());
      // камера танцует: корпус набок, ноги враскоряку
      g.save();
      g.translate(w * 0.5, h * 0.42);
      g.rotate(-0.16);
      g.fillStyle = '#b5352a';
      g.fillRect(-w * 0.36, -h * 0.13, w * 0.72, h * 0.27);
      g.fillRect(-w * 0.12, -h * 0.175, w * 0.26, h * 0.05);
      g.fillStyle = '#23252b';
      g.fillRect(-w * 0.36, -h * 0.085, w * 0.72, h * 0.018);
      ring(0, h * 0.015, w * 0.2, '#23252b');
      ring(0, h * 0.015, w * 0.155, '#f3ead2');
      ring(0, h * 0.015, w * 0.095, '#23252b');
      ring(-w * 0.03, -h * 0.005, w * 0.026, '#f3ead2');
      g.strokeStyle = '#23252b';
      g.lineWidth = 9;
      g.lineJoin = 'round';
      for (const p of [[-0.2, 0.14, -0.3, 0.23, -0.16, 0.3, -0.27, 0.315], [0.18, 0.14, 0.33, 0.19, 0.4, 0.29, 0.49, 0.27]]) {
        g.beginPath();
        for (let i = 0; i < 8; i += 2) g.lineTo(p[i] * w, p[i + 1] * h);
        g.stroke();
      }
      g.restore();
      text(g, 'БАЛ БЕЗУМНЫХ', w / 2, h * 0.075, caps(w * 0.155), '#23252b');
      text(g, 'КАМЕР', w / 2, h * 0.165, caps(w * 0.17), '#b5352a');
      g.fillStyle = '#23252b';
      g.fillRect(-4, h * 0.8, w + 8, h);
      text(g, 'Суббота, девять вечера', w / 2, h * 0.855, caps(w * 0.082, 500), '#e8b23c');
      text(g, 'Костюм из знаменитого снимка.', w / 2, h * 0.91, hand(w * 0.076), '#f3ead2');
      text(g, 'Сбор на новую раковину', w / 2, h * 0.957, hand(w * 0.076), '#f3ead2');
    },
  },
  duty: {
    w: 0.36, h: 0.46, dens: 880,
    draw(g, w, h) {
      sheetOf(g, w, h, '#f1ead8');
      text(g, 'ДЕЖУРСТВА', w / 2, h * 0.07, caps(30), DARK);
      text(g, 'ключ, касса, пол', w / 2, h * 0.128, hand(19), RED);
      const rows = [['Пн', 'Мэй', ''], ['Вт', 'Мэй', 'опять'], ['Ср', 'Сол', 'ворчит'], ['Чт', 'Мэй', '?!'], ['Пт', 'Нелл', 'с радио'], ['Сб', 'Берт', 'проспал'], ['Вс', 'никто', 'сам пол']],
        y0 = h * 0.18, s = (h * 0.67) / 7;
      rows.forEach(([d, n, m], i) => {
        const y = y0 + s * (i + 0.5);
        rule(g, w * 0.06, w * 0.94, y0 + s * i, '#8a7a62', 1.2);
        text(g, d, w * 0.13, y, caps(19, 500), i > 4 ? RED : DARK);
        text(g, n, w * 0.26, y + 1, hand(25), INK, 'left');
        text(g, m, w * 0.92, y + 1, hand(19), i === 5 ? RED : '#6a5f52', 'right');
      });
      rule(g, w * 0.06, w * 0.94, y0 + s * 7, '#8a7a62', 1.2);
      g.fillStyle = '#8a7a62';
      g.fillRect(w * 0.21, y0, 1.2, s * 7);
      // Берта вычеркнули
      g.strokeStyle = RED;
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(w * 0.24, y0 + s * 5.62);
      g.lineTo(w * 0.47, y0 + s * 5.4);
      g.stroke();
      text(g, 'Кто поменялся, тот пишет!', w / 2, h * 0.915, hand(20), INK);
    },
  },
  // вывеска на стойке
  price: {
    w: 0.62, h: 0.34, dens: 560,
    draw(g, w, h) {
      g.fillStyle = '#23463f';
      g.fillRect(-4, -4, w + 8, h + 8);
      g.strokeStyle = '#e9ddbd';
      g.lineWidth = 3;
      g.strokeRect(9, 9, w - 18, h - 18);
      text(g, 'ЛАБОРАТОРИЯ', w / 2, h * 0.24, caps(42), '#f0e6c9');
      text(g, '25 центов в день', w / 2, h * 0.52, hand(43), '#efc14e');
      text(g, 'бумага своя, советы бесплатно', w / 2, h * 0.79, hand(25), '#f0e6c9');
    },
  },
  // грифельная доска с темой вечера
  slate: {
    w: 0.62, h: 0.44, dens: 520,
    draw(g, w, h) {
      g.fillStyle = '#2b302e';
      g.fillRect(-4, -4, w + 8, h + 8);
      g.fillStyle = 'rgba(230,235,225,.07)';
      for (let i = 0; i < 9; i++) (g.beginPath(), g.ellipse(w * ((i * 0.37) % 1), h * ((i * 0.61) % 1), 60, 16, i, 0, 7), g.fill());
      text(g, 'Сегодня в восемь', w / 2, h * 0.15, hand(29), '#e9e6da');
      text(g, 'ДОКУМЕНТ', w / 2, h * 0.35, caps(37), '#e9e6da');
      text(g, 'или', w / 2, h * 0.51, hand(26), '#e6bf5a');
      text(g, 'ИСКУССТВО?', w / 2, h * 0.67, caps(37), '#e9e6da');
      text(g, 'Стулья потом сложить!', w / 2, h * 0.88, hand(25), '#e59a86');
    },
  },
  dial: {
    w: 0.3, h: 0.3, dens: 720,
    draw(g, w) {
      sheetOf(g, w, w, '#f2ecdc', 'rgba(110,80,40,.3)');
      const c = w / 2, R = w / 2;
      for (let i = 0; i < 60; i++) {
        const a = (i * Math.PI) / 30, s = Math.sin(a), o = -Math.cos(a), q = i % 5 ? 0.88 : 0.82;
        g.strokeStyle = DARK;
        g.lineWidth = i % 5 ? 1 : 3.5;
        g.beginPath();
        g.moveTo(c + s * R * q, c + o * R * q);
        g.lineTo(c + s * R * 0.94, c + o * R * 0.94);
        g.stroke();
      }
      for (let i = 1; i <= 12; i++) text(g, String(i), c + Math.sin((i * Math.PI) / 6) * R * 0.66, c - Math.cos((i * Math.PI) / 6) * R * 0.66, caps(R * 0.24, 500));
    },
  },
  jar: { w: 0.068, h: 0.048, dens: 1500, draw: (g, w, h) => (sheetOf(g, w, h, '#f5eedb'), text(g, 'НА БУМАГУ', w / 2, h * 0.34, caps(19), RED), text(g, 'пуговицы вернём', w / 2, h * 0.74, hand(14.5), INK)) },
  ledger: {
    w: 0.3, h: 0.2, dens: 760,
    draw(g, w, h) {
      sheetOf(g, w, h, '#f1ead6');
      for (let i = 0; i < 9; i++) rule(g, 6, w - 6, h * (0.16 + i * 0.09), 'rgba(80,110,160,.35)', 1);
      rule(g, w / 2 - 1, w / 2 + 1, h / 2, 'rgba(90,60,30,.4)', h);
      ['Сол — 25', 'Нелл — 25', 'Берт — должен', 'Роза — 25', 'Берт — должен'].forEach((s, i) => text(g, s, 10, h * (0.115 + i * 0.09 + 0.02), hand(15), i % 2 && i > 1 ? RED : INK, 'left'));
      ['Чай — 10', 'Лампа — 35', 'Гвозди — 5', 'Берт — вот!'].forEach((s, i) => text(g, s, w / 2 + 10, h * (0.135 + i * 0.09), hand(15), i === 3 ? '#2f5a3c' : INK, 'left'));
    },
  },
  // раскрытая тетрадь Нелл
  notebook: {
    w: 0.24, h: 0.16, dens: 900,
    draw(g, w, h) {
      sheetOf(g, w, h, '#f7f1e0');
      rule(g, w / 2 - 1, w / 2 + 1, h / 2, 'rgba(90,60,30,.35)', h);
      ['Чёрное: где глубже?', 'Лицо: ещё 3 секунды', 'Небо допечатать', 'Не спорить с Солом', '(спорить!)'].forEach((s, i) => text(g, s, 7, h * (0.14 + i * 0.17), hand(13.5), i === 4 ? RED : INK, 'left'));
      g.strokeStyle = INK;
      g.lineWidth = 1.4;
      g.strokeRect(w * 0.58, h * 0.14, w * 0.34, h * 0.36);
      g.beginPath();
      g.arc(w * 0.7, h * 0.29, 9, 0, 7);
      g.moveTo(w * 0.7, h * 0.36);
      g.lineTo(w * 0.7, h * 0.5);
      g.stroke();
      text(g, 'лицо сюда', w * 0.75, h * 0.62, hand(14), RED);
      text(g, 'а не в угол', w * 0.75, h * 0.76, hand(14), INK);
    },
  },
  // газета без названия
  news: {
    w: 0.28, h: 0.36, dens: 760,
    draw(g, w, h) {
      sheetOf(g, w, h, '#ddd3b8');
      text(g, 'ВЕЧЕРНИЙ ВЫПУСК', w / 2, h * 0.055, caps(13, 500));
      rule(g, 8, w - 8, h * 0.09, DARK, 1.5);
      text(g, 'ДОЖДЬ ОБЕЩАЛИ', w / 2, h * 0.145, caps(24));
      text(g, 'И СДЕРЖАЛИ СЛОВО', w / 2, h * 0.23, caps(20));
      g.fillStyle = '#7c776b';
      g.fillRect(9, h * 0.29, w * 0.53, h * 0.25);
      g.fillStyle = '#4b473f';
      for (const [x, t] of [[0.1, 0.36], [0.2, 0.4], [0.3, 0.33], [0.43, 0.38]]) g.fillRect(x * w, t * h, w * 0.08, h * (0.54 - t));
      for (let c = 0; c < 3; c++) for (let i = 0; i < 26; i++) {
        const y = h * (0.3 + i * 0.026), x = 9 + (c * (w - 14)) / 3;
        if (c < 2 && y < h * 0.56) continue;
        rule(g, x, x + (w - 32) / 3 - ((i * 7) % 5) * 2, y, 'rgba(50,44,36,.55)', 1.7);
      }
    },
  },
};
/** Ярлыки на торцах коробок. */
export const LABELS = ['Порт', 'Третья авеню', 'Дети, Гарлем', 'Клубы', 'Брак (хороший)', 'Берт, не трогать', 'Берт, забери!', 'Август, жара', 'Паром', 'Витрины', 'Мосты', 'Лица 1946'] as const;
export const label = (s: string, i: number): Draw => (g, w, h) => {
  sheetOf(g, w, h, ['#f3ecd8', '#efe0b4', '#e4e8dc'][i % 3], 'rgba(90,70,40,.12)');
  text(g, s, w / 2, h * 0.54, hand(h * 0.72), /Берт/.test(s) ? RED : INK);
};
/** Подписи групп на стене: полоски бумаги. */
export const GROUPS = ['Ночная смена', 'Улица и порт', 'Наш квартал'] as const;
export const strip = (s: string): Draw => (g, w, h) => {
  sheetOf(g, w, h, '#34433c', 'rgba(0,0,0,.1)');
  text(g, s, w / 2, h * 0.54, caps(h * 0.6, 500), '#f0e6c9');
};

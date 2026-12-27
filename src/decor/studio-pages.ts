// Бумаги и вывески ателье: рисунки на холсте шрифтами игры. Размер в метрах, dens — пикселей на метр.
import type { Draw, G2 } from './kit';
export const serif = (px: number, w = 400, it = false) => `${it ? 'italic ' : ''}${w} ${px}px "Old Standard TT", serif`;
export const hand = (px: number) => `400 ${px}px "Marck Script", cursive`;
export interface Page { w: number; h: number; dens: number; draw: Draw }
const paper = (g: G2, w: number, h: number, c = '#efe4c8', edge = 'rgba(120,80,30,.28)') => {
  g.fillStyle = c;
  g.fillRect(-4, -4, w + 8, h + 8);
  const r = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.hypot(w, h) * 0.56);
  r.addColorStop(0, 'rgba(0,0,0,0)');
  r.addColorStop(1, edge);
  g.fillStyle = r;
  g.fillRect(-4, -4, w + 8, h + 8);
};
const text = (g: G2, s: string, x: number, y: number, font: string, color = '#2b2320', align: CanvasTextAlign = 'center') => {
  g.font = font;
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillText(s, x, y);
};
const rule = (g: G2, x0: number, x1: number, y: number, c = '#7a5a3a', t = 1.5) => {
  g.fillStyle = c;
  g.fillRect(x0, y - t / 2, x1 - x0, t);
};
const border = (g: G2, w: number, h: number, c: string, d: number, t: number) => {
  g.strokeStyle = c;
  g.lineWidth = t;
  g.strokeRect(d, d, w - d * 2, h - d * 2);
};
export const PAGES: Record<string, Page> = {
  // циферблат часов
  dial: {
    w: 0.19, h: 0.19, dens: 900,
    draw(g, w) {
      paper(g, w, w, '#f3ecda', 'rgba(120,80,30,.35)');
      const c = w / 2, R = w / 2;
      g.strokeStyle = '#2b2320';
      g.lineWidth = 1.4;
      for (const k of [0.93, 0.86]) (g.beginPath(), g.arc(c, c, R * k, 0, 7), g.stroke());
      for (let i = 0; i < 60; i++) {
        const a = (i * Math.PI) / 30, s = Math.sin(a), o = -Math.cos(a);
        g.lineWidth = i % 5 ? 1 : 3;
        g.beginPath();
        g.moveTo(c + s * R * 0.86, c + o * R * 0.86);
        g.lineTo(c + s * R * 0.93, c + o * R * 0.93);
        g.stroke();
      }
      ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((t, i) => {
        g.save();
        g.translate(c, c);
        g.rotate((i * Math.PI) / 6);
        text(g, t, 0, -R * 0.69, serif(R * 0.25, 700));
        g.restore();
      });
      text(g, 'Lépine à Paris', c, c + R * 0.32, serif(R * 0.12, 400, true));
    },
  },
  // эмалевая табличка напротив стула
  still: {
    w: 0.46, h: 0.17, dens: 560,
    draw(g, w, h) {
      g.fillStyle = '#23365e';
      g.fillRect(-4, -4, w + 8, h + 8);
      border(g, w, h, '#f1ead9', 8, 3);
      text(g, 'NE BOUGEONS PLUS !', w / 2, h * 0.52, serif(h * 0.25, 700), '#f1ead9');
    },
  },
  prices: {
    w: 0.27, h: 0.38, dens: 820,
    draw(g, w, h) {
      paper(g, w, h);
      border(g, w, h, '#6b2f38', 9, 2.5);
      border(g, w, h, '#6b2f38', 14, 1);
      text(g, 'ATELIER', w / 2, h * 0.095, serif(15));
      text(g, 'Vve PERRIN', w / 2, h * 0.17, serif(28, 700), '#6b2f38');
      rule(g, w * 0.3, w * 0.7, h * 0.225);
      text(g, 'maison fondée en 1876', w / 2, h * 0.265, serif(13, 400, true));
      [['Carte de visite, les 12', '15 fr.'], ['Format album, les 6', '20 fr.'], ['Groupe de famille', '30 fr.'], ['Enfant sage', '20 fr.'], ['Enfant véritable', '25 fr.']].forEach(([a, b], i) => {
        const y = h * (0.355 + i * 0.075);
        text(g, a, w * 0.1, y, serif(14.5), '#2b2320', 'left');
        text(g, b, w * 0.9, y, serif(14.5, 700), '#2b2320', 'right');
      });
      rule(g, w * 0.1, w * 0.9, h * 0.73);
      text(g, 'Les chats posent gratis,', w / 2, h * 0.79, hand(18), '#2d3f74');
      text(g, 'ils bougent quand même', w / 2, h * 0.85, hand(18), '#2d3f74');
      text(g, 'On paie avant de se voir', w / 2, h * 0.925, serif(12.5, 400, true));
    },
  },
  diploma: {
    w: 0.36, h: 0.27, dens: 640,
    draw(g, w, h) {
      paper(g, w, h, '#efe3c2');
      border(g, w, h, '#8a6a2c', 7, 4);
      border(g, w, h, '#8a6a2c', 13, 1);
      text(g, 'EXPOSITION DU QUARTIER', w / 2, h * 0.2, serif(15, 700));
      text(g, 'Mention honorable', w / 2, h * 0.36, hand(27), '#6b2f38');
      text(g, 'à Madame Vve Perrin, photographe', w / 2, h * 0.5, serif(12.5, 400, true));
      text(g, 'pour un portrait de famille où personne', w / 2, h * 0.6, serif(11.5));
      text(g, 'n’a bougé', w / 2, h * 0.67, serif(11.5));
      text(g, '1889', w * 0.26, h * 0.83, serif(18, 700));
      g.fillStyle = '#9c2b2b';
      g.beginPath();
      for (let i = 0; i < 24; i++) g.lineTo(w * 0.72 + Math.cos(i * 0.2618) * (i % 2 ? 15 : 19), h * 0.82 + Math.sin(i * 0.2618) * (i % 2 ? 15 : 19));
      g.fill();
      text(g, 'P', w * 0.72, h * 0.825, serif(18, 700), '#e9c98a');
    },
  },
  lost: {
    w: 0.17, h: 0.07, dens: 900,
    draw(g, w, h) {
      paper(g, w, h, '#f0e6cd');
      text(g, 'Objets trouvés', w / 2, h * 0.4, hand(24), '#2d3f74');
      text(g, '1876–1896', w / 2, h * 0.76, serif(12));
    },
  },
  leak: {
    w: 0.13, h: 0.09, dens: 900,
    draw(g, w, h) {
      paper(g, w, h, '#efe6d2');
      text(g, 'Ne pas déplacer !', w / 2, h * 0.3, hand(17), '#8f1d1d');
      text(g, 'Il sait où il pleut', w / 2, h * 0.62, hand(17), '#2d3f74');
    },
  },
  // записка на подставке для печати
  frame: {
    w: 0.115, h: 0.085, dens: 1500,
    draw(g, w, h) {
      paper(g, w, h, '#f1e8d2');
      text(g, 'Soulever UNE moitié !', w / 2, h * 0.24, hand(19), '#8f1d1d');
      text(g, 'plus foncé qu’on', w / 2, h * 0.5, hand(19), '#2d3f74');
      text(g, 'ne voudrait', w / 2, h * 0.7, hand(19), '#2d3f74');
    },
  },
  // пробная полоска: чем дольше на свету, тем темнее
  strip: {
    w: 0.115, h: 0.03, dens: 1500,
    draw(g, w, h) {
      const C = ['#ecd9c4', '#d6ac94', '#b27a6a', '#8a5450', '#643a40', '#45282f'];
      C.forEach((c, i) => {
        g.fillStyle = c;
        g.fillRect((i * w) / 6 - (i ? 0 : 4), -4, w / 6 + 5, h + 8);
        text(g, String(i * 5 + 5), ((i + 0.5) * w) / 6, h * 0.76, hand(15), i < 3 ? '#3a2430' : '#f0dcc6');
      });
    },
  },
  // листок печатника: солнце и облака
  log: {
    w: 0.075, h: 0.11, dens: 1200,
    draw(g, w, h) {
      paper(g, w, h, '#efe5cc');
      ['10 h 20  soleil', '10 h 32  nuage', '10 h 33  soleil', '10 h 40  pigeon', '10 h 41  soleil'].forEach((s, i) => {
        text(g, s, w * 0.07, h * (0.14 + i * 0.17), hand(12), i === 3 ? '#8f1d1d' : '#2d3f74', 'left');
        rule(g, w * 0.05, w * 0.95, h * (0.2 + i * 0.17), 'rgba(60,80,140,.25)', 1);
      });
    },
  },
};

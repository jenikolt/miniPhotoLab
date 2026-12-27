// Балкон: ящик и горшки, бельё на верёвке, голуби на перилах, миска кота, мелочи на подставке для печати.
import * as THREE from 'three';
import type { Part } from '../core/types';
import { AT, BALCONY as B } from '../core/layout';
import { clamp, damp } from '../core/anim';
import { type Kit } from './kit';
import { PAGES } from './studio-pages';
/** Наклон подставки к зрителю. */
const TILT = 28;
export function createBalconyDecor(k: Kit): Part {
  const to = k.balcony,
    ctx = k.ctx,
    leaf = (id: string) => k.leaf(PAGES[id].w, PAGES[id].h, k.cell(id, 0, 0, () => {})),
    back = B.z0 + 0.05;
  // ── зелень вдоль задних перил и в углу
  k.model('da_ashbox', { at: [4.02, 0.76, back + 0.1] }, to);
  for (const s of [-0.14, 0.14]) k.put(k.box(0.012, 0.02, 0.2, 0x2b2b2e, 0.4), { at: [4.02 + s, 0.752, back + 0.08] }, to);
  k.model('da_geranium', { at: [4.92, 0, -0.72], ry: 20, k: 1.15 }, to);
  k.model('da_geranium', { at: [3.72, 0, 2.02], ry: 130, k: 0.95 }, to);
  k.model('da_geranium', { at: [5.0, 0, 1.98], ry: 250, k: 0.85 }, to, { tint: { silkRed: 0xd98a96 } });
  if (ctx.assets.has('zinc_can')) k.model('zinc_can', { at: [4.72, 0, 1.92], ry: 160 }, to);
  k.model('da_catbowl', { at: [3.78, 0, 1.42] }, to);
  k.model('da_pegbasket', { at: [4.0, 0, -0.62], ry: 25 }, to);
  // ── верёвка: крюк в стене и железная стойка на перилах
  const Y = 1.98, Z = -0.72, x0 = B.x0 + 0.02, x1 = B.x1 - 0.03,
    rope: THREE.Vector3[] = [];
  for (let i = 0; i <= 14; i++) rope.push(new THREE.Vector3(x0 + ((x1 - x0) * i) / 14, sag(i / 14, Y), Z));
  to.add(k.solid(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rope), 28, 0.0032, 4), 0xd8ccb4));
  k.put(k.solid(new THREE.CylinderGeometry(0.008, 0.011, Y + 0.05, 8), 0x2b2b2e, 0.4), { at: [x1, (Y + 0.05) / 2, Z] }, to);
  k.put(k.solid(new THREE.SphereGeometry(0.022, 10, 7), 0xb98a3c, 0.8), { at: [x1, Y + 0.06, Z] }, to);
  const wash = ([['da_sheet', 4.03], ['da_hankies', 4.5], ['da_nightcap', 4.82]] as const).map(([n, x], i) => ({
    o: k.loose(k.model(n, { at: [x, sag((x - x0) / (x1 - x0), Y), Z] }, null, { all: true }), [], true).node,
    ph: i * 1.7,
    k: [1, 1.3, 1.1][i],
  }));
  // ── на подставке: записка, пробная полоска, кнопки
  const top = new THREE.Group();
  top.position.set(AT.stand[0], AT.sun[1], AT.stand[2]);
  top.rotation.x = TILT * (Math.PI / 180);
  const pin = (x: number, z: number) => k.put(k.solid(new THREE.SphereGeometry(0.0042, 8, 5), 0xc79a4b, 0.9), { at: [x, 0.004, z] }, top);
  k.put(leaf('frame'), { at: [0.0, 0.0026, -0.115], rx: -90, rz: 4 }, top);
  pin(-0.048, -0.15);
  pin(0.05, -0.143);
  k.put(leaf('strip'), { at: [0.005, 0.0024, -0.025], rx: -90, rz: -3 }, top);
  pin(-0.049, -0.028);
  k.put(leaf('log'), { at: [-0.535, 0.0026, -0.03], rx: -90, rz: 5 }, top);
  pin(-0.54, -0.076);
  // осенний лист и перо занёс ветер
  const blown = (pts: [number, number][], color: number, at: readonly [number, number, number], ry: number) => {
    const g = new THREE.ShapeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), 1).rotateX(-Math.PI / 2),
      a = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < a.count; i++) a.setY(i, Math.abs(a.getX(i)) * 0.35 + a.getZ(i) ** 2 * 3);
    g.computeVertexNormals();
    k.put(k.solid(g, color, 0.15), { at, ry }, top);
  };
  blown([[0.0015, -0.03], [0.002, -0.014], [0.014, -0.016], [0.011, -0.006], [0.022, 0.002], [0.012, 0.006], [0.013, 0.014], [0.005, 0.012], [0, 0.026], [-0.005, 0.012], [-0.013, 0.014], [-0.012, 0.006], [-0.022, 0.002], [-0.011, -0.006], [-0.014, -0.016], [-0.002, -0.014], [-0.0015, -0.03]], 0xb8651f, [-0.235, 0.004, 0.115], 40);
  blown([[0, -0.04], [0.002, -0.022], [0.0075, -0.012], [0.008, 0.012], [0, 0.034], [-0.005, 0.014], [-0.0055, -0.012], [-0.001, -0.022]], 0x8f959c, [0.545, 0.004, 0.05], -58);
  to.add(top);
  // ── голуби
  const birds = [
    { at: [4.62, 0.975, back] as const, ry: 24 },
    { at: [4.86, 0.975, back] as const, ry: -70 },
    { at: [B.x1 - 0.02, 0.975, 0.98] as const, ry: -110 },
  ].map((p, i) => {
    const { node, kids } = k.loose(k.model('da_pigeon', { at: p.at, ry: p.ry, k: 1.05 }, null, { all: true, tint: i === 1 ? { woolGrey: 0x9a8f88, zinc: 0xc9beb4 } : undefined }), ['head', 'tail'], true);
    return { node, head: kids.head, home: node.position.clone(), ry: node.rotation.y, ph: i * 2.3, fly: 0, back: 0 };
  });
  let gust = 0;
  const scare = () => {
    for (const b of birds) if (!b.fly) (b.fly = 0.001), (b.back = 5 + b.ph);
    ctx.fx?.burst('feathers', [4.7, 1.1, back], 5);
  };
  k.tap('pigeons', 'Голуби', ['Голуби. Один уже снимался, теперь требует гонорар.', 'Улетели. Вернутся, как только на солнце положат рамку.'], [0.5, 0.26, 0.2], [4.72, 1.08, back], { sound: 'pigeon', fx: scare });
  k.tap('laundry', 'Бельё', ['Простыня днём сохнет, а вечером служит облачным фоном.', 'Чёрная тряпка от аппарата. Под ней чихнул сенатор.'], [1.3, 0.6, 0.1], [4.38, 1.68, Z], { sound: 'cloth', fx: () => (gust = 1) });
  k.tap('garden', 'Ящик с зеленью', 'Ящик из-под пластин. Лук проявился за неделю.', [0.38, 0.28, 0.18], [4.02, 0.92, back + 0.1]);
  k.tap('geranium', 'Герань', 'Герань поливают щедро. Сосед снизу уже обзавёлся зонтом.', [0.3, 0.42, 0.3], [3.72, 0.2, 2.02]);
  k.tap('catbowl', 'Кошачья миска', 'Миска кота. Молоко допивают голуби, пока он спит.', [0.18, 0.08, 0.18], [3.78, 0.04, 1.42], { sound: 'meow' });
  k.tap('note', 'Записка мадам', '«Поднимать одну половинку! И темнее, чем хочется». Почерк строгий.', [0.12, 0.02, 0.15], [AT.stand[0], 0.92, AT.stand[2] - 0.07], { sound: 'paper' });
  k.tap('log', 'Листок печатника', '«10:20 солнце, 10:32 облако, 10:40 голубь». Печать дело погодное.', [0.09, 0.02, 0.12], [AT.stand[0] - 0.535, 0.9, AT.stand[2] - 0.02], { sound: 'paper' });
  return {
    update(dt, t) {
      gust = damp(gust, 0, 0.8, dt);
      const w = 0.35 + 0.35 * Math.sin(t * 0.37) + gust * 1.6;
      for (const s of wash) {
        s.o.rotation.x = 0.03 * w + (0.045 + 0.1 * gust) * w * Math.sin(t * 1.9 * s.k + s.ph);
        s.o.rotation.y = 0.03 * w * Math.sin(t * 1.3 + s.ph);
      }
      if (ctx.rig?.pose === 'balcony' && gust > 0.05) ctx.shadowsDirty();
      for (const b of birds) {
        if (b.fly) {
          b.fly += dt;
          // улетел, переждал, вернулся
          const out = clamp(b.fly / 1.5, 0, 1), home = clamp((b.fly - b.back) / 1.7, 0, 1), q = out * (1 - home * home * (3 - 2 * home));
          b.node.visible = q < 0.995;
          b.node.position.set(b.home.x + q * 3.2, b.home.y + q * 1.6 + Math.sin(q * 9) * 0.05, b.home.z - q * 5);
          b.node.rotation.y = b.ry + Math.sin(Math.min(1, q * 6) * Math.PI * 0.5) * (home ? 0.4 : 2.4);
          b.node.rotation.z = q > 0.01 ? Math.sin(t * 34) * 0.35 : 0;
          if (home >= 1) (b.fly = 0), b.node.rotation.set(0, b.ry, 0);
        } else if (b.head) {
          // голова движется рывками
          const s = Math.floor(t * 0.9 + b.ph), n = Math.sin(s * 12.9 + b.ph * 7);
          b.head.rotation.y = damp(b.head.rotation.y, n * 0.9, 14, dt);
          b.head.rotation.x = damp(b.head.rotation.x, n > 0.55 ? 0.7 : 0, 12, dt);
        }
      }
    },
  };
}
const sag = (u: number, y: number) => y - 0.09 * 4 * u * (1 - u);

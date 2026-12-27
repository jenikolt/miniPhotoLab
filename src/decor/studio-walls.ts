// Стены ателье: перегородка с портретами против стула, простенок у зеркала, угол за печкой, часы.
import * as THREE from 'three';
import type { Part } from '../core/types';
import { STUDIO as S } from '../core/layout';
import { type Kit } from './kit';
import { PAGES } from './studio-pages';
import type { PrintId, Prints } from './studio-prints';
export function createWalls(k: Kit, prints: Prints): Part {
  const to = k.room,
    X = S.x1 - 0.006,
    page = (id: string) => k.cell(id, 0, 0, () => {}),
    gold = 'brass' as const,
    wall = (id: PrintId, h: number, z: number, y: number, o: Parameters<Prints['hang']>[5] = {}) => prints.hang(id, h, [X, y, z], -90, to, o);
  // перегородка: за двадцать лет развешано без плана, самые дорогие ближе к мадам
  wall('perrin', 0.4, -1.42, 1.82, { oval: true, mat: 0.04, bar: 0.034, wood: gold });
  wall('dame', 0.36, -0.92, 1.86, { bar: 0.045, wood: gold });
  wall('mariee', 0.27, -1.86, 1.94, { bar: 0.03 });
  wall('grandmere', 0.17, -1.86, 1.52, { oval: true, bar: 0.022, wood: 'walnutDark' });
  wall('jumelles', 0.2, -1.09, 1.36, { bar: 0.024 });
  wall('baryton', 0.22, -0.82, 1.38, { bar: 0.03, wood: 'walnutDark' });
  wall('capitaine', 0.24, -0.55, 1.94, { bar: 0.028 });
  wall('marin', 0.17, -0.53, 1.5, { oval: true, bar: 0.017, wood: gold });
  wall('cuisinier', 0.19, -0.3, 1.93, { bar: 0.024, wood: 'walnutDark' });
  wall('soldat', 0.18, -0.27, 1.5, { bar: 0.02, rz: 2.2 });
  wall('famille', 0.3, -0.78, 2.42, { bar: 0.036 });
  wall('lutteur', 0.22, -1.32, 2.36, { bar: 0.026, wood: 'walnutDark' });
  wall('cycliste', 0.24, -0.3, 2.42, { bar: 0.026 });
  wall('noces', 0.18, -1.44, 1.34, { bar: 0.024, wood: gold });
  // траурная лента на портрете мужа
  const crepe = (len: number, w: number, y: number, z: number, rx: number) => k.put(k.box(0.004, w, len, 0x17151a, 0.4), { at: [X - 0.034, y, z], rx }, to);
  for (const s of [-1, 1]) (crepe(0.075, 0.034, 2.085, -1.42 + s * 0.036, s * -16), crepe(0.075, 0.018, 2.045, -1.42 + s * 0.016, s * 70));
  k.put(k.box(0.014, 0.024, 0.02, 0x17151a, 0.4), { at: [X - 0.036, 2.078, -1.42] }, to);
  // табличка для сидящего на стуле, под ней цены
  const st = PAGES.still;
  k.put(k.leaf(st.w, st.h, page('still'), 0.9), { at: [X - 0.012, 1.98, 0.285], ry: -90 }, to).scale.setScalar(0.62);
  prints.hang(page('prices'), 0.38, [X, 1.48, 0.29], -90, to, { ratio: 0.27 / 0.38, mat: 0, bar: 0.02, wood: 'walnutDark' });
  // простенок: над зеркалом и по бокам
  const Z = S.z0 + 0.006;
  prints.hang('veuve', 0.14, [0.29, 1.98, Z], 0, to, { oval: true, bar: 0.014, wood: gold, mat: 0.012 });
  prints.hang(page('diploma'), 0.2, [0.63, 2.13, Z], 0, to, { ratio: 0.36 / 0.27, mat: 0, bar: 0.016, wood: 'walnutDark' });
  // афиша Клеманс и пейзаж за печкой
  poster(k, prints);
  return clock(k);
}
/** Картинка художника, уменьшенная в общий атлас. */
export function picture(k: Kit, tex: 'poster' | 'painting') {
  const [w, h] = tex === 'poster' ? [320, 480] : [372, 248];
  return k.cell(tex, w, h, (g, a, b) => {
    const img = k.ctx.assets.texture(tex)?.image as HTMLImageElement | undefined;
    g.fillStyle = '#b08a5a';
    g.fillRect(0, 0, a, b);
    if (img) g.drawImage(img, 0, 0, a, b);
  });
}
function poster(k: Kit, prints: Prints) {
  const X = S.x0 + 0.008;
  k.put(k.leaf(0.56, 0.84, picture(k, 'poster'), 0.05, (u, v) => 0.004 + 0.02 * v * v * (u > 0.5 ? (u - 0.5) * 2 : 0)), { at: [X, 2.0, 1.82], ry: 90, rz: -1.2 }, k.room);
  for (const [y, z] of [[2.4, 1.56], [2.4, 2.08], [1.6, 2.08]]) k.put(k.solid(new THREE.SphereGeometry(0.009, 7, 5), 0xb98a3c, 0.8), { at: [X + 0.008, y, z] }, k.room);
  // большие работы прислонены к панели под окном: вешать уже некуда
  const lean = (o: THREE.Object3D, x: number, half: number, ry = 0) => k.put(o, { at: [x, half * 0.985, -2.05], rx: -8, ry }, k.room);
  lean(prints.frame(picture(k, 'painting'), 0.36, { ratio: 1.5, mat: 0, bar: 0.045, wood: 'brass' }), -2.62, 0.225);
  lean(prints.frame('statue', 0.46, { mat: 0.05, bar: 0.035 }), -1.36, 0.315, -4);
}
/** Часы идут по времени сцены: без четверти три, свет ещё хорош. */
function clock(k: Kit): Part {
  const src = k.model('da_clock', { at: [S.x1 - 0.07, 1.6, -0.02], ry: -90 }, null, { all: true }),
    d = PAGES.dial,
    dial = k.mesh(k.map(new THREE.CircleGeometry(d.w / 2, 36), k.cell('dial', 0, 0, () => {})), 0xffffff, 0.3);
  dial.position.set(0, 0.485, 0.0625);
  src.add(dial);
  const { node, kids } = k.loose(src, ['pend', 'hour', 'minute']);
  void node;
  k.tap('clock', 'Часы', ['Спешат на пять минут. Мадам: «Зато клиенты не опаздывают».', 'Маятник тише секундной стрелки. По нему здесь считали выдержку до вас.'], [0.18, 0.8, 0.34], [S.x1 - 0.1, 1.98, -0.02], { sound: 'tick' });
  const start = 14.75 * 3600;
  return {
    update(_dt, t) {
      const s = start + t;
      if (kids.pend) kids.pend.rotation.z = Math.sin(t * Math.PI) * 0.13;
      if (kids.hour) kids.hour.rotation.z = -(s / 43200) * Math.PI * 2;
      if (kids.minute) kids.minute.rotation.z = -(s / 3600) * Math.PI * 2;
    },
  };
}

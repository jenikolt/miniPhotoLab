// Тёмная комната: ванночки, полки, сушка. Читается силуэтом и бликом; середина стола и путь руки свободны.
import * as THREE from 'three';
import { damp } from '../core/anim';
import { AT, LAB as L, LAB_TABLE as T } from '../core/layout';
import type { At, LabKit } from './lab-kit';
const Y = T.y;
/** Склянка набора lab с ярлыком. Ярлык шире грани не бывает: w — ширина, метры. */
function bottle(k: LabKit, name: string, id: string, at: At, w: number, ry = 0, s = 1, to: THREE.Object3D = k.dark) {
  const g = k.model(name, { at, ry, k: s }, to),
    n = g.getObjectByName('label');
  if (n) {
    const p = k.page(id, { k: w / 0.046, gloss: 0.15 });
    p.position.z = 0.0007;
    n.add(p);
  }
  return g;
}
/** Коробка пластин с этикеткой на торце. */
function plates(k: LabKit, id: 'box13' | 'box9', at: At, ry: number, to: THREE.Object3D) {
  const small = id === 'box9',
    [w, h, d] = small ? [0.105, 0.034, 0.135] : [0.14, 0.04, 0.19],
    g = new THREE.Group();
  g.add(k.box(w, h, d, small ? 0x5d6b58 : 0x8a6a3c), k.put(k.box(w + 0.003, h * 0.6, d + 0.003, small ? 0x687762 : 0x9a7746), { at: [0, h * 0.42, 0] }, g));
  k.put(k.page(id), { at: [0, h * 0.5, d / 2 + 0.0022] }, g);
  return k.put(g, { at, ry }, to);
}
export function createDark(k: LabKit) {
  const { ctx } = k,
    d = k.dark,
    fx = (x: number, y: number, z: number, n = 8) => () => ctx.fx.burst('drops', [x, y, z], n);
  // ───── таблички за ванночками: прислонены к рейке ─────
  (['dev', 'water', 'fix', 'gold'] as const).forEach((id, i) => {
    const [x, , z] = AT[id];
    k.put(k.page('p' + (i + 1), { gloss: 0.8 }), { at: [x + (i % 2 ? 0.004 : -0.003), Y + 0.029, z - 0.172], rx: -30, ry: [1.5, -2, 1, -1.5][i] }, d);
    k.put(k.box(0.112, 0.024, 0.016, 0x3a2618, 0.2), { at: [x, Y, z - 0.186], ry: [1.5, -2, 1, -1.5][i] }, d);
    k.spot('shade', 0.17, 0.05, [x, Y - 0.0002, z - 0.175], d);
  });
  devSide(k);
  // ───── 1 → 2: капли, мензурка, губка ─────
  k.spot('trail', 0.17, 0.055, [1.75, Y, -1.79], d, 4);
  k.drops([[1.655, -1.74, 0.0035], [1.692, -1.785, 0.0052], [1.735, -1.772, 0.0028], [1.79, -1.8, 0.0042], [1.838, -1.778, 0.0032], [1.846, -1.81, 0.002]], Y, d);
  k.model('beaker', { at: [1.685, Y, -1.945], ry: 20 }, d);
  k.model('db_sponge', { at: [1.805, Y, -1.935], ry: 24 }, d);
  k.spot('puddle', 0.15, 0.1, [1.81, Y, -1.915], d, 20);
  // стеклянная палочка мешать проявитель
  const rod = new THREE.Mesh(new THREE.CapsuleGeometry(0.003, 0.15, 4, 8), ctx.mats.get('glass'));
  k.put(rod, { at: [1.75, Y + 0.0032, -1.665], rx: 90, ry: 78 }, d);
  // ───── 2 → 3: стойка с пластинами, щипцы ─────
  const rack = k.model('drying_rack', { at: [2.25, Y, -1.965], ry: 90 }, d, { shade: 1 });
  (['negB', 'negA', 'negC', 'negA'] as const).forEach((id, i) => {
    // пластины 9×12 стоят в щелях: лицо к зрителю, изнанка тёмная
    const x = [-0.1, -0.04, 0.02, 0.08][i],
      g = new THREE.Group();
    g.add(k.put(k.box(0.09, 0.12, 0.0014, 0x55524c, 0.9), { at: [0, 0, 0] }, g), k.put(k.page(id, { gloss: 0.95 }), { at: [0, 0.06, 0.0011] }, g));
    k.put(g, { at: [-x, 0.027, i % 2 ? 0.004 : -0.003], ry: -90, rx: 0 }, rack);
  });
  k.model('tongs', { at: [2.25, Y, -1.665], ry: 14 }, d);
  k.drops([[2.33, -1.645, 0.004], [2.35, -1.68, 0.0026], [2.17, -1.7, 0.003]], Y, d);
  // ───── 3 → 4: гипосульфит, мел, проба тона ─────
  k.model('db_hypo', { at: [2.675, Y, -1.965], ry: -8 }, d);
  k.put(k.page('hypo', { k: 1.25, r: 0.0485 }), { at: [2.675 - 0.0068, Y + 0.046, -1.965 + 0.0482], ry: -8 }, d);
  k.powder(2.69, Y, -1.885, 0.13, 0.09, 90, 3, d);
  k.model('db_mortar', { at: [2.815, Y, -1.965], ry: 200 }, d);
  k.powder(2.825, Y, -1.9, 0.1, 0.07, 60, 5, d);
  k.put(k.page('tones', { bend: (u, v) => 0.0012 + 0.005 * u ** 4 + 0.001 * v }), { at: [2.755, Y, -1.785], rx: -90, ry: 7 }, d);
  k.spot('shade', 0.17, 0.08, [2.757, Y - 0.0003, -1.782], d, 7);
  k.spot('ring', 0.062, 0.062, [2.72, Y, -1.665], d, 70);
  // ───── справа от золота ─────
  k.model('db_goldcase', { at: [3.205, Y, -1.89], ry: -14 }, d);
  k.model('db_dropper', { at: [3.2, Y, -1.765], ry: 62 }, d);
  k.drops([[3.17, -1.70, 0.0036], [3.163, -1.685, 0.002]], Y, d);
  // бурые пальцы на краю: пирогаллол не отмывается
  k.spot('fingers', 0.078, 0.046, [1.42, Y, -1.535], d, 4);
  k.spot('fingers', 0.072, 0.042, [1.585, Y, -1.53], d, -8);
  k.spot('fingers', 0.07, 0.04, [2.44, Y, -1.533], d, 2);
  const beam = scales(k);
  shelves(k);
  walls(k);
  below(k);
  // ───── касания ─────
  const t = (id: string, label: string, say: string | string[], size: At, at: At, o = {}) => k.tap('lab-' + id, label, say, size, at, o);
  t('beaker', 'Мензурка', 'Мадам отмеряет на глаз. Глаз у неё с делениями.', [0.07, 0.14, 0.07], [1.685, Y + 0.07, -1.945], { sound: 'glassTap' });
  t('sponge', 'Губка', 'Губка вытирает стол. Стол потом вытирают тряпкой.', [0.1, 0.05, 0.08], [1.805, Y + 0.025, -1.935], { sound: 'drip', fx: fx(1.8, Y + 0.04, -1.93) });
  t('rack', 'Негативы сохнут', ['Нотариус Дюбрей. На негативе у него наконец светлый взгляд.', 'К печке не ставить: желатин стечёт, а с ним и нотариус.'], [0.1, 0.15, 0.27], [2.25, Y + 0.075, -1.98], { sound: 'glassTap' });
  t('hypo', '«Hyposulfite» · гипосульфит', 'Белые кристаллы. Похожи на сахар, поэтому кофе пьют в другой комнате.', [0.1, 0.13, 0.1], [2.675, Y + 0.065, -1.965], { sound: 'glassTap' });
  t('mortar', 'Мел для золотой ванны', 'Мел успокаивает золото. Жаль, на заказчиков не действует.', [0.09, 0.1, 0.09], [2.815, Y + 0.05, -1.965], { fx: () => ctx.fx.burst('dust', [2.815, Y + 0.06, -1.96], 8) });
  t('tones', '«Virage à l’or» · проба тона', ['Слева направо: без золота, бурый, шоколад, слива, сизый. Слива обведена.', 'Последний квадратик подписан «ardoise»: аспид. Так выглядит перебор.'], [0.15, 0.012, 0.065], [2.755, Y + 0.006, -1.785], { sound: 'paper' });
  t('gold', 'Хлорное золото', ['Пять гнёзд, четыре ампулы. Пятая ушла на свадьбу Ламбер.', 'Самая дорогая капля в доме. Дороже только стёкла на крыше.'], [0.1, 0.07, 0.07], [3.205, Y + 0.035, -1.9], { sound: 'glassTap', fx: () => ctx.fx.burst('gold', [3.2, Y + 0.05, -1.89], 6) });
  t('dropper', 'Пипетка', 'По капле. И считать вслух, даже если никто не слышит.', [0.06, 0.02, 0.11], [3.2, Y + 0.01, -1.765], { sound: 'drip' });
  return beam;
}
let second: THREE.Object3D;
/** Слева от проявителя: часы на подставке и полотенце. */
function devSide(k: LabKit) {
  const d = k.dark,
    w = k.model('db_watch', { at: [1.305, Y, -1.885], ry: 16 }, d),
    face = new THREE.Group();
  k.put(k.round('dial', 0.0233, 0.3), { at: [0, 0, 0.0056] }, face);
  const hand = (l: number, t: number, z: number) => k.solid(new THREE.BoxGeometry(t, l, 0.0004).translate(0, l * 0.36, z), 0x17151a, 0.6);
  k.put(hand(0.013, 0.0016, 0.0063), { rz: 50 }, face);
  k.put(hand(0.019, 0.0011, 0.0067), { rz: -62 }, face);
  // ось наклонена вместе с часами, крутится вложенный узел
  const axis = new THREE.Group();
  second = new THREE.Group();
  second.name = 'секундная стрелка';
  axis.add(second);
  second.add(k.solid(new THREE.BoxGeometry(0.0007, 0.024, 0.0003).translate(0, 0.0075, 0.0071), 0x9a2016, 0.4));
  face.add(axis);
  k.put(face, { at: [0, 0.062, 0], rx: -14 }, w);
  k.ctx.live.attach(axis);
  k.model('db_cloth', { at: [1.31, Y, -1.69], ry: -7 }, d);
  k.spot('fingers', 0.06, 0.036, [1.325, Y + 0.0285, -1.685], d, 40);
  k.tap('lab-watch', 'Часы на подставке', ['Часы мсье Перрена. Отстают на минуту в сутки, но секунды считают честно.', 'Мадам говорит: в темноте время идёт медленнее. Часы не согласны.'], [0.08, 0.11, 0.07], [1.305, Y + 0.055, -1.885], { sound: 'tick' });
  k.tap('lab-cloth', 'Полотенце', 'Было белым до пирогаллола. Как и ногти мадам.', [0.15, 0.03, 0.12], [1.31, Y + 0.015, -1.69], { sound: 'cloth' });
}
/** Аптечные весы: коромысло качается от касания. */
function scales(k: LabKit) {
  const at: At = [3.155, Y, -2.075],
    g = k.model('scales', { at, ry: -4 }, k.dark),
    beam = g.getObjectByName('beam');
  let a = 0,
    v = 0,
    pans: THREE.Object3D[] = [];
  if (beam) {
    pans = ['panL', 'panR'].map(n => beam.getObjectByName(n)!).filter(Boolean);
    beam.userData.dynamic = true;
    k.ctx.live.attach(beam);
  }
  k.tap('lab-scales', 'Аптечные весы', ['Слева бумажка, справа совесть. Пока поровну.', 'Качаются от вздоха. Поэтому здесь не вздыхают.'], [0.28, 0.24, 0.1], [at[0], at[1] + 0.13, at[2]], { sound: 'glassTap', fx: () => void (v += 1.1) });
  return (dt: number) => {
    if (!beam || (Math.abs(v) < 1e-3 && Math.abs(a) < 1e-3)) return;
    v += (-a * 14 - v * 0.55) * dt;
    a = Math.max(-0.1, Math.min(0.1, a + v * dt * 0.4));
    beam.rotation.z = a;
    for (const p of pans) p.rotation.z = -a;
  };
}
function shelves(k: LabKit) {
  const d = k.dark,
    z = L.z0 + 0.1,
    y = k.top(2.3, z, 1.45, 1.25),
    B = (n: string, id: string, x: number, w: number, s: number, ry = 0, dz = 0) => bottle(k, n, id, [x, y, z + dz], w, ry, s);
  // под фонарём только низкое: свет падает на стол
  k.model('db_candle', { at: [1.43, y, z + 0.01], ry: 160 }, d);
  k.model('db_matches', { at: [1.56, y, z + 0.03], ry: 24 }, d);
  B('bottle_a', 'pyro', 1.995, 0.031, 1.5, 6);
  B('bottle_b', 'soude', 2.085, 0.031, 1.45, -5, -0.01);
  B('bottle_d', 'bromure', 2.18, 0.0245, 1.45, 10, 0.012);
  plates(k, 'box13', [2.32, y, z - 0.002], 2, d);
  plates(k, 'box13', [2.318, y + 0.041, z], -4, d);
  plates(k, 'box9', [2.325, y + 0.082, z + 0.012], 7, d);
  B('bottle_c', 'alun', 2.46, 0.033, 1.5, -8, 0.015);
  B('bottle_e', 'vernis', 2.55, 0.034, 1.4, 4);
  const jar = k.model('jar', { at: [2.66, y, z - 0.005], ry: -6 }, d),
    lab = jar.getObjectByName('label');
  if (lab) lab.add(k.put(k.page('hypo', { k: 1.05, r: 0.046 }), { at: [0, 0, 0.0004] }, lab));
  B('bottle_a', 'cognac', 2.77, 0.031, 1.75, 14, -0.018);
  B('bottle_f', 'or', 2.845, 0.019, 1.5, -10, 0.02);
  k.model('funnel', { at: [2.95, y + 0.002, z], ry: 30 }, d);
  B('bottle_c', 'craie', 3.05, 0.033, 1.35, 5, 0.01);
  B('bottle_b', 'what', 3.14, 0.031, 1.3, -16, -0.004);
  // ───── полка на правой стене: лицом в комнату, к −X ─────
  const x2 = L.x1 - 0.1,
    y2 = k.top(x2, -1.0, 1.75, 1.55),
    R = (n: string, id: string, zz: number, w: number, s: number, ry = -90, dx = 0) => bottle(k, n, id, [x2 + dx, y2, zz], w, ry, s);
  R('bottle_b', 'eau', -1.82, 0.031, 2.3, -84);
  R('bottle_a', 'hypo', -1.7, 0.031, 2.1, -98, 0.01);
  for (let i = 0; i < 4; i++) plates(k, i === 3 ? 'box9' : 'box13', [x2, y2 + i * 0.041, -1.5 + (i % 2) * 0.006], -90 + [2, -3, 5, -9][i], d);
  for (let i = 0; i < 2; i++) plates(k, 'box13', [x2, y2 + i * 0.041, -1.31], -90 + [-2, 4][i], d);
  k.model('db_books', { at: [x2 - 0.005, y2, -1.04], ry: -90, k: 0.9 }, d);
  R('bottle_e', 'colle', -0.84, 0.034, 1.8, -80);
  R('bottle_d', 'bromure', -0.72, 0.0245, 1.7, -95, 0.01);
  k.model('db_trays', { at: [x2 - 0.005, y2, -0.42], ry: 84, k: 0.62 }, d);
  const t = (id: string, label: string, say: string | string[], x: number, w: number, h: number) => k.tap('lab-' + id, label, say, [w, h, 0.12], [x, y + h / 2, z + 0.01], { sound: 'glassTap' });
  t('candle', 'Огарок и спички', 'На случай, если фонарь погаснет. То есть чтобы испортить всё сразу.', 1.49, 0.2, 0.07);
  t('pyro', '«Pyrogallol, toxique» · пирогаллол, яд', 'Проявляет пластины, красит пальцы. Пробовать на вкус не советует никто.', 1.995, 0.08, 0.16);
  t('soude', '«Carbonate de soude» · сода', 'Подгоняет проявитель. Ею же мадам чистит чайник, но из другой банки.', 2.085, 0.075, 0.14);
  t('bromure', '«Bromure de potassium» · бромид', 'Придерживает проявитель. Характер у него как у швейцара.', 2.18, 0.07, 0.15);
  t('boxes', '«12 plaques 13×18» · коробка пластин', ['«Ouvrir au rouge!» Открывать при красном свете. Гастон открыл при белом. Один раз.', 'Верхняя коробка подписана «Vide?»: «Пустая?» Проверить никто не решается.'], 2.32, 0.15, 0.13);
  t('alun', '«Alun, pour l’été» · квасцы, на лето', 'В жару желатин сползает с пластины. Квасцы велят ему держаться.', 2.46, 0.07, 0.11);
  t('vernis', '«Vernis à négatifs» · лак', 'Негатив под лаком переживёт всех, кто на нём снят.', 2.55, 0.08, 0.13);
  t('cognac', '«Cognac, usage photographique»', ['Коньяк. Для фотографических целей. Целей в этом месяце было три.', 'Уровень отмечен карандашом. Отметок несколько.'], 2.77, 0.09, 0.19);
  t('funnel', 'Воронка с фильтром', 'Процеживает раствор от пыли, волос и одного усика.', 2.95, 0.1, 0.12);
  t('what', '«??? Ne pas jeter» · «??? Не выбрасывать»', 'Почерк покойного мсье Перрена. Стоит с восемьдесят девятого года.', 3.14, 0.08, 0.13);
  k.tap('lab-shelf', 'Запасы', 'Пластины, вода, справочники. Верхний заложен спичкой на слове «терпение».', [0.18, 0.24, 1.7], [x2, y2 + 0.12, -1.0], { sound: 'shutterBox' });
}
/** Бурые пятна проявителя прямо в цвете вершин: x, y, радиус в метрах модели. */
function blots(root: THREE.Object3D, list: [number, number, number][]) {
  const p = new THREE.Vector3(),
    brown = new THREE.Color(0x6b4322);
  root.updateWorldMatrix(true, true);
  const inv = root.matrixWorld.clone().invert();
  root.traverse(o => {
    const m = o as THREE.Mesh,
      c = m.isMesh && (m.geometry.attributes.color as THREE.BufferAttribute);
    if (!c) return;
    const a = m.geometry.attributes.position,
      mx = inv.clone().multiply(m.matrixWorld);
    for (let i = 0; i < c.count; i++) {
      p.fromBufferAttribute(a, i).applyMatrix4(mx);
      let q = 0;
      for (const [x, y, r] of list) q = Math.max(q, 1 - (Math.hypot(p.x - x, p.y - y) / r) ** 2);
      q *= 0.6;
      if (q > 0) c.setXYZ(i, c.getX(i) + (brown.r - c.getX(i)) * q, c.getY(i) + (brown.g - c.getY(i)) * q, c.getZ(i) + (brown.b - c.getZ(i)) * q);
    }
  });
}
function walls(k: LabKit) {
  const d = k.dark,
    zb = L.z0 + 0.001,
    xl = L.x0 + 0.001,
    xr = L.x1 - 0.001;
  // у фонаря
  k.model('db_brushes', { at: [1.485, 1.4, L.z0 + 0.03] }, d, { shade: 0, tint: { hairDark: 0x6b452c } });
  k.hang('lampnote', [2.0, 1.545, zb], 0, d, 2.5);
  k.hang('rules', [2.225, 1.75, zb], 0, d, -1);
  k.hang('calendar', [3.215, 1.66, zb], 0, d, 1);
  // левая стена: фартук и записка прежнего помощника, график
  const apron = k.model('db_apron', { at: [L.x0 + 0.05, 0.98, -1.3], ry: 90 }, d, { shade: 0 });
  blots(apron, [[-0.03, 0.42, 0.05], [0.05, 0.3, 0.07], [-0.1, 0.22, 0.045], [0.11, 0.38, 0.035], [0.02, 0.52, 0.03], [-0.13, 0.1, 0.05], [0.1, 0.13, 0.04]]);
  k.hang('bye', [xl, 1.5, -1.66], 90, d, -3);
  k.hang('chart', [xl, 1.74, -0.76], 90, d, 1.5);
  // верёвка со снимками под правой полкой
  const x = xr - 0.028,
    y = 1.4,
    sag = (z: number) => y - 0.03 * (1 - ((z + 1.0) / 0.92) ** 2),
    pts = Array.from({ length: 13 }, (_, i) => -1.92 + (i / 12) * 1.84).map(z => new THREE.Vector3(x, sag(z), z));
  d.add(k.solid(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.0016, 5), 0xc9b48c));
  const pin = (z: number, rz = 0) => k.put(k.box(0.007, 0.042, 0.011, 0xb08a58), { at: [x - 0.001, sag(z) - 0.03, z], rx: rz }, d);
  ([['dryPaw', -1.68], ['dryLady', -1.45], ['dryTwo', -1.22], ['dryChair', -0.62]] as const).forEach(([id, z], i) => {
    const c = [0.014, 0.02, 0.012, 0.022][i];
    k.put(k.page(id, { gloss: 0.55, bend: (u, v) => c * v * (1 - Math.cos((u - 0.5) * 3)) + 0.012 * v * v }), { at: [x - 0.002, sag(z) - 0.096, z], ry: -90, rz: [1, -1.5, 0.5, -1][i] }, d);
    pin(z - 0.045);
    pin(z + 0.045);
  });
  for (const z of [-1.0, -0.94, -0.4]) pin(z, 6);
  const t = (id: string, label: string, say: string | string[], size: At, at: At, sound: 'paper' | 'cloth' | 'page' = 'paper') => k.tap('lab-' + id, label, say, size, at, { sound });
  t('brushes', 'Кисти от пыли', 'Пылинка на пластине станет дырой на щеке. Кисть спешит, но не нажимает.', [0.12, 0.24, 0.05], [1.485, 1.51, -2.17], 'cloth');
  t('lampnote', '«Regarder à travers, pas dessus»', '«Смотреть насквозь, а не сверху». Относится к пластине. Кажется.', [0.1, 0.08, 0.02], [2.0, 1.545, -2.19]);
  t('rules', '«Chambre noire» · правила мадам', ['Стучать всегда. Рукой из закрепителя в проявитель не лезть. Считать вслух.', 'Ванночку баюкать, а не трясти. Пункт дописан после Гастона.', '«Не вышло? Переделаем. Скрыл? Никогда». Подпись: вдова Перрен.'], [0.22, 0.3, 0.02], [2.225, 1.75, -2.19]);
  t('calendar', 'Октябрь 1896', ['6-е обведено: «Царь, улицы перекрыты». Клиентов в тот день не было. Кот не в счёт.', '24-е обведено красным: «Стекольщик, наконец-то». После смерча его ждёт пол-Парижа.'], [0.18, 0.25, 0.02], [3.215, 1.66, -2.19], 'page');
  t('apron', 'Фартук Гастона', 'Прежний помощник оставил фартук. Пятна можно читать как дневник.', [0.08, 0.78, 0.42], [1.15, 1.36, -1.3], 'cloth');
  t('bye', 'Записка Гастона', '«Мадам, ухожу крутить ручку синематографа. Фартук чистый. Ну, почти».', [0.02, 0.1, 0.13], [1.11, 1.5, -1.66]);
  t('chart', '«Patience» · терпение', '«Рано», «вот!», «поздно». Весь учебник фотографии в одной кривой.', [0.02, 0.16, 0.22], [1.11, 1.74, -0.76]);
  t('paw', 'Снимок с лапой', 'Кот прошёл по мокрому листу. Проработка подушечек безупречна.', [0.05, 0.2, 0.14], [x - 0.01, 1.28, -1.68]);
  t('lady', 'Дама на верёвке', 'Мадам Рош, профиль. Второй профиль ей понравился меньше.', [0.05, 0.2, 0.14], [x - 0.01, 1.28, -1.45]);
  t('two', 'Две выдержки', 'Гастон снял две пары на одну пластину. Обе остались довольны соседями.', [0.05, 0.2, 0.14], [x - 0.01, 1.28, -1.22]);
  t('chair', 'Стул и шляпа', 'Господин выбрал формат, заплатил и ушёл. Позировать не счёл нужным.', [0.05, 0.2, 0.14], [x - 0.01, 1.28, -0.62]);
}
function below(k: LabKit) {
  const d = k.dark,
    y = k.top(2.3, -1.85, 0.6, 0.2, 0.5);
  k.model('db_trays', { at: [1.52, y, -1.83], ry: 90 }, d);
  k.model('db_crate', { at: [2.02, y, -1.84], ry: -3 }, d);
  k.put(k.page('crate'), { at: [2.02 - 0.007, y + 0.108, -1.84 + 0.1318], ry: -3 }, d);
  plates(k, 'box13', [2.42, y, -1.82], 12, d);
  plates(k, 'box13', [2.425, y + 0.041, -1.825], 3, d);
  k.model('db_carboy', { at: [2.88, y, -1.86], ry: 30, k: 0.92 }, d);
  const e = k.put(k.page('eau', { k: 1.9, r: 0.1 }), { at: [2.88, y + 0.254, -1.86 + 0.103] }, d);
  e.rotation.x = -0.75;
  k.model('db_bucket', { at: [1.37, 0, -0.42], ry: 30 }, d);
  k.tap('lab-crate', '«Plaques sèches, fragile» · сухие пластины, хрупкое', 'Верх указан дважды. Привезли всё равно боком.', [0.4, 0.26, 0.28], [2.02, y + 0.13, -1.84], { sound: 'shutterBox' });
  k.tap('lab-carboy', '«Eau distillée, ne pas boire»', 'Дистиллированная вода. «Не пить» написано не из заботы, а из экономии.', [0.34, 0.42, 0.3], [2.88, y + 0.21, -1.86], { sound: 'glassTap' });
  k.tap('lab-trays', 'Запасные ванночки', 'Верхняя треснула. Её берегут для тех, кто трясёт.', [0.38, 0.12, 0.32], [1.52, y + 0.06, -1.83], { sound: 'glassTap' });
  k.tap('lab-bucket', 'Ведро', 'Сюда сливают старый закрепитель. В нём серебро, и мадам это помнит.', [0.27, 0.28, 0.27], [1.37, 0.14, -0.42], { sound: 'slosh' });
}
/** Секундная стрелка идёт рывком, раз в секунду, с лёгкой отдачей. */
export function ticker() {
  let a = 0;
  return (dt: number, t: number) => {
    if (!second) return;
    a = damp(a, -Math.floor(t) * (Math.PI / 30), 28, dt);
    second.rotation.z = a;
  };
}

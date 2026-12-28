// Стол увеличителей: бумага, груша, щит с кружками, часы, таблица. Лист, луч и место перед ними свободны.
import * as THREE from 'three';
import { AT, BENCH as B, LAB } from '../layout';
import type { At, LabKit } from './lab-kit';
import type { PageId } from './lab-pages';
/** Закрытая коробка бумаги: нижняя часть, крышка, наклейка на торце и сверху. */
export function paperBox(k: LabKit, id: PageId, at: At, ry: number, c: number, top = false) {
  const g = new THREE.Group(),
    lid = new THREE.Color(c).offsetHSL(0, 0, 0.04);
  k.put(k.box(0.27, 0.036, 0.215, c), {}, g);
  k.put(k.box(0.2745, 0.024, 0.2195, lid, 0.1), { at: [0, 0.0135, 0] }, g);
  k.put(k.page(id), { at: [0, 0.019, 0.1112] }, g);
  if (top) k.put(k.page('paperTop', { gloss: 0.1 }), { at: [0, 0.0382, 0], rx: -90 }, g);
  return k.put(g, { at, ry });
}
export function createBench(k: LabKit) {
  const { ctx } = k,
    Y = k.top(1.02, -1.5, 1.1, B.y),
    wall = LAB.z0 + 0.001,
    t = k.tap.bind(k);
  // ───── левый угол: бумага ─────
  // за ней у стены место коробки со светофильтрами, перед ней — лупы для зерна: их ставит аниматор
  paperBox(k, 'paper1', [1.0, Y, -1.8], 2, 0x55606c);
  paperBox(k, 'paper2', [0.995, Y + 0.038, -1.803], -2, 0x8d6b34);
  k.spot('shade', 0.36, 0.3, [1.0, Y, -1.79]);
  k.model('nb_paper', { at: [1.002, Y + 0.0765, -1.798], ry: 4 }, { shade: 0 });
  const BX = 1.14,
    BZ = -1.545,
    bulb = k.model('nb_bulb', { at: [BX, Y, BZ], ry: 0 }, { all: true, tint: { rubberBlack: 0x84402c } }),
    nudge = k.mover(bulb, [BX, Y, BZ], [0.4, 0, 1], { stiff: 130, drag: 5, max: 0.22 });
  k.model('nb_pencils', { at: [0.915, Y, -1.56], ry: 30 });
  t('paper', 'Коробки с бумагой', ['«Осталось 7. Эйб!!!» Эйб утверждает, что листов было восемь.', '«Полночь», 8 на 10 дюймов. Свет увидит один раз, и лучше под увеличителем.'], [0.29, 0.075, 0.23], [1.0, Y + 0.037, -1.8], { sound: 'paper' });
  t('open', 'Открытая коробка', 'Чёрный конверт загнут дважды. Перед белым светом его трогают рукой: закрыт?', [0.29, 0.05, 0.23], [1.0, Y + 0.105, -1.8], { sound: 'paper' });
  t('bulb', 'Резиновая груша', ['Пффф! Пылинка на негативе станет белой точкой на носу.', 'Пффф. Дуть ртом нельзя: вместе с воздухом летит обед.'], [0.08, 0.16, 0.08], [BX, Y + 0.08, BZ], { sound: 'card', fx: () => (nudge.push(3), ctx.fx.burst('dust', [BX, Y + 0.16, BZ], 3)) });
  t('pencils', 'Банка с карандашами', 'Восковые пишут по мокрому, простые по сухому, ножницы ни по чему, но их всё время ищут.', [0.09, 0.19, 0.09], [0.915, Y + 0.09, -1.56], { sound: 'crayon' });
  // ───── у рамки: карточка печати, огрызок, линейка вдоль края ─────
  // доска увеличителя .5 м: верх на .0165, поля по бокам рамки по 7 см
  const top = Y + 0.0167,
    ex = AT.easel[0];
  k.put(k.page('ruler'), { at: [ex, Y + 0.0016, B.z1 - 0.016], rx: -90 });
  k.put(k.page('map', { k: 0.92, bend: (u, v) => 0.0008 + 0.004 * u * u * v }), { at: [ex + 0.212, top, -1.745], rx: -90, ry: -5 });
  k.put(k.page('strip', { bend: (_u, v) => 0.001 + 0.012 * (v - 0.5) ** 2 }), { at: [1.84, Y, -1.68], rx: -90, ry: 14 });
  const stub = new THREE.Group();
  k.put(k.solid(new THREE.CylinderGeometry(0.0038, 0.0038, 0.062, 6).rotateX(Math.PI / 2), 0x7c1c14, 0.5), {}, stub);
  k.put(k.solid(new THREE.ConeGeometry(0.0038, 0.013, 6).rotateX(-Math.PI / 2), 0xb08a58), { at: [0, 0, -0.0375] }, stub);
  k.put(stub, { at: [ex - 0.222, top + 0.0036, -1.63], ry: 9 });
  k.spot('ring', 0.075, 0.075, [2.03, Y, -1.6], 40);
  t('map', 'Карта печати', ['«Лицо: 6 придержать, небо: ещё 20». Так Сол записывает снимок, чтобы повторить.', '«Рукой ШЕВЕЛИТЬ». Замрёшь, и вокруг головы останется нимб.'], [0.065, 0.018, 0.1], [ex + 0.212, top + 0.008, -1.745], { sound: 'paper' });
  t('strip', 'Старая пробная полоска', 'Пять выдержек одной стены. Обведена третья. Спор о ней шёл до полуночи.', [0.07, 0.02, 0.2], [1.84, Y + 0.012, -1.68], { sound: 'paper' });
  t('ruler', 'Линейка', 'Прибита. Уносили четырежды. Пятый раз унесут вместе со столом.', [0.46, 0.012, 0.03], [ex, Y + 0.006, B.z1 - 0.016], { sound: 'card' });
  // ───── щит с кружками ─────
  const bx = 0.985,
    by = 1.2,
    // за щитом идёт труба с проводкой: он стоит на проставках
    z = wall + 0.024;
  k.model('nb_board', { at: [bx, by, z] }, { shade: 0 });
  k.put(k.page('board'), { at: [bx, by + 0.277, z + 0.0135] });
  const W: [string, number, string, string | string[]][] = [
    ['nb_wand_sol', 0, 'Кружок Сола', ['Рояльная струна, 1931 год. Сол: «Увеличители менялись, а этот всё тот же».', 'Большой для лиц, маленький для глаз. Глаза Сол открывает последними.']],
    ['nb_wand_nell', 1, 'Кот Нелл', 'Для кошачьих теней. Кота на снимке нет, но он подразумевается.'],
    ['nb_wand_mae', 2, 'Чайная ложка Мэй', 'Тень ложки мягкая и овальная, как лицо. Буфет недосчитался одной.'],
    ['nb_wand_abe', 3, 'Клок ваты Эйба', 'Края у ваты нет, и границы на снимке тоже не будет. Эйб дошёл до этого сам.'],
    ['nb_wand_rosa', 4, 'Пуговицы Розы', 'Три размера: ребёнок, взрослый, начальник.'],
    ['nb_wand_marv', 6, 'Звезда Марва', 'Марв не объясняет. Снимки у него, впрочем, хорошие.'],
  ];
  for (const [n, i, label, say] of W) {
    const x = bx - 0.21 + i * 0.07,
      m = k.model(n, { at: [x, by + 0.56, z + 0.006] }, { shade: 0, all: true }),
      go = k.mover(m, [x, by + 0.562, z + 0.036], [0, 0, 1], { stiff: 42, drag: 1.1, max: 0.6 });
    t('wand' + i, label, say, [0.062, 0.33, 0.05], [x, by + 0.41, z + 0.04], { sound: 'tap', fx: () => go.push(i % 2 ? -1.7 : 1.7) });
  }
  t('missing', 'Пустой гвоздь', ['«Взял? Верни!» Общий кружок сейчас у тебя.', 'Контур обведён карандашом. По нему кружок находят даже гости.'], [0.062, 0.33, 0.05], [bx + 0.14, by + 0.4, z + 0.04], { sound: 'tap' });
  // ───── между увеличителями: таблица и часы ─────
  k.hang('chart', [1.9, 1.29, wall], 0, -1.5);
  t('chart', 'Сколько держать', ['Двадцать градусов обведены: полторы минуты. При двадцати четырёх «как повезёт».', '«Август, 39 градусов: лёд класть СНАРУЖИ». Узнали опытным путём.'], [0.23, 0.31, 0.02], [1.9, 1.29, wall + 0.01], { sound: 'paper' });
  const cx = 1.9,
    cy = 1.455,
    clock = k.model('nb_clock', { at: [cx, cy, wall] }, { shade: 0 });
  k.put(k.round('dial', 0.109, 0.3), { at: [cx, cy + 0.13, wall + 0.0366] });
  const hand = (n: string) => {
    const o = clock.getObjectByName(n);
    if (!o) return null;
    // стрелка целиком красится в атлас: её вершины крутит общая сетка подвижного
    o.traverse(q => {
      const m = q as THREE.Mesh;
      if (m.isMesh && m.material !== k.sheet) {
        const c = (m.material as THREE.MeshStandardMaterial).name === 'steel' ? 0x59615a : 0xdff0b4;
        m.geometry = k.solid(m.geometry.clone(), c, 0.3).geometry;
        m.material = k.sheet;
      }
    });
    o.updateWorldMatrix(true, false);
    const p = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);
    k.ctx.live.attach(o);
    return k.mover(o, [p.x, p.y, p.z], [0, 0, -1], { stiff: 0 });
  };
  const hour = hand('hour'),
    min = hand('min'),
    sec = hand('sec');
  t('clock', 'Часы', ['Спешат на четыре минуты. Поправляли, но так все успевают на последний поезд.', 'Цифры светятся сами. В темноте это самая яркая вещь, поэтому висят в стороне.'], [0.26, 0.26, 0.05], [cx, cy + 0.13, wall + 0.03], { sound: 'timerTick' });
  let shown = -1;
  // вечер, без двадцати девять; секундная идёт рывком
  return (time: number) => {
    const s = Math.floor(time);
    if (s === shown) return;
    shown = s;
    const T = 20 * 3600 + 40 * 60 + s,
      R = Math.PI * 2;
    sec?.set(((T % 60) / 60) * R);
    if (s % 10 === 0 || min) min?.set(((T % 3600) / 3600) * R);
    hour?.set(((T % 43200) / 43200) * R);
  };
}

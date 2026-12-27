// Человек: узлы модели Blender (или простая замена) → скелет и 3–4 сетки с мягкой привязкой. Узлы «m_…» — сплошная лепка, веса костей считаются
// здесь по месту вершины; остальные узлы — кости, их сетки привязаны жёстко (глаза, веки, украшения).
import * as THREE from 'three';
import type { Ctx, PersonId } from '../core/types';
import { groupOf, kindOf, peopleMat, roughOf, stranded, type Group } from './people-mat';
import { rough } from './people-rough';

export const PARENT: Record<string, string> = {
  body: 'base', chest: 'body', neck: 'chest', head: 'neck', lap: 'base',
  jaw: 'head', mL: 'head', mR: 'head', ckL: 'head', ckR: 'head', browL: 'head', browR: 'head', eyeL: 'head', eyeR: 'head', lidL: 'head', lidR: 'head', earL: 'head', earR: 'head',
  armL: 'chest', foreL: 'armL', handL: 'foreL', armR: 'chest', foreR: 'armR', handR: 'foreR',
  tail0: 'body', tail1: 'tail0', tail2: 'tail1', tail3: 'tail2', tail4: 'tail3', tail5: 'tail4',
};
export interface Bone {
  o: THREE.Object3D;
  /** Поворот и место в покое. */
  q: THREE.Quaternion;
  p: THREE.Vector3;
  /** Точка в покое в системе человека. */
  at: THREE.Vector3;
}
export interface Figure {
  root: THREE.Group;
  b: Record<string, Bone>;
  has(n: string): boolean;
  /** Высота макушки над полом в покое. */
  top: number;
  /** Точка между глаз в системе кости head. */
  face: THREE.Vector3;
  size: THREE.Box3;
}
const sm = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
type W = Record<string, number>;
type Weigh = (p: THREE.Vector3) => W;

/** Веса лица и шеи. Точки сустава — из узлов модели, оси лица — оси узла head. */
function headWeights(b: Record<string, Bone>, toHead: THREE.Matrix4, cat: boolean, lip: THREE.Vector3 | null): Weigh {
  const N = b.neck.at,
    L = (n: string) => b[n]?.at.clone().applyMatrix4(toHead),
    mL = L('mL'), mR = L('mR'), ck = [L('ckL'), L('ckR')], br = [L('browL'), L('browR')],
    q = new THREE.Vector3(),
    k = mL ? Math.abs(mL.x) / 0.023 : 1;
  const g = (c: THREE.Vector3 | undefined, rx: number, ry: number, rz = rx) =>
    c ? Math.exp(-(((q.x - c.x) / (rx * k)) ** 2) - ((q.y - c.y) / (ry * k)) ** 2 - ((q.z - c.z) / (rz * k)) ** 2) : 0;
  return p => {
    q.copy(p).applyMatrix4(toHead);
    const w: W = {},
      toNeck = sm(N.y - 0.03, N.y + 0.015, p.y),
      c = q.y + 0.9 * Math.max(0, q.z),
      hd = cat ? sm(-0.03, 0.01, q.y + 0.4 * q.z) : sm(-0.05 * k, -0.004, c);
    w.chest = 1 - toNeck;
    w.neck = toNeck * (1 - hd);
    let rest = toNeck * hd;
    if (mL && mR && rest > 0.5) {
      const cy = (mL.y + mR.y) / 2,
        hw = Math.abs(mL.x),
        ax = Math.abs(q.x),
        wide = 0.0002 + 0.016 * k * sm(hw * 0.84, hw * 1.7, ax);
      let jaw = 0;
      // верхняя и нижняя губа расходятся по линии рта, а она изогнута: в середине ниже углов
      // та же линия, что ly() в p_c_face.py: дуга к углам и лёгкая волна
      const u = Math.min(1, ax / hw), bow = (v: number) => 0.0005 * k * (1 - Math.cos(5 * v)),
        mid = lip ? lip.y + bow(u) + (cy - lip.y - bow(1)) * u * u : cy;
      jaw = b.jaw ? (1 - sm(mid - wide, mid + wide * 0.8, q.y)) * sm(0.02 * k, 0.06 * k, q.z) : 0;
      // нижняя губа идёт за челюстью почти до самых углов: рот раскрывается полумесяцем, а не дыркой
      const open = 1 - 0.75 * jaw * (1 - sm(hw * 0.6, hw * 0.98, ax));
      const parts: [string, number][] = [
        ['mL', open * 0.92 * g(mL, 0.0125, 0.0125, 0.03)], ['mR', open * 0.92 * g(mR, 0.0125, 0.0125, 0.03)],
        ['ckL', 0.8 * g(ck[0], 0.02, 0.016, 0.03)], ['ckR', 0.8 * g(ck[1], 0.02, 0.016, 0.03)],
        ['browL', g(br[0], 0.022, 0.0125, 0.03)], ['browR', g(br[1], 0.022, 0.0125, 0.03)],
      ];
      for (const [n, v] of parts)
        if (v > 0.02 && b[n]) {
          const u = Math.min(1, v) * rest;
          w[n] = u;
          rest -= u;
        }
      w.jaw = rest * jaw;
      rest *= 1 - jaw;
    }
    w.head = rest;
    return w;
  };
}
/** Рука: плечо, предплечье, кисть с мягкими сгибами. */
function armWeights(b: Record<string, Bone>, s: 'L' | 'R'): Weigh {
  const A = b['arm' + s].at,
    E = b['fore' + s].at,
    H = b['hand' + s]?.at ?? E,
    d1 = E.clone().sub(A).normalize(),
    d2 = H.clone().sub(E).normalize(),
    e = d1.clone().add(d2).normalize(),
    q = new THREE.Vector3();
  return p => {
    const f = sm(-0.035, 0.035, q.copy(p).sub(E).dot(e)),
      h = b['hand' + s] ? sm(-0.012, 0.012, q.copy(p).sub(H).dot(d2)) : 0;
    return { ['arm' + s]: 1 - f, ['fore' + s]: f * (1 - h), ['hand' + s]: f * h };
  };
}
function torsoWeights(b: Record<string, Bone>): Weigh {
  const B = b.body.at.y,
    C = b.chest?.at.y ?? B + 0.2;
  return p => {
    const u = sm(B - 0.06, B + 0.07, p.y),
      c = b.chest ? sm(C - 0.1, C + 0.08, p.y) : 0;
    return { base: 1 - u, body: u * (1 - c), chest: u * c };
  };
}
/** Спящий кот: дышит спина и бок, лапы и низ лежат. */
const napWeights = (): Weigh => p => {
  const u = sm(0.025, 0.08, p.y) * sm(-0.13, -0.07, p.x);
  return { base: 1 - u, chest: u };
};
/** Хвост: по ближайшей точке цепочки. */
function tailWeights(b: Record<string, Bone>): Weigh {
  const names = Object.keys(b).filter(n => /^tail/.test(n)).sort(),
    q = new THREE.Vector3(),
    a = new THREE.Vector3();
  return p => {
    let best = 1e9,
      w: W = { body: 1 };
    for (let i = 0; i < names.length - 1; i++) {
      const A = b[names[i]].at,
        d = a.copy(b[names[i + 1]].at).sub(A),
        t = Math.min(1, Math.max(0, q.copy(p).sub(A).dot(d) / d.lengthSq())),
        r = q.copy(A).addScaledVector(d, t).distanceTo(p);
      if (r < best) {
        best = r;
        w = { [i ? names[i - 1] : 'body']: Math.max(0, 0.5 - t), [names[i]]: 1 - Math.abs(t - 0.5), [names[i + 1]]: Math.max(0, t - 0.5) };
      }
    }
    return w;
  };
}

class Bin {
  pos: number[] = [];
  nor: number[] = [];
  col: number[] = [];
  vis: number[] = [];
  fx: number[] = [];
  si: number[] = [];
  sw: number[] = [];
  idx: number[] = [];
}
/** Сетка для тени: вершины сливаются по клеткам 7 мм, мелкие треугольники пропадают. Размытие окна всё равно шире. */
function shadowIndex({ pos, idx }: Bin, size: number) {
  const S = 1 / size,
    cell = new Map<number, number>(),
    to = new Int32Array(pos.length / 3),
    out: number[] = [];
  for (let i = 0; i < to.length; i++) {
    const k = Math.floor(pos[i * 3] * S + 300) + 1000 * (Math.floor(pos[i * 3 + 1] * S + 300) + 1000 * Math.floor(pos[i * 3 + 2] * S + 300));
    to[i] = cell.get(k) ?? (cell.set(k, i), i);
  }
  const seen = new Set<string>();
  for (let i = 0; i < idx.length; i += 3) {
    const a = to[idx[i]], b = to[idx[i + 1]], c = to[idx[i + 2]];
    if (a === b || b === c || a === c) continue;
    const key = [a, b, c].sort((x, y) => x - y).join();
    if (!seen.has(key)) (seen.add(key), out.push(a, b, c));
  }
  return out;
}
export function figure(ctx: Ctx, id: PersonId | 'cat_nap'): Figure {
  const real = ctx.assets.has(id),
    src = real ? ctx.assets.model(id) : rough(ctx, id),
    nap = id === 'cat_nap',
    root = new THREE.Group(),
    b: Record<string, Bone> = {},
    names: string[] = [],
    rest: THREE.Matrix4[] = [];
  root.name = 'person-' + id;
  root.userData.dynamic = true;
  src.updateWorldMatrix(true, true);
  const inv = src.matrixWorld.clone().invert(),
    mats = new Map<string, THREE.Matrix4>([['base', new THREE.Matrix4()]]);
  src.traverse(o => {
    if (o.name in PARENT && !mats.has(o.name)) mats.set(o.name, inv.clone().multiply(o.matrixWorld));
  });
  const add = (n: string): Bone => {
    if (b[n]) return b[n];
    let up = PARENT[n];
    while (up && !mats.has(up)) up = PARENT[up];
    const o = new THREE.Object3D(),
      m = mats.get(n)!,
      par = up ? add(up) : null;
    o.name = n;
    (par?.o ?? root).add(o);
    (par ? mats.get(up)!.clone().invert().multiply(m) : m).decompose(o.position, o.quaternion, o.scale);
    o.scale.set(1, 1, 1);
    names.push(n);
    rest.push(m);
    return (b[n] = { o, q: o.quaternion.clone(), p: o.position.clone(), at: new THREE.Vector3().setFromMatrixPosition(m) });
  };
  for (const n of mats.keys()) add(n);
  const toHead = mats.get('head')!.clone().invert(),
    bins = new Map<Group, Bin>(),
    V = new THREE.Vector3(),
    N3 = new THREE.Matrix3(),
    box = new THREE.Box3(),
    top = { y: 0 };
  const mark = src.getObjectByName('lip'),
    lip = mark ? new THREE.Vector3().setFromMatrixPosition(inv.clone().multiply(mark.matrixWorld)).applyMatrix4(toHead) : null;
  const walk = (o: THREE.Object3D, bone: string, weigh: Weigh | null) => {
    if (b[o.name]) ((bone = o.name), (weigh = null));
    else if (nap && o.name === 'm_head') weigh = () => ({ head: 1 });
    else if (nap && o.name === 'm_torso') weigh = napWeights();
    else if (o.name === 'm_head' || o.name === 'm_hair') weigh = headWeights(b, toHead, id === 'cat', lip);
    else if (o.name === 'm_armL') weigh = armWeights(b, 'L');
    else if (o.name === 'm_armR') weigh = armWeights(b, 'R');
    else if (o.name === 'm_torso') weigh = torsoWeights(b);
    else if (o.name === 'm_tail') weigh = tailWeights(b);
    const m = o as THREE.Mesh;
    if (m.isMesh && !Array.isArray(m.material)) {
      const mt = m.material as THREE.MeshStandardMaterial,
        g = groupOf(mt.name),
        bin = bins.get(g) ?? bins.set(g, new Bin()).get(g)!,
        mx = inv.clone().multiply(m.matrixWorld),
        P = m.geometry.attributes.position,
        N = m.geometry.attributes.normal,
        U = m.geometry.attributes.uv,
        I = m.geometry.index,
        c = mt.color,
        r = roughOf(mt),
        kind = kindOf(mt.name),
        hair = stranded(mt.name),
        skin = kind === 1,
        v0 = bin.pos.length / 3;
      N3.getNormalMatrix(mx);
      for (let i = 0; i < P.count; i++) {
        V.fromBufferAttribute(P, i).applyMatrix4(mx);
        box.expandByPoint(V);
        top.y = Math.max(top.y, V.y);
        bin.pos.push(V.x, V.y, V.z);
        const w = Object.entries(weigh ? weigh(V) : { [bone]: 1 })
          .filter(e => e[1] > 0.004 && b[e[0]])
          .sort((x, y) => y[1] - x[1])
          .slice(0, 4);
        const sum = w.reduce((s, e) => s + e[1], 0) || 1;
        for (let j = 0; j < 4; j++) {
          bin.si.push(w[j] ? names.indexOf(w[j][0]) : 0);
          bin.sw.push(w[j] ? w[j][1] / sum : 0);
        }
        V.fromBufferAttribute(N, i).applyMatrix3(N3).normalize();
        bin.nor.push(V.x, V.y, V.z);
        if (real && U) {
          // упаковка набора people: u = r + 256·g + 65536·b (оттенок к цвету материала, 128 = 1), v = общее, боковое, верхнее затенение
          const u = Math.round(U.getX(i)),
            v = Math.round(U.getY(i));
          let kr = u & 255,
            kg = (u >> 8) & 255,
            kb = (u >> 16) & 255,
            wet = r;
          if (hair) ((kg = kb = kr), bin.fx.push(kind, ((u >> 8) / 65535) * 1.2));
          else bin.fx.push(kind, 0);
          // губы — краска на коже: они красные сильнее любого румянца и потому влажнее
          if (skin) wet = r - 0.14 * sm(0.72, 0.5, kg / Math.max(1, kr));
          bin.col.push((c.r * kr) / 128, (c.g * kg) / 128, (c.b * kb) / 128);
          bin.vis.push((v & 255) / 255, ((v >> 8) & 255) / 255, ((v >> 16) & 255) / 255, wet);
        } else {
          bin.col.push(c.r, c.g, c.b);
          bin.vis.push(1, 1, 1, r);
          bin.fx.push(hair ? 0 : kind, 0);
        }
      }
      const n = I?.count ?? P.count,
        flip = mx.determinant() < 0;
      for (let i = 0; i < n; i += 3) {
        const a = [0, 1, 2].map(j => v0 + (I ? I.getX(i + j) : i + j));
        bin.idx.push(a[0], a[flip ? 2 : 1], a[flip ? 1 : 2]);
      }
    }
    for (const k of o.children) walk(k, bone, weigh);
  };
  walk(src, 'base', null);
  const skel = new THREE.Skeleton(names.map(n => b[n].o) as unknown as THREE.Bone[], rest.map(m => m.clone().invert())),
    sphere = box.getBoundingSphere(new THREE.Sphere());
  sphere.radius += 0.25;
  for (const [g, q] of bins) {
    const geo = new THREE.BufferGeometry(),
      f = (n: string, a: number[], k: number) => geo.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), k)),
      u8 = (n: string, a: number[], k: number) => geo.setAttribute(n, new THREE.BufferAttribute(Uint8Array.from(a, v => Math.min(255, Math.max(0, Math.round(v * 255)))), k, true));
    f('position', q.pos, 3);
    f('normal', q.nor, 3);
    f('color', q.col, 3);
    u8('aVis', q.vis, 4);
    f('aFx', q.fx, 2);
    f('skinWeight', q.sw, 4);
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(q.si), 4));
    const full = q.idx.length,
      lod = shadowIndex(q, g === 'skin' ? 0.011 : 0.017);
    geo.setIndex(q.idx.concat(lod));
    geo.setDrawRange(0, full);
    geo.boundingSphere = sphere;
    const mesh = new THREE.SkinnedMesh(geo, peopleMat(ctx, g));
    mesh.boundingSphere = sphere;
    mesh.name = `person-${id}-${g}`;
    mesh.castShadow = mesh.receiveShadow = true;
    // в карты теней идёт огрублённая сетка на тех же вершинах: она лежит в конце индекса
    mesh.onBeforeShadow = () => geo.setDrawRange(full, lod.length);
    mesh.onAfterShadow = () => geo.setDrawRange(0, full);
    mesh.bind(skel, new THREE.Matrix4());
    root.add(mesh);
  }
  const face = b.eyeL && b.eyeR ? b.eyeL.at.clone().add(b.eyeR.at).multiplyScalar(0.5).applyMatrix4(toHead) : new THREE.Vector3(0, 0.05, 0.08);
  return { root, b, has: n => n in b, top: top.y, face, size: box };
}

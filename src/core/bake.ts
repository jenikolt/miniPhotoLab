// Склейка неподвижной геометрии по материалам: сотни предметов → единицы вызовов отрисовки.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
/** Узел с детьми остаётся в сцене пустым: общий материал, чтобы прогрев не собирал для него лишних шейдеров. */
const EMPTY = new THREE.MeshBasicMaterial({ name: 'пусто' });
/** Объекты с userData.dynamic (и их потомки), InstancedMesh, SkinnedMesh, прозрачные и невидимые не трогаются. cell — размер ячейки для отсечения. from — собрать содержимое нескольких корней в root. */
export function bake(root: THREE.Group, cell = 0, zone?: (box: THREE.Box3) => string, from: THREE.Object3D[] = [root]) {
  const box = new THREE.Box3();
  root.updateWorldMatrix(true, true);
  for (const r of from) r.updateWorldMatrix(true, true);
  const inv = root.matrixWorld.clone().invert(),
    bins = new Map<string, { mat: THREE.Material; geo: THREE.BufferGeometry[]; cast: boolean; recv: boolean; zone: string }>(),
    dead: THREE.Mesh[] = [];
  const walk = (o: THREE.Object3D) => {
    if (o.userData.dynamic || !o.visible) return;
    const m = o as THREE.Mesh;
    if (
      m.isMesh &&
      !(m as any).isInstancedMesh &&
      !(m as any).isSkinnedMesh &&
      !Array.isArray(m.material) &&
      !m.material.transparent &&
      !(m.material as any).isShaderMaterial &&
      m.renderOrder === 0
    ) {
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      const keep = ['position', 'normal', 'uv', ...(m.material.vertexColors ? ['color'] : [])];
      for (const k of Object.keys(g.attributes)) if (!keep.includes(k)) g.deleteAttribute(k);
      if (!g.attributes.normal) g.computeVertexNormals();
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      for (const k of Object.keys(g.attributes)) {
        const a = g.attributes[k] as THREE.BufferAttribute;
        if ((a as any).isInterleavedBufferAttribute || !(a.array instanceof Float32Array)) {
          const f = new Float32Array(a.count * a.itemSize);
          for (let i = 0; i < a.count; i++) for (let j = 0; j < a.itemSize; j++) f[i * a.itemSize + j] = a.getComponent(i, j);
          g.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize));
        }
      }
      g.morphAttributes = {};
      const mx = inv.clone().multiply(m.matrixWorld);
      g.applyMatrix4(mx);
      if (mx.determinant() < 0)
        for (const k of Object.keys(g.attributes)) {
          const a = g.attributes[k];
          for (let i = 0; i < a.count; i += 3)
            for (let j = 0; j < a.itemSize; j++) {
              const q = a.getComponent(i, j);
              a.setComponent(i, j, a.getComponent(i + 1, j));
              a.setComponent(i + 1, j, q);
            }
        }
      const z = zone ? zone((g.computeBoundingBox(), box.copy(g.boundingBox!))) : '';
      const p = mx.elements,
        sig = Object.keys(g.attributes)
          .sort()
          .map(k => k + g.attributes[k].itemSize)
          .join(),
        key = [m.material.uuid, m.castShadow, sig, z, cell ? Math.floor(p[12] / cell) + ',' + Math.floor(p[14] / cell) : ''].join('|');
      const b = bins.get(key);
      // тень на соседях по материалу почти бесплатна, лишний вызов отрисовки дороже
      if (b) b.recv ||= m.receiveShadow;
      b ? b.geo.push(g) : bins.set(key, { mat: m.material, geo: [g], cast: m.castShadow, recv: m.receiveShadow, zone: z });
      dead.push(m);
    }
    [...o.children].forEach(walk);
  };
  for (const r of from) [...r.children].forEach(walk);
  for (const m of dead) {
    if (!m.children.length) m.removeFromParent();
    else {
      m.geometry = new THREE.BufferGeometry();
      m.material = EMPTY;
      m.castShadow = false;
      m.layers.disableAll();
    }
  }
  // тени всей неподвижной обстановки — одна сетка из одних вершин: в проходе тени материал не важен
  const cast = [...bins.values()].filter(
    b => b.cast && b.mat.side === THREE.FrontSide && !b.mat.alphaTest && !(b.mat as THREE.MeshStandardMaterial).alphaMap,
  );
  if (cast.length > 1) {
    const all = cast.flatMap(b => b.geo),
      pos = new Float32Array(all.reduce((n, g) => n + g.attributes.position.array.length, 0));
    let at = 0;
    for (const g of all) {
      pos.set(g.attributes.position.array as Float32Array, at);
      at += g.attributes.position.array.length;
    }
    const g = new THREE.BufferGeometry(),
      m = new THREE.Mesh(g, EMPTY);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    m.name = 'baked:тень';
    m.castShadow = true;
    m.matrixAutoUpdate = false;
    // на экран не попадает: рисуется только в карту теней
    m.onBeforeShadow = () => g.setDrawRange(0, Infinity);
    m.onBeforeRender = () => g.setDrawRange(0, 0);
    root.add(m);
    for (const b of cast) b.cast = false;
  }
  for (const b of bins.values()) {
    const g = b.geo.length > 1 ? mergeGeometries(b.geo) : b.geo[0];
    if (!g) {
      console.warn('Склейка не удалась', b.mat.name);
      continue;
    }
    const m = new THREE.Mesh(g, b.mat);
    m.castShadow = b.cast;
    m.receiveShadow = b.recv;
    m.matrixAutoUpdate = false;
    m.name = 'baked:' + b.mat.name;
    m.userData.zone = b.zone;
    root.add(m);
    if (b.geo.length > 1) b.geo.forEach(q => q.dispose());
  }
}

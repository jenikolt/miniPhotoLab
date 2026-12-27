// Порядок после сборки: материал не должен в одном кадре рисовать и обычные сетки, и инстансы, и фигуры со скелетом —
// иначе three заново подбирает программу шейдера при каждом переключении.
import * as THREE from 'three';
type Kind = '' | 'inst' | 'color' | 'skin';
const kind = (o: THREE.Mesh): Kind =>
  (o as THREE.InstancedMesh).isInstancedMesh
    ? (o as THREE.InstancedMesh).instanceColor
      ? 'color'
      : 'inst'
    : (o as THREE.SkinnedMesh).isSkinnedMesh
      ? 'skin'
      : '';
export function tidy(scene: THREE.Object3D) {
  const users = new Map<THREE.Material, Map<Kind, THREE.Mesh[]>>(),
    depth: Partial<Record<Kind, THREE.MeshDepthMaterial>> = {};
  scene.traverse(q => {
    const o = q as THREE.Mesh;
    if (!o.isMesh || Array.isArray(o.material)) return;
    const k = kind(o),
      m = o.material;
    // прозрачное двустороннее рисуется дважды, каждый раз с пересборкой; одного прохода макету хватает
    if (m.transparent && m.side === THREE.DoubleSide) m.forceSinglePass = true;
    if (k && o.castShadow && !o.customDepthMaterial) o.customDepthMaterial = depth[k] ??= new THREE.MeshDepthMaterial();
    let u = users.get(m);
    if (!u) users.set(m, (u = new Map()));
    const list = u.get(k);
    list ? list.push(o) : u.set(k, [o]);
  });
  let n = 0;
  for (const [m, u] of users) {
    if (u.size < 2 || (m as THREE.ShaderMaterial).isShaderMaterial) continue;
    // исходный материал остаётся у самой обычной группы: на него могут смотреть модули
    const [, ...rest] = [...u].sort((a, b) => a[0].length - b[0].length);
    for (const [, list] of rest) {
      const c = m.clone();
      c.name = m.name;
      for (const o of list) o.material = c;
      n++;
    }
  }
  return n;
}

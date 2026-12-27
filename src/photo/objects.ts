// Предметы снимка: стеклянная пластина и лист бумаги. Геометрия здесь, картинку даёт index.ts, двигают игра и устройства.
import * as THREE from 'three';
import { PLATE } from '../core/layout';
const { w: W, h: H, t: T } = PLATE;
/** Плоскость XZ лицом +Y, верх картинки к -Z. mirror — картинка видна со стороны эмульсии. */
function face(y: number, mirror: boolean, nx = 1, nz = 1) {
  const g = new THREE.PlaneGeometry(W, H, nx, nz).rotateX(-Math.PI / 2).translate(0, y, 0);
  if (mirror) {
    const u = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < u.count; i++) u.setX(i, 1 - u.getX(i));
  }
  return g;
}
export function makePlate(front: THREE.Texture, through: THREE.Texture) {
  const root = new THREE.Group();
  root.name = 'plate';
  root.userData.dynamic = true;
  const glass = new THREE.MeshStandardMaterial({ name: 'plateGlass', color: 0x9fb8ac, roughness: 0.08, transparent: true, opacity: 0.2, depthWrite: false }),
    emulsion = new THREE.MeshStandardMaterial({ name: 'plateEmulsion', map: front, roughness: 0.55, transparent: true, side: THREE.DoubleSide }),
    // на просвет перед фонарём: свет лампы сквозь плотность, поверх остального
    glow = new THREE.MeshBasicMaterial({ name: 'plateGlow', map: through, color: 0x000000, transparent: true, opacity: 0, side: THREE.DoubleSide, toneMapped: false });
  const slab = new THREE.Mesh(new THREE.BoxGeometry(W, T, H).translate(0, -T / 2, 0), glass),
    top = new THREE.Mesh(face(0.0004, true), emulsion),
    light = new THREE.Mesh(face(0.0008, true), glow);
  slab.renderOrder = 2;
  top.renderOrder = 3;
  light.renderOrder = 4;
  light.visible = false;
  root.add(slab, top, light);
  return { root, glass, emulsion, glow, light };
}
export function makeSheet(front: THREE.Texture) {
  const root = new THREE.Group() as THREE.Group & { bend?(k: number): void };
  root.name = 'sheet';
  root.userData.dynamic = true;
  const N = 16,
    g = face(0, false, 1, N),
    p = g.attributes.position as THREE.BufferAttribute,
    z0 = Array.from({ length: p.count }, (_, i) => p.getZ(i)),
    print = new THREE.MeshStandardMaterial({ name: 'sheetPrint', map: front, roughness: 0.62 }),
    back = new THREE.MeshStandardMaterial({ name: 'sheetBack', color: 0xe9e2d0, roughness: 0.9, side: THREE.BackSide });
  const a = new THREE.Mesh(g, print),
    b = new THREE.Mesh(g, back);
  a.castShadow = b.receiveShadow = a.receiveShadow = true;
  root.add(a, b);
  let last = -1;
  /** Ближняя половина листа (z > 0) уходит дугой вверх. */
  root.bend = k => {
    if (Math.abs(k - last) < 0.002) return;
    last = k;
    const ang = k * 2.3,
      L = H / 2;
    for (let i = 0; i < p.count; i++) {
      const s = Math.max(0, z0[i]),
        t = (s / L) * ang,
        r = ang > 1e-3 ? L / ang : 0;
      p.setZ(i, z0[i] <= 0 || !r ? z0[i] : r * Math.sin(t));
      // еле заметная волна: лист не идеально плоский
      p.setY(i, (z0[i] > 0 && r ? r * (1 - Math.cos(t)) : 0) + 0.0007 * Math.sin(z0[i] * 40 + p.getX(i) * 25));
    }
    p.needsUpdate = true;
    g.computeVertexNormals();
  };
  root.bend(0);
  return { root, print, back };
}

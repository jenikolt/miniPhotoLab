// Живые предметы: касание сцены находит ближайший по лучу и показывает реплику, карточку или своё действие.
import * as THREE from 'three';
import type { Ctx, Tap } from './types';
const ghost = new THREE.MeshBasicMaterial();
/** Невидимая зона касания: не рисуется и не склеивается, видна только лучу. */
export function tapBox(parent: THREE.Object3D, size: [number, number, number], at: [number, number, number]) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(...size), ghost);
  m.position.set(...at);
  m.visible = false;
  m.userData.dynamic = true;
  parent.add(m);
  return m;
}
export class Taps {
  private list = new Map<string, Tap>();
  constructor(private ctx: Ctx) {}
  add(t: Tap) {
    this.list.set(t.id, t);
  }
  remove(id: string) {
    this.list.delete(id);
  }
  clear(prefix: string) {
    for (const k of [...this.list.keys()]) if (k.startsWith(prefix)) this.list.delete(k);
  }
  find(ray: THREE.Raycaster): Tap | null {
    let best: Tap | null = null,
      d = Infinity;
    for (const t of this.list.values()) {
      if (best?.top && !t.top) continue;
      if (t.enabled && !t.enabled()) continue;
      let shown = !!t.obj.parent;
      t.obj.traverseAncestors(o => {
        if (!o.visible) shown = false;
      });
      if (!shown) continue;
      const h = ray.intersectObject(t.obj, true)[0];
      if (h && (h.distance < d || (t.top && !best?.top))) {
        d = h.distance;
        best = t;
      }
    }
    return best;
  }
  use(t: Tap) {
    t.onTap?.();
    const s = typeof t.say === 'function' ? t.say() : t.say;
    if (s) this.ctx.ui.say(s, Math.max(3, s.length * 0.07));
  }
}

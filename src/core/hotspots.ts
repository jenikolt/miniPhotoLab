import * as THREE from 'three';
import type { Ctx, Hotspot } from './types';
import type { Stage } from './stage';
import { ICON } from '../ui/icons';
/** Метки станций: настоящие кнопки поверх холста (касание, мышь, клавиатура). */
export class Hotspots {
  private list = new Map<string, { h: Hotspot; el: HTMLButtonElement; text: HTMLSpanElement; shown: boolean; label: string }>();
  private v = new THREE.Vector3();
  hidden = false;
  constructor(
    private ctx: Ctx,
    private stage: Stage,
    private root: HTMLElement,
  ) {}
  add(h: Hotspot) {
    this.remove(h.id);
    const el = document.createElement('button'),
      dot = document.createElement('i'),
      text = document.createElement('span');
    if (h.icon) dot.innerHTML = ICON[h.icon] ?? '';
    el.type = 'button';
    el.className = 'spot';
    el.append(dot, text);
    el.hidden = true;
    el.onclick = () => h.onUse();
    this.root.append(el);
    this.list.set(h.id, { h, el, text, shown: false, label: '' });
    return h;
  }
  remove(id: string) {
    this.list.get(id)?.el.remove();
    this.list.delete(id);
  }
  clear(prefix: string) {
    for (const k of [...this.list.keys()]) if (k.startsWith(prefix)) this.remove(k);
  }
  update() {
    const { rig, camera } = this.ctx,
      f = this.stage.free;
    for (const s of this.list.values()) {
      let vis = !this.hidden && s.h.from.includes(rig.pose) && (s.h.enabled?.() ?? true);
      if (vis) {
        const marked = !!s.h.marked?.();
        this.v.copy(s.h.pos).project(camera);
        let x = ((this.v.x + 1) / 2) * innerWidth,
          y = ((1 - this.v.y) / 2) * innerHeight;
        const inside = x > f.x + 12 && x < f.x + f.w - 12 && y > f.y + 8 && y < f.y + f.h - 8;
        vis = this.v.z < 1 && (inside || marked);
        if (vis) {
          x = Math.max(f.x + 26, Math.min(f.x + f.w - 26, x));
          y = Math.max(f.y + 34, Math.min(f.y + f.h - 26, y));
          s.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
          s.el.classList.toggle('left', x > f.x + f.w * 0.75);
          s.el.classList.toggle('mark', marked);
          const l = typeof s.h.label === 'string' ? s.h.label : s.h.label();
          if (l !== s.label) s.text.textContent = s.label = l;
        }
      }
      if (vis !== s.shown) {
        s.shown = vis;
        s.el.hidden = !vis;
      }
    }
  }
}

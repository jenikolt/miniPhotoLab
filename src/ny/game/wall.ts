// Снимки игрока на стене: по одному предмету на место, картинка из сохранения.
import * as THREE from 'three';
import { SHEET, type SlotId } from '../layout';
import type { Ctx } from '../types';
import type { Store } from './store';
import type { Work } from './schema';
export function createWall(ctx: Ctx, store: Store, pics: Map<string, HTMLCanvasElement | HTMLImageElement>) {
  const geo = new THREE.PlaneGeometry(SHEET.w, SHEET.h).rotateX(-Math.PI / 2),
    cells = Array.from({ length: 6 }, () => {
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ name: 'wallPrint', color: 0xffffff, roughness: 0.7 }));
      m.name = 'wallPrint';
      m.userData.dynamic = true;
      m.visible = false;
      return m;
    });
  const wall = {
    hang(i: number, pic: HTMLCanvasElement | HTMLImageElement | null, turned: boolean) {
      const m = cells[i],
        mat = m.material;
      if (!pic) {
        m.visible = false;
        return;
      }
      const c = document.createElement('canvas'),
        w = (pic as HTMLImageElement).naturalWidth || pic.width,
        h = (pic as HTMLImageElement).naturalHeight || pic.height;
      c.width = w;
      c.height = h;
      c.getContext('2d')!.drawImage(pic, 0, 0);
      mat.map?.dispose();
      const t = new THREE.CanvasTexture(c),
        first = !mat.map;
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      mat.map = t;
      if (first) mat.needsUpdate = true;
      m.scale.set(turned ? SHEET.h / SHEET.w : 1, 1, turned ? SHEET.w / SHEET.h : 1);
      ctx.entities.dev.slot(`wall${i}` as SlotId).add(m);
      m.position.set(0, 0.0005, 0);
      m.visible = true;
      void ctx.entities.dev.peg(i, true);
    },
    /** На время показа живого листа место освобождается. */
    show(i: number, on: boolean) {
      cells[i].visible = on && !!(cells[i].material as THREE.MeshStandardMaterial).map;
    },
    async load() {
      await Promise.all(store.works().map(async (w: Work) => {
        const pic = await store.print(w.id);
        if (pic) pics.set(w.id, pic);
        wall.hang(w.wall, pic, w.crop.turned);
      }));
    },
  };
  return wall;
}

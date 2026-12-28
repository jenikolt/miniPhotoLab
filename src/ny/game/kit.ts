// Общее для шагов: перенос листа, реплики, свет комнат, загрузка негатива.
import * as THREE from 'three';
import { ease, tween, wait } from '../../core/anim';
import { openCard } from '../../game/cards';
import type { PanelSpec, UIRoot } from '../../ui';
import { btn } from '../../ui/dom';
import type { Spot } from '../../photo/paper';
import { frameOf } from '../photo';
import type { Ctx, FilterId, Gesture, PersonId, PoseId, SceneId, SlotId } from '../types';
import { content } from './content';
import { heir, heirNegative } from './heir';
import { rules } from './rules';
import { STEPS, type Frame, type Line, type StepId } from './schema';
import type { Job, Store } from './store';
import { createWall } from './wall';
/** Цвет стекла светофильтра: луч на листе окрашен, бумага видит контраст. */
export const TINT: Record<FilterId, { glass: string; beam: number; name: string }> = {
  1: { glass: '#f2d53c', beam: 0xffe07a, name: 'очень мягко' },
  3: { glass: '#f3e58c', beam: 0xffeaa6, name: 'мягко' },
  5: { glass: '#efeee6', beam: 0xffecd0, name: 'обычно' },
  7: { glass: '#a9c0e6', beam: 0xd5defa, name: 'жёстко' },
  10: { glass: '#5b7fd0', beam: 0xa9bdf5, name: 'очень жёстко' },
};
export const FILTERS: FilterId[] = [1, 3, 5, 7, 10];
/** Верные секунды главного места при любом кадре: лампу подбирает Мэй. */
export const GOAL = 10;
export interface Live {
  update?(dt: number): void;
  key?(code: string, down: boolean): void;
  gesture?: Gesture;
  /** Отойти сейчас нельзя: горит лампа увеличителя. */
  holdsCamera?(): boolean;
}
export type Result = StepId | 'next' | 'left';
export const spot = (a: readonly [number, number, number, number]): Spot => ({ x: a[0], y: a[1], rx: a[2], ry: a[3] });
export const spots = (f: Frame) => ({ main: spot(f.main), dodge: f.dodge.map(spot), burn: f.burn.map(spot) });
type Thing = 'sheet' | 'strip' | 'contact';
export function createKit(ctx: Ctx, ui: UIRoot, store: Store) {
  const { photo } = ctx as unknown as { photo: import('../../photo/enlarger').Enlarger },
    { dev, people } = ctx.entities,
    p0 = new THREE.Vector3(),
    p1 = new THREE.Vector3(),
    q0 = new THREE.Quaternion(),
    q1 = new THREE.Quaternion(),
    plane = new THREE.Plane(),
    up = new THREE.Vector3(),
    ray = new THREE.Raycaster(),
    ndc = new THREE.Vector2();
  const pics = new Map<string, HTMLCanvasElement | HTMLImageElement>();
  let live: Live = {},
    token = 0,
    loaded = '';
  const world = (o: THREE.Object3D, p: THREE.Vector3, q: THREE.Quaternion) => {
      o.updateWorldMatrix(true, false);
      o.matrixWorld.decompose(p, q, new THREE.Vector3());
    },
    thing = { sheet: photo.sheet, strip: photo.strip, contact: photo.contact };
  const k = {
    ctx, ui, photo, dev, people, store, rules, content,
    /** Готовые отпечатки: снимок по имени работы. */
    pics,
    wall: createWall(ctx, store, pics),
    get live() {
      return live;
    },
    use(l: Live) {
      live = l;
      ctx.gesture = l.gesture ?? null;
      ui.hint(null);
    },
    begin: () => ++token,
    alive: (t: number) => t === token,
    get token() {
      return token;
    },
    async go(p: PoseId) {
      await Promise.race([ctx.rig.go(p), wait(2.2)]);
    },
    /** Далёкий переход — через затемнение. */
    async room(p: PoseId, before?: () => void | Promise<unknown>) {
      ui.panel(null);
      ui.hint(null);
      await ui.fade(true, 320);
      await before?.();
      await ctx.rig.go(p, { instant: true });
      await wait(0.12);
      await ui.fade(false, 420);
    },
    /** Свет и звук места. */
    place(a: 'loft' | 'lab', scene: SceneId = 'work') {
      const { env, audio } = ctx;
      env.beam = env.beamTo = 0;
      photo.glow(0);
      photo.hold(null);
      dev.tool(null);
      void dev.grain(false);
      photo.grain.visible = false;
      env.white = env.whiteTo = 0;
      env.amber = env.amberTo = 1;
      env.hallTo = scene === 'show' ? 0.6 : 1;
      env.showTo = scene === 'show' || scene === 'crit' ? 1 : 0.35;
      people.scene(scene);
      audio.loop('loft', a === 'loft' ? 1 : 0.12);
      audio.loop('lab', a === 'lab' ? 1 : 0);
      audio.loop('radio', a === 'loft' && scene === 'work' ? 0.6 : 0);
      audio.loop('beam', 0);
      audio.loop('liquid', 0);
    },
    /** Белый свет в тёмной комнате: дёргают шнур. */
    async white(on: boolean) {
      await dev.cord();
      ctx.env.whiteTo = on ? 1 : 0;
      ctx.env.amberTo = on ? 0 : 1;
    },
    /** Лампа увеличителя. */
    beam(on: boolean) {
      const { env, audio } = ctx;
      if (env.beamTo === (on ? 1 : 0)) return;
      env.beamTo = on ? 1 : 0;
      audio.play(on ? 'lampOn' : 'lampOff');
      audio.loop('beam', on ? 1 : 0);
    },
    async put(what: Thing, to: SlotId, o: { instant?: boolean; sec?: number; up?: number; high?: number; tongs?: boolean } = {}) {
      const obj = thing[what],
        slot = dev.slot(to),
        y = o.high ?? 0;
      const land = () => {
        slot.add(obj);
        obj.position.set(0, y, 0);
        obj.rotation.set(0, 0, 0);
        obj.visible = true;
        ctx.shadowsDirty();
      };
      if (o.instant || !obj.visible || !obj.parent) return land();
      const a = new THREE.Vector3(),
        qa = new THREE.Quaternion();
      world(obj, a, qa);
      ctx.live.add(obj);
      if (o.tongs) dev.tongs(true);
      await tween(
        o.sec ?? 0.9,
        t => {
          world(slot, p1, q1);
          p0.lerpVectors(a, p1, t);
          p0.y += Math.sin(t * Math.PI) * (o.up ?? 0.1);
          obj.position.copy(p0);
          obj.quaternion.copy(q0.slerpQuaternions(qa, q1, t));
          ctx.shadowsDirty();
        },
        ease.io,
      );
      if (o.tongs) dev.tongs(false);
      land();
    },
    hide(...w: Thing[]) {
      for (const n of w) {
        thing[n].visible = false;
        ctx.live.add(thing[n]);
      }
    },
    /** Точка экрана → точка предмета 0..1 (v вниз). lift — на сколько пикселей выше пальца. */
    touch(what: Thing, x: number, y: number, lift = 0): [number, number] {
      const o = thing[what],
        m = o.children[0] as THREE.Mesh<THREE.PlaneGeometry>;
      ray.setFromCamera(ndc.set((x / innerWidth) * 2 - 1, 1 - ((y - lift) / innerHeight) * 2), ctx.camera);
      o.updateWorldMatrix(true, false);
      plane.setFromNormalAndCoplanarPoint(up.set(0, 1, 0).transformDirection(o.matrixWorld), p0.setFromMatrixPosition(o.matrixWorld));
      if (!ray.ray.intersectPlane(plane, p1)) return [0.5, 0.5];
      o.worldToLocal(p1);
      const g = m.geometry.parameters;
      return [p1.x / g.width + 0.5, p1.z / g.height + 0.5];
    },
    /** Точка листа в мире. */
    onSheet(what: Thing, u: number, v: number) {
      const g = (thing[what].children[0] as THREE.Mesh<THREE.PlaneGeometry>).geometry.parameters;
      return () => thing[what].localToWorld(new THREE.Vector3((u - 0.5) * g.width, 0.01, (v - 0.5) * g.height));
    },
    say(l: Line, sec?: number) {
      ui.say(l.text, sec, l.who);
      ctx.audio.voice(l.who, l.text, l.mood);
      if (l.mood) people.mood(l.who, l.mood);
      people.act(l.who, 'talk', Math.min(4, 1 + l.text.length * 0.04));
    },
    why(s: StepId) {
      if (!store.learned().has(s)) k.say(content.STEP[s].why);
    },
    at(o: THREE.Object3D, dx = 0, dy = 0, dz = 0) {
      const v = new THREE.Vector3();
      return () => o.getWorldPosition(v).add(p1.set(dx, dy, dz));
    },
    card: (id: string) => openCard(ctx, ui, content.CARDS, id),
    panel(step: StepId, o: Partial<PanelSpec> = {}, job?: Job) {
      const s = content.STEP[step],
        list = job?.order === 'plate96' ? STEPS.slice(1) : STEPS,
        i = list.indexOf(step as never);
      ui.trail(i, list.length, `Шаг ${i + 1} из ${list.length}`);
      ui.panel({ title: s.title, line: s.line, card: () => k.card(s.card), ...o });
    },
    back: (on: () => void, text = 'Назад') => btn(text, on, 'ghost'),
    /** Описание кадра этой работы. */
    frame(job: Pick<Job, 'order' | 'frame'>): Frame {
      return (job.order === 'plate96' ? heir()?.frame : frameOf(job.frame ?? '')) ?? frameOf('')!;
    },
    /** Негатив этой работы в увеличителе, с её кадрировкой и числами. */
    async load(job: Job): Promise<boolean> {
      const key = `${job.order}:${job.frame}`;
      if (loaded !== key) {
        let img: CanvasImageSource | null = null;
        if (job.order === 'plate96') {
          const h = heir();
          img = h && (await heirNegative(h));
        } else if (job.frame) {
          const i = new Image();
          i.src = ctx.assets.url(`photos/ny/${job.frame}.webp`);
          img = await i.decode().then(() => i, () => null);
        }
        if (!img) return false;
        photo.load(img, job.lamp);
        loaded = key;
      }
      photo.frame(job.crop);
      photo.lamp(job.lamp);
      photo.set({ soft: job.soft, filter: job.filter, dev: job.dev, uneven: job.uneven, flash: job.flash, fix: job.fix });
      photo.glow(0, TINT[job.filter].beam);
      dev.easel(job.crop.turned);
      dev.enlarger.height(ctx.env.height = heightOf(job.crop.zoom));
      return true;
    },
  };
  return k;
}
export type Kit = ReturnType<typeof createKit>;
/** Высота головы 0..1 ↔ увеличение. */
const Z0 = 0.86, Z1 = 2.4;
export const heightOf = (zoom: number) => Math.min(1, Math.max(0, Math.log(zoom / Z0) / Math.log(Z1 / Z0)));
export const zoomOf = (h: number) => Z0 * (Z1 / Z0) ** h;

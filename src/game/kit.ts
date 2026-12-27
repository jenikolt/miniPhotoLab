// Общее для шагов: перенос пластины и листа, реплики, справки, паспарту.
import * as THREE from 'three';
import { ease, tween, wait } from '../core/anim';
import type { Ctx, Gesture, PersonId, PoseId, SlotId } from '../core/types';
import type { PhotoLab } from '../photo/types';
import type { PanelSpec, UIRoot } from '../ui';
import { el } from '../ui/dom';
import { content } from './content';
import { rules } from './rules';
import type { Line, MountId, StepId } from './schema';
import { STEPS } from './schema';
import type { Job, Store } from './store';
export const CARD_COLOR: Record<MountId, { base: string; ink: string; name: string }> = {
  cream: { base: '#efe5cf', ink: '#a67c33', name: 'Кремовое' },
  green: { base: '#46584a', ink: '#d9b45a', name: 'Зелёное' },
  black: { base: '#2a2422', ink: '#d9b45a', name: 'Чёрное' },
};
/** Живой шаг: что делать каждый кадр и на клавиши. */
export interface Live {
  update?(dt: number): void;
  key?(code: string, down: boolean): void;
  gesture?: Gesture;
  /** Отойти от дела сейчас нельзя: крышка снята. */
  holdsCamera?(): boolean;
}
export type Result = StepId | 'next' | 'reshoot' | 'left';
export function createKit(ctx: Ctx, ui: UIRoot, store: Store) {
  const photo = ctx.photo as PhotoLab,
    { dev, people } = ctx.entities,
    q0 = new THREE.Quaternion(),
    q1 = new THREE.Quaternion(),
    p0 = new THREE.Vector3(),
    p1 = new THREE.Vector3();
  let live: Live = {},
    token = 0;
  // паспарту: картон с золотым тиснением, снимок ложится на него
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 800;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const side = new THREE.MeshStandardMaterial({ name: 'mountSide', color: 0xe6d9bd, roughness: 0.9 }),
    top = new THREE.MeshStandardMaterial({ name: 'mountTop', map: tex, roughness: 0.75 }),
    mount = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.0024, 0.25), [side, side, top, side, side, side]);
  mount.name = 'mount';
  mount.userData.dynamic = true;
  mount.castShadow = true;
  mount.visible = false;
  ctx.live.add(mount);
  /** stamped: тиснение уже есть. Лежачий снимок — картон тоже лежит. */
  function drawMount(id: MountId, stamped: boolean, turned: boolean) {
    const g = cv.getContext('2d')!,
      c = CARD_COLOR[id];
    g.resetTransform();
    g.fillStyle = c.base;
    g.fillRect(0, 0, 512, 800);
    g.strokeStyle = c.ink;
    g.lineWidth = 3;
    g.strokeRect(14, 14, 484, 772);
    if (stamped) {
      g.fillStyle = c.ink;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      if (turned) {
        g.translate(466, 400);
        g.rotate(Math.PI / 2);
      } else g.translate(256, 730);
      g.font = '700 38px "Old Standard TT"';
      g.fillText('Mme PERRIN', 0, -12);
      g.font = 'italic 400 26px "Old Standard TT"';
      g.fillText('Photographe · Paris', 0, 22);
    }
    tex.needsUpdate = true;
  }
  const world = (o: THREE.Object3D, p: THREE.Vector3, q: THREE.Quaternion) => {
    o.updateWorldMatrix(true, false);
    o.matrixWorld.decompose(p, q, new THREE.Vector3());
  };
  const thing = { plate: photo.plate, sheet: photo.sheet, mount } as Record<'plate' | 'sheet' | 'mount', THREE.Object3D>;
  /** Высота над слотом: пластина под листом, лист на картоне. */
  const lift = { plate: 0, sheet: 0, mount: 0 };
  // подголовник стоит только у портрета: коту он ни к чему, а в группе торчит за отцом
  const { cast } = people;
  people.cast = list => {
    cast(list);
    const h = ctx.live.getObjectByName('headrest');
    if (h) {
      h.visible = !list.length || list.includes('clemence');
      // на снимке опоры не видно: хороший фотограф прятал её за моделью
      h.traverse(o => o.layers.set(1));
    }
    ctx.shadowsDirty();
  };
  const k = {
    ctx,
    ui,
    photo,
    dev,
    people,
    store,
    rules,
    content,
    mount,
    drawMount,
    get live() {
      return live;
    },
    /** Новый шаг: прежние жесты и подсказки сняты. */
    use(l: Live) {
      live = l;
      ctx.gesture = l.gesture ?? null;
      ui.hint(null);
    },
    /** Номер партии: показ, начатый до выхода в меню, себя узнаёт и умолкает. */
    begin: () => ++token,
    alive: (t: number) => t === token,
    get token() {
      return token;
    },
    async go(p: PoseId) {
      await Promise.race([ctx.rig.go(p), wait(2.2)]);
    },
    /** Переход в другую комнату: через затемнение, если далеко. */
    async room(p: PoseId, before?: () => void | Promise<unknown>) {
      ui.panel(null);
      ui.hint(null);
      await ui.fade(true, 320);
      await before?.();
      await ctx.rig.go(p, { instant: true });
      await wait(0.12);
      await ui.fade(false, 420);
    },
    loops(a: 'studio' | 'lab' | 'balcony' | null) {
      for (const l of ['studio', 'lab', 'balcony'] as const) ctx.audio.loop(l, l === a ? 1 : 0);
      ctx.audio.loop('stove', a === 'studio' ? 0.5 : 0);
    },
    /** Переложить предмет в слот: дугой, или сразу. */
    async put(what: 'plate' | 'sheet' | 'mount', to: SlotId, o: { instant?: boolean; sec?: number; up?: number; high?: number } = {}) {
      const obj = thing[what],
        slot = dev.slot(to),
        // на мольберте и под прессом лежачий снимок поворачивается как надо
        turn = to === 'easel' && photo.turned ? Math.PI / 2 : 0,
        y = (o.high ?? 0) + lift[what];
      const land = () => {
        slot.add(obj);
        obj.position.set(0, y, 0);
        obj.rotation.set(0, turn, 0);
        obj.visible = true;
        ctx.shadowsDirty();
      };
      if (o.instant || !obj.parent || !obj.visible) return land();
      const a = new THREE.Vector3(),
        qa = new THREE.Quaternion();
      world(obj, a, qa);
      ctx.live.add(obj);
      const spin = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn);
      await tween(
        o.sec ?? 0.9,
        t => {
          world(slot, p1, q1);
          q1.multiply(spin);
          p0.lerpVectors(a, p1, t);
          p0.y += Math.sin(t * Math.PI) * (o.up ?? 0.09);
          obj.position.copy(p0);
          obj.quaternion.copy(q0.slerpQuaternions(qa, q1, t));
          ctx.shadowsDirty();
        },
        ease.io,
      );
      land();
    },
    hide(...w: ('plate' | 'sheet' | 'mount')[]) {
      for (const n of w) {
        thing[n].visible = false;
        ctx.live.add(thing[n]);
      }
    },
    say(l: Line | string, sec?: number) {
      const line = typeof l === 'string' ? { who: 'perrin' as PersonId, text: l } : l;
      ui.say(line.text, sec, line.who);
      ctx.audio.voice(line.who, line.text, line.mood);
      if (line.mood) people.mood(line.who, line.mood);
      people.act(line.who, 'talk', Math.min(4, 1 + line.text.length * 0.04));
    },
    /** Реплика «зачем это»: один раз за игру на шаг. */
    why(s: StepId) {
      if (store.learned().has(s)) return false;
      k.say(content.STEP[s].why);
      return true;
    },
    /** Точка предмета в мире: для подсказок. */
    at(o: THREE.Object3D, dx = 0, dy = 0, dz = 0) {
      const v = new THREE.Vector3();
      return () => o.getWorldPosition(v).add(p1.set(dx, dy, dz));
    },
    card(id: string) {
      const c = content.CARDS.find(q => q.id === id);
      if (!c) return;
      const seen = new Set(ctx.save.get<string[]>('game-cards', []));
      ctx.save.set('game-cards', [...seen.add(id)]);
      ui.openModal({
        title: c.title,
        body: [
          el('p', 'big', c.phrase),
          el('p', '', c.text),
          ...(c.formula ? [el('p', 'formula', c.formula)] : []),
          ...(c.real ? [el('p', '', el('b', '', 'На самом деле. '), c.real)] : []),
          ...(c.game ? [el('p', 'dim', el('b', '', 'В игре. '), c.game)] : []),
        ],
      });
    },
    panel(step: StepId, o: Partial<PanelSpec> = {}, job?: Job) {
      const s = content.STEP[step],
        list = job && typeof job.who === 'string' ? STEPS.slice(STEPS.indexOf('print')) : STEPS;
      ui.trail(list.indexOf(step as never), list.length, `Шаг ${list.indexOf(step as never) + 1} из ${list.length}`);
      ui.panel({ title: s.title, line: s.line, card: () => k.card(s.card), ...o });
    },
  };
  return k;
}
export type Kit = ReturnType<typeof createKit>;
/** Качание ванночки: пальцем влево и вправо или пробелом. Даёт ровность 0..1 и наклон. */
export function rocking(k: Kit, tray: 'dev' | 'water' | 'fix' | 'gold') {
  let tilt = 0,
    goal = 0,
    speed = 0,
    even = 0,
    held = false,
    space = false,
    phase = 0,
    started = false,
    paused = false;
  const gesture: Gesture = {
    grab: () => true,
    down: () => {
      held = true;
      started = true;
      paused = false;
    },
    move: p => {
      goal = Math.max(-1, Math.min(1, goal + p.dx / Math.min(170, innerWidth * 0.3)));
    },
    up: (_p, cancel) => {
      held = false;
      goal = 0;
      if (cancel) paused = true;
    },
  };
  return {
    gesture,
    get even() {
      return even;
    },
    get started() {
      return started;
    },
    get paused() {
      return paused;
    },
    get phase() {
      return phase;
    },
    key(code: string, down: boolean) {
      if (code !== 'Space') return;
      space = down;
      if (down) {
        started = true;
        paused = false;
      } else goal = 0;
    },
    update(dt: number) {
      phase += dt * 3.1;
      if (space) goal = Math.sin(phase);
      const was = tilt;
      tilt += (goal - tilt) * (1 - Math.exp(-dt * 11));
      speed += (Math.abs(tilt - was) / Math.max(dt, 1e-3) - speed) * Math.min(1, dt * 4);
      // хорошо всё от плавного до бодрого: наказываются только покой и тряска
      const k0 = Math.min(1, speed / 0.55) * (speed > 7 ? 0.5 : 1);
      even += (k0 - even) * Math.min(1, dt * (k0 > even ? 1.6 : 0.55));
      k.dev.tray(tray).rock(tilt);
      k.ctx.audio.loop('liquid', Math.min(1, speed / 2.5));
    },
    stop() {
      k.dev.tray(tray).rock(0);
      k.ctx.audio.loop('liquid', 0);
    },
    get held() {
      return held || space;
    },
  };
}

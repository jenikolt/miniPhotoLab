import * as THREE from 'three';
import type { Ctx, UI } from '../core/types';
import type { Stage } from '../core/stage';
import type { Rig } from '../core/rig';
import { $, el, html } from './dom';
import { ICON } from './icons';
export interface PanelSpec {
  title: string;
  /** Одна короткая строка: что сделать. */
  line?: string;
  body?: (Node | null | false | undefined)[];
  foot?: (HTMLElement | null | false | undefined)[];
  /** Карточка-справка к этому шагу: значок колбы. */
  card?: () => void;
}
export interface ModalSpec {
  title: string;
  body: Node[];
  cls?: string;
  /** Нельзя закрыть мимо: только своей кнопкой. */
  firm?: boolean;
  onClose?(): void;
}
/** Рука-подсказка в сцене: tap — коснуться, swing — водить влево и вправо, pull — вести вверх, down — вниз. */
/** Рука держится выше пальца, чтобы палец не закрывал лист. */
const LIFT = 74;
export interface Hint { at: THREE.Vector3 | (() => THREE.Vector3); kind: 'tap' | 'swing' | 'pull' | 'down'; /** Предмет держится выше пальца: кольцо на месте, рука ниже. */ lift?: boolean }
export interface UIRoot extends UI {
  started: boolean;
  /** Что умеет игра: заполняет src/game. */
  hooks: { back(): void; key(code: string, down: boolean): void; home(): void; mute(): void; menu(): void; book(): void };
  loading(k: number): void;
  ready(): void;
  start(): void;
  title(starts: HTMLElement[], lead: string): void;
  tip(text: string | null, x?: number, y?: number): void;
  update(dt: number): void;
  panel(p: PanelSpec | null): void;
  /** Сменить строку, не пересобирая панель. */
  line(text: string): void;
  trail(n: number, of: number, name?: string): void;
  busy(on: boolean): void;
  hint(h: Hint | null): void;
  /** На сколько точек предмет выше пальца, стоящего на высоте y. У нижнего края меньше, чтобы доставать до низа листа. */
  lift(y: number): number;
  hush(): void;
  openModal(m: ModalSpec): HTMLElement;
  closeModal(): void;
  muted(on: boolean): void;
  /** Кнопки под левую руку. */
  lefty(on: boolean): void;
  layout(): void;
}
export function createUI(ctx: Ctx, stage: Stage, words: { home: string }): UIRoot {
  const nop = () => {},
    panel = $('panel'),
    body = $('body'),
    foot = $('foot'),
    trail = $('trail'),
    bubble = $('bubble'),
    hintEl = $('hint'),
    tipEl = $('tip'),
    toast = $('toast');
  const hooks: UIRoot['hooks'] = { back: nop, key: nop, home: nop, mute: nop, menu: nop, book: nop };
  const nav = $('nav'),
    navBtn: Record<string, HTMLButtonElement> = {};
  for (const [id, label, key] of [
    ['home', words.home, 'H'],
    ['book', 'Записная книжка', 'N'],
    ['mute', 'Звук', 'M'],
    ['menu', 'Меню', ''],
  ] as const) {
    const b = html('button', '', ICON[id]) as HTMLButtonElement;
    b.type = 'button';
    b.setAttribute('aria-label', label);
    b.title = label + (key ? ` (${key})` : '');
    b.onclick = () => {
      ctx.audio.unlock();
      hooks[id]();
    };
    navBtn[id] = b;
    nav.append(b);
  }
  hintEl.innerHTML = '<i></i>' + ICON.hand;
  let bubT = 0,
    bubWho = '',
    toastT = 0,
    hint: Hint | null = null,
    lineEl: HTMLElement | null = null,
    modal: { root: HTMLDialogElement; onClose?(): void } | null = null;
  const v = new THREE.Vector3();
  const ui: UIRoot = {
    started: false,
    hooks,
    get modal() {
      return !!modal;
    },
    loading(k) {
      ($('loadbar').firstElementChild as HTMLElement).style.transform = `scaleX(${k})`;
    },
    ready() {
      $('start').classList.add('gone');
      $('starts').hidden = false;
      document.body.classList.add('ready');
      ui.layout();
    },
    start() {
      this.started = true;
      document.body.classList.add('started');
      ui.layout();
    },
    title(starts, lead) {
      this.started = false;
      document.body.classList.remove('started');
      $('lead').textContent = lead;
      $('starts').replaceChildren(...starts);
      panel.hidden = true;
      hint = null;
      ui.layout();
    },
    tip(text, x = 0, y = 0) {
      tipEl.classList.toggle('show', !!text);
      if (!text) return;
      tipEl.textContent = text;
      tipEl.style.transform = `translate(${Math.min(x + 14, innerWidth - tipEl.offsetWidth - 8)}px,${y + 16}px)`;
    },
    toast(text, ms = Math.max(3200, text.length * 70)) {
      toast.textContent = text;
      toast.classList.add('show');
      toastT = ms / 1000;
    },
    say(text, sec = Math.max(3.2, text.length * 0.07), who = '') {
      bubble.textContent = text;
      bubble.classList.add('show');
      bubT = sec;
      bubWho = who;
    },
    hush() {
      bubT = Math.min(bubT, 0.25);
    },
    fade(on, ms = 400) {
      const f = $('fade');
      f.style.transitionDuration = ctx.qa ? '0s' : ms + 'ms';
      f.classList.toggle('on', on);
      return new Promise(ok => (ctx.qa ? ok() : setTimeout(ok, ms)));
    },
    update(dt) {
      if (toastT > 0 && (toastT -= dt) <= 0) toast.classList.remove('show');
      const f = stage.free;
      const show = !!hint && !modal && !document.body.classList.contains('busy');
      if (hintEl.hidden === show) hintEl.hidden = !show;
      if (show) {
        v.copy(typeof hint!.at === 'function' ? hint!.at() : hint!.at).project(ctx.camera);
        const x = Math.max(f.x + 24, Math.min(f.x + f.w - 40, (v.x * 0.5 + 0.5) * innerWidth)),
          at = (0.5 - v.y * 0.5) * innerHeight,
          end = f.y + f.h,
          // обратный ход к lift(): куда поставить палец, чтобы предмет встал на место
          y = hint!.lift ? Math.min(end - 12, at < end - 127 ? at + LIFT : (at + 10 + 1.2 * end) / 2.2) : Math.max(f.y + 24, Math.min(end - 60, at));
        hintEl.classList.toggle('ring', !!hint!.lift);
        hintEl.style.setProperty('--ring', `${(at - y).toFixed(1)}px`);
        hintEl.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
      }
      if (bubT <= 0) return;
      if ((bubT -= dt) <= 0) return bubble.classList.remove('show');
      v.copy(ctx.entities.people.head(bubWho || ctx.host)).project(ctx.camera);
      const w = bubble.offsetWidth / 2 + 8,
        h = bubble.offsetHeight,
        sx = (v.x * 0.5 + 0.5) * innerWidth,
        sy = (0.5 - v.y * 0.5) * innerHeight,
        // говорящий за кадром: реплика вверху посередине, чтобы не закрывать дело
        out = v.z > 1 || sx < f.x - 20 || sx > f.x + f.w + 20 || sy < f.y - 40 || sy > f.y + f.h + 40,
        x = out ? f.x + f.w / 2 : sx,
        y = out ? f.y + h + 10 : sy;
      bubble.classList.toggle('off', out);
      bubble.style.transform = `translate(${Math.min(f.x + f.w - w, Math.max(f.x + w, x)).toFixed(1)}px,${Math.min(f.y + f.h - 8, Math.max(f.y + h + 10, y)).toFixed(1)}px) translate(-50%,-100%)`;
    },
    panel(p) {
      panel.hidden = !p;
      if (p) {
        lineEl = el('p', 'line', p.line ?? '');
        lineEl.hidden = !p.line;
        const head = el('div', 'head', el('h2', '', p.title));
        if (p.card) {
          const b = html('button', 'flask', ICON.flask) as HTMLButtonElement;
          b.type = 'button';
          b.setAttribute('aria-label', 'Что здесь происходит: справка');
          b.onclick = p.card;
          head.append(b);
        }
        body.replaceChildren(head, lineEl, ...((p.body ?? []).filter(Boolean) as Node[]));
        foot.replaceChildren(...(p.foot ?? []).filter((q): q is HTMLElement => !!q));
        body.scrollTop = 0;
      }
      ui.layout();
    },
    line(text) {
      if (!lineEl || lineEl.textContent === text) return;
      lineEl.textContent = text;
      lineEl.hidden = !text;
    },
    trail(n, of, name) {
      trail.replaceChildren(...(of ? [...Array.from({ length: of }, (_, i) => el('i', i < n ? 'done' : i === n ? 'now' : '')), el('span', '', name ?? '')] : []));
    },
    busy(on) {
      document.body.classList.toggle('busy', on);
      panel.toggleAttribute('inert', on);
    },
    lift: y => Math.max(0, Math.min(LIFT, (stage.free.y + stage.free.h - y) * 1.2 + 10)),
    hint(h) {
      hint = h;
      if (h) hintEl.dataset.kind = h.kind;
    },
    openModal(m) {
      ui.closeModal();
      const root = document.createElement('dialog'),
        inner = el('div', 'inner', el('h2', '', m.title), ...m.body);
      root.className = m.cls ?? '';
      root.setAttribute('aria-label', m.title);
      root.append(inner);
      if (!m.firm) {
        const x = html('button', 'x', ICON.close) as HTMLButtonElement;
        x.type = 'button';
        x.setAttribute('aria-label', 'Закрыть');
        x.onclick = () => ui.closeModal();
        root.prepend(x);
      }
      root.addEventListener('cancel', e => {
        e.preventDefault();
        if (!m.firm) ui.closeModal();
      });
      root.addEventListener('pointerdown', e => {
        if (e.target === root && !m.firm) ui.closeModal();
      });
      $('modals').append(root);
      modal = { root, onClose: m.onClose };
      root.tabIndex = -1;
      root.showModal();
      root.focus();
      root.scrollTop = 0;
      ctx.audio.play('page');
      ctx.events.emit('ui', { kind: 'open' });
      return inner;
    },
    closeModal() {
      if (!modal) return;
      const m = modal;
      modal = null;
      m.root.close();
      m.root.remove();
      ctx.audio.play('back');
      ctx.events.emit('ui', { kind: 'close' });
      m.onClose?.();
    },
    muted(on) {
      navBtn.mute.classList.toggle('offed', on);
      navBtn.mute.setAttribute('aria-pressed', String(on));
    },
    lefty(on) {
      document.body.classList.toggle('lefty', on);
      ui.layout();
    },
    layout() {
      if (document.body.classList.contains('bare')) return;
      const w = innerWidth,
        h = innerHeight,
        r = panel.getBoundingClientRect(),
        top = Math.round($('top').getBoundingClientRect().bottom) + 4,
        side = r.height > h * 0.62 || r.width < w * 0.45;
      let f = { x: 0, y: top, w, h: h - top - 8 };
      if (!ui.started) {
        const c = $('card').getBoundingClientRect();
        f = c.width < w * 0.6 ? { x: c.right * 0.9, y: 0, w: w - c.right * 0.9, h } : { x: 0, y: 0, w, h: Math.max(160, c.top) };
      } else if (!panel.hidden)
        f = side && w > h
          ? r.left > w - r.right
            ? { x: 0, y: 8, w: r.left, h: h - 16 }
            : { x: r.right, y: 8, w: w - r.right, h: h - 16 }
          : { x: 0, y: top, w, h: Math.max(140, r.top - top - 6) };
      Object.assign(stage.free, f);
      (ctx.rig as Rig | undefined)?.reframe();
    },
  };
  document.addEventListener('click', e => {
    if ((e.target as HTMLElement).closest?.('button')) ctx.audio.play('click', { gain: 0.5 });
  });
  addEventListener('resize', () => ui.layout());
  new ResizeObserver(() => ui.layout()).observe(panel);
  requestAnimationFrame(() => ui.layout());
  return ui;
}

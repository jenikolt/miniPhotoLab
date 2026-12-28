import type { PanelSpec, UIRoot } from '../../ui';
import { wait } from '../../core/anim';
import { cardRows } from '../../game/cards';
import { applySettings, menu } from '../../game/menu';
import { btn, nextBtn } from '../../ui/dom';
import type { Ctx, Part, PersonId } from '../types';
import { book, desk, show } from './desk';
import { createKit, spots, type Live } from './kit';
import { light } from './steps/frame';
import { ROLLS } from '../photo';
import { run } from './run';
import { createStore, newJob, type Job } from './store';
const NAMES: Record<PersonId, string> = { mae: 'Мэй, дежурная', sol: 'Сол, печатник', nell: 'Нелл, ученица', guest: 'Гость с пластиной' };
export function createGame(ctx: Ctx): Part {
  const ui = ctx.ui as UIRoot,
    store = createStore(ctx);
  // последняя панель запоминается: осмотр её прячет, а потом возвращает
  let last: PanelSpec | null = null;
  const put = ui.panel;
  ui.panel = p => put((last = p));
  const k = createKit(ctx, ui, store);
  let away: { beam: number; live: Live; pose: typeof ctx.rig.pose; panel: PanelSpec } | null = null,
    busy = false,
    job: Job | null = null,
    round = 0;
  async function loop(resume: Job | null) {
    const me = ++round;
    away = null;
    let from = resume;
    while (me === round) {
      const again = !!from;
      if (!from) {
        const c = await desk(k);
        if (me !== round || !c) return;
        if ('show' in c) {
          await show(k);
          continue;
        }
        from = newJob(c.order, c.order === 'plate96' ? 'heir' : null);
      }
      job = from;
      await run(k, from, again);
      if (me !== round) return;
      job = null;
      from = null;
    }
  }
  function halt() {
    k.begin();
    round++;
    away = null;
    k.use({});
    k.beam(false);
    ui.hush();
    ctx.audio.loop('liquid', 0);
  }
  async function look() {
    if (!ui.started || ui.modal || busy) return;
    busy = true;
    if (away) {
      const a = away;
      away = null;
      ctx.env.beamTo = a.beam;
      await Promise.race([ctx.rig.go(a.pose), wait(2.2)]);
      ui.panel(a.panel);
      k.use(a.live);
    } else if (last && !(k.live.holdsCamera?.() ?? false)) {
      away = { beam: ctx.env.beamTo, live: k.live, pose: ctx.rig.pose, panel: last };
      k.use({});
      ctx.audio.loop('liquid', 0);
      ui.panel({ title: 'Лаборатория', line: 'Осмотритесь. Предметов можно касаться.', foot: [nextBtn('Вернуться к делу', () => void look())] });
      ctx.env.beamTo = 1;
      void ctx.rig.go('home');
    }
    busy = false;
  }
  Object.assign(ui.hooks, {
    home: () => void look(),
    back: () => void (away && look()),
    key: (code: string, down: boolean) => {
      if (down && code === 'KeyH') ui.hooks.home();
      else if (down && code === 'KeyM') ui.hooks.mute();
      else if (down && code === 'KeyN') ui.hooks.book();
      else if (!away) k.live.key?.(code, down);
    },
    mute() {
      ctx.save.set('muted', !ctx.save.get('muted', false));
      applySettings(k);
    },
    book: () => book(k, cardRows(ctx, ui, k.content.CARDS)),
    menu: () =>
      menu(k, {
        inOrder: !!job,
        hands: 'Один палец поворачивает камеру или делает дело: водит лупу, двигает кадр, держит руку в луче, качает ванночку. Свет увеличителя горит, пока палец прижат. Два пальца или колесо приближают. На клавиатуре дело делает пробел, стрелки двигают руку.',
        leave() {
          halt();
          const kept = store.job();
          job = null;
          title(kept);
        },
        wipe() {
          halt();
          void store.wipe().then(() => location.reload());
        },
      }),
  });
  const said: Partial<Record<PersonId, number>> = {};
  for (const id of ['mae', 'sol', 'nell', 'guest'] as const)
    ctx.taps.add({
      id,
      obj: k.people.body(id),
      label: NAMES[id],
      enabled: () => k.people.here(id),
      onTap() {
        const c = k.content.CHATTER[id];
        said[id] = (said[id] ?? -1) + 1;
        if (c.length) k.say({ who: id, text: c[said[id]! % c.length] });
      },
    });
  function title(kept: Job | null) {
    const go = (j: Job | null) => {
      ctx.audio.unlock();
      ui.start();
      void loop(j);
    };
    k.hide('sheet', 'strip', 'contact');
    k.place('loft');
    // луч увеличителя виден и на общем виде: это подпись игры
    ctx.env.beam = ctx.env.beamTo = 1;
    void ui.fade(false, 0);
    void ctx.rig.go('title', { instant: true });
    ctx.audio.music('title');
    ui.title(
      kept
        ? [nextBtn('Продолжить работу', () => go(kept)), btn('К доске заказов', () => (store.setJob(null), go(null)), 'ghost')]
        : [nextBtn(store.works().length ? 'К доске заказов' : 'Войти в лабораторию', () => go(null))],
      k.content.UI.lead,
    );
  }
  applySettings(k);
  title(store.job());
  void k.wall.load();
  (window as unknown as { __game: unknown }).__game = {
    k, store, newJob, light, spots,
    photos: async () => ({ frames: ROLLS }),
    get job() {
      return job;
    },
    start(j: Job, resumed = false) {
      halt();
      ui.start();
      const me = round;
      job = j;
      void run(k, j, resumed).then(() => me === round && void loop(null));
    },
    desk: () => (halt(), ui.start(), void loop(null)),
    show: () => (halt(), ui.start(), void show(k).then(() => loop(null))),
  };
  return {
    update(dt) {
      if (!away && !ui.modal) k.live.update?.(dt);
    },
  };
}

// Шаг 5: руки в луче. Свет горит, только пока держат палец; тень ложится туда, где рука.
import { clamp } from '../../../core/anim';
import { MAP, FILTER_TIME, sheetRatio, toSheet } from '../../../photo/paper';
import type { Shadow } from '../../../photo/enlarger';
import { btn, el, fmt, nextBtn } from '../../../ui/dom';
import { scale } from '../../../ui/widgets';
import { spots, TINT, type Kit, type Result } from '../kit';
import type { Stroke, ToolId } from '../schema';
import type { Job } from '../store';
import { READY } from '../rules/coach';
/** Маленькая схема листа: синее — придержано, рыжее — добавлено. */
function lightmap() {
  const c = document.createElement('canvas'),
    g = c.getContext('2d')!;
  c.width = MAP.w;
  c.height = MAP.h;
  const d = g.createImageData(MAP.w, MAP.h);
  return Object.assign(c, {
    draw(s: ArrayLike<number>, sec: number, turned: boolean) {
      c.style.aspectRatio = turned ? '4/5' : '5/4';
      for (let i = 0; i < s.length; i++) {
        // пока света не было, придерживать нечего
        const k = sec < 0.05 ? 0 : Math.log2(Math.max(0.05, s[i] / sec)),
          a = clamp(-k, 0, 1.6) / 1.6,
          b = clamp(k, 0, 2) / 2,
          o = i * 4;
        d.data[o] = 214 - a * 170 + b * 20;
        d.data[o + 1] = 208 - a * 110 - b * 110;
        d.data[o + 2] = 196 + a * 10 - b * 160;
        d.data[o + 3] = 255;
      }
      g.putImageData(d, 0, 0);
    },
  });
}
export async function hand(k: Kit, job: Job): Promise<Result> {
  const t = k.token,
    { audio } = k.ctx,
    { photo, dev } = k,
    f = k.frame(job),
    at = spots(f),
    acts = k.content.STEP.hand.act,
    mult = FILTER_TIME[job.filter];
  const setup = async () => {
    k.place('lab');
    k.hide('contact', 'strip');
    await k.load(job);
    photo.fresh();
    photo.wet.sheet = 0;
    photo.set({ filter: job.filter });
    await k.put('sheet', 'easel', { instant: true });
  };
  await k.room('easel', setup);
  if (!k.alive(t)) return 'left';
  void dev.enlarger.filter(job.filter);
  photo.glow(0, TINT[job.filter].beam);
  let phase: 'base' | 'burn' = 'base',
    left = job.sec,
    kind: ToolId | null = null,
    lit = false,

    size = 0.13,
    u = 0.5,
    v = 0.5,
    now = photo.stats(at)!,
    slow = 0,
    any = false,
    enough = false,
    bare: HTMLElement | null = null,
    wide: HTMLElement | null = null,
    go: HTMLButtonElement | null = null,
    /** Палец или мышь: у пальца предмет выше и метка с кольцом. */
    finger = matchMedia('(pointer: coarse)').matches,
    tick = 0,
    stroke: Stroke | null = null;
  const strokes: Stroke[] = [],
    map = lightmap(),
    count = el('b'),
    note = el('span', '', ''),
    ratio = () => sheetRatio(photo.crop);
  const shade = (): Shadow | null => (kind && kind !== 'strip' ? { kind, u, v, size } : null);
  /** Доля основной выдержки в точке листа. */
  const shareAt = (a: number, b: number) => (a < 0 || b < 0 || a >= 1 || b >= 1 ? 1 : photo.seconds[Math.floor(b * MAP.h) * MAP.w + Math.floor(a * MAP.w)] / job.sec);
  /** То же в месте кадра. */
  const share = (m?: { x: number; y: number }) => {
    if (!m) return 1;
    const [a, b] = toSheet(photo.crop, photo.ratio, m.x, m.y);
    return shareAt(a, b);
  };
  /** Поставить тень над местом кадра, чуть в стороне: довести её должна рука игрока. */
  const over = (m?: { x: number; y: number }) => {
    if (!m) return;
    const [a, b] = toSheet(photo.crop, photo.ratio, m.x, m.y);
    u = clamp(a + 0.05, 0.1, 0.9);
    v = clamp(b + 0.06, 0.1, 0.9);
  };
  /** Куда вести предмет. Свет идёт выше картона, поэтому его край ставят под светлое место. */
  const target = () => {
    const m = phase === 'burn' ? at.burn[0] : at.dodge[0];
    if (!m) return null;
    const low = phase === 'burn' && kind === 'edge' ? f.burn[0][3] : 0,
      [a, b] = toSheet(photo.crop, photo.ratio, m.x, m.y + low);
    return [clamp(a, 0.05, 0.95), clamp(b, 0.05, 0.95)] as const;
  };
  const added = () => Math.max(0, share(at.burn[0]) - 1);
  /** Размер нужен только круглым предметам. */
  const sized = () => {
    if (!wide) return;
    wide.hidden = !kind || kind === 'edge';
  };
  const aim = () => {
    photo.hold(shade());
    dev.tool(kind, u, v, size);
  };
  const paint = () => {
    map.draw(photo.seconds, phase === 'base' ? job.sec - left : job.sec, photo.crop.turned);
    count.textContent = phase === 'base' ? `${fmt(Math.ceil(left * mult * 10) / 10, 1)} с` : `+${fmt(strokes.filter(s => s.kind === 'burn').reduce((a, s) => a + s.sec, 0) * mult, 1)} с`;
    note.textContent = phase === 'base' ? 'осталось света' : 'добавлено света';
  };
  const lamp = (on: boolean) => {
    if (on === lit) return;
    // после основной выдержки без картона светить нельзя: потемнеет весь лист
    if (on && ((phase === 'base' && left <= 0) || (phase === 'burn' && !kind))) return;
    lit = on;
    k.beam(on);
    photo.glow(on ? 1 : 0);
    if (on && kind) stroke = { kind: phase === 'base' ? 'dodge' : 'burn', tool: kind, u: 0, v: 0, size, sec: 0 };
    else if (!on && stroke) {
      if (stroke.sec > 0.15) strokes.push({ ...stroke, u: stroke.u / stroke.sec, v: stroke.v / stroke.sec });
      stroke = null;
      now = photo.stats(at)!;
      paint();
    }
  };
  const r = await new Promise<Result>(ok => {
    const names = k.content.TOOLS;
    const build = () => {
      const list: (ToolId | null)[] = phase === 'base' ? [null, 'wand', 'hand'] : ['hole', 'edge'];
      const row = el('div', 'tools', ...list.map(id => {
        const b = btn(id ? names[id].name : 'Без рук', () => {
          kind = id;
          aim();
          sized();
          [...row.children].forEach(c => c.classList.toggle('on', c === b));
          audio.play('card');
          if (id) k.ui.line(names[id].hint);
          slow = -1.6;
        }, 'ghost');
        b.classList.toggle('on', id === kind);
        if (id) b.dataset.tool = id;
        else bare = b;
        return b;
      }));
      if (phase === 'burn') row.style.gridTemplateColumns = '1fr 1fr';
      wide = scale({ label: phase === 'burn' ? 'Размер дырки' : 'Размер тени', ends: ['меньше', 'больше'], value: (size - 0.05) / 0.25, on: n => ((size = 0.05 + n * 0.25), aim()) });
      const again = btn('Новый лист', () => ok('hand'), 'ghost'),
        same = job.map && phase === 'base' && left === job.sec ? btn('Как в прошлый раз', () => {
          photo.import(job.map!);
          strokes.push(...job.strokes);
          left = 0;
          burn();
        }, 'ghost') : null,
        next = phase === 'burn' ? nextBtn(acts[1], () => ok('next')) : null;
      go = next;
      sized();
      k.panel('hand', { title: phase === 'base' ? k.content.STEP.hand.title : acts[0], body: [row, el('div', 'lightmap', map, el('div', '', count, note)), wide], foot: [same ?? again, next] }, job);
      paint();
    };
    const burn = () => {
      lamp(false);
      phase = 'burn';
      // небо во всю ширину дыркой не закрыть: сразу край картона
      bare = null;
      enough = false;
      kind = f.burn[0]?.[2] > 0.35 && f.burn[0][1] < 0.35 ? 'edge' : 'hole';
      // картон ложится дыркой туда, где не хватает света
      over(at.burn[0]);
      if (kind === 'edge') v = clamp(target()![1], 0.1, 0.9);
      audio.play('timerBell');
      now = photo.stats(at)!;
      aim();
      build();
      slow = 0;
    };
    const move = (p: { x: number; y: number; touch: boolean }) => {
      const q = k.touch('sheet', p.x, p.y, (finger = p.touch) ? k.ui.lift(p.y) : 0);
      u = clamp(q[0], -0.2, 1.2);
      v = clamp(q[1], -0.2, 1.2);
      aim();
    };
    k.use({
      gesture: {
        grab: () => true,
        down(p) {
          any = true;
          k.ui.hush();
          move(p);
          lamp(true);
        },
        move,
        up: () => lamp(false),
        arrows: (x, y, dt) => {
          u = clamp(u + (x * dt * 0.45) / ratio(), 0, 1);
          v = clamp(v + y * dt * 0.45, 0, 1);
          aim();
        },
      },
      key(c, down) {
        if (c === 'Space') {
          any ||= down;
          lamp(down);
        }
      },
      holdsCamera: () => lit,
      update(dt) {
        if (lit) {
          // свет считается по часам, а не по яркости лампы: игрок видит честные секунды
          const d = phase === 'base' ? Math.min(dt, left) : dt;
          photo.expose(d);
          if (stroke) {
            stroke.sec += d;
            stroke.u += u * d;
            stroke.v += v * d;
          }
          if (phase === 'base') left -= d;
          if ((tick += d) >= 1) {
            tick -= 1;
            audio.play('timerTick', { gain: 0.6 });
          }
          dev.timer(Math.max(0, left) * mult);
        }
        if ((slow += dt) > 0.12) {
          slow = 0;
          if (lit) {
            now = photo.stats(at)!;
            paint();
          }
          const say = k.rules.coach({ step: 'hand', phase, tool: kind, left, lit, now, strokes: strokes.length, held: Math.max(0, 1 - left / job.sec - share(at.dodge[0])), added: added(), under: phase === 'base' && kind ? Math.max(0, 1 - left / job.sec - shareAt(u, v)) : 0 });
          k.ui.line(say);
          // места хватило: метка больше не зовёт туда, зовёт кнопка
          enough = /«Без рук»/.test(say);
          bare?.classList.toggle('call', enough);
          // пока света мало, главная кнопка не торопит
          if (go) go.className = at.burn.length && added() < READY.added ? 'ghost' : 'main';
        }
        const goal = target(),
          done = phase === 'burn' && (!goal || added() >= READY.added);
        // пока света нет, рука показывает нужное место; за краем листа показывать нечего
        k.ui.hint(lit || enough || done ? null : { at: goal && kind ? k.onSheet('sheet', goal[0], goal[1]) : k.onSheet('sheet', 0.5, 0.55), kind: 'tap', lift: finger && !!goal && !!kind });
        if (phase === 'base' && left <= 0) burn();
      },
    });
    // первый раз рука уже держит кружок: шаг сразу про главное
    if (at.dodge.length) {
      kind = 'wand';
      over(at.dodge[0]);
    }
    aim();
    build();
    dev.timer(job.sec * mult);
    k.why('hand');
  });
  lamp(false);
  k.beam(false);
  dev.tool(null);
  photo.hold(null);
  if (!k.alive(t) || r === 'left') return 'left';
  if (r === 'next') {
    job.map = photo.export();
    job.strokes = strokes;
  }
  return r;
}

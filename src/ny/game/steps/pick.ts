// Шаг 1: контактный лист, лупа и красный карандаш.
import { wait } from '../../../core/anim';
import { FILM, frameAt, frameBox } from '../../../photo/enlarger';
import { density, GRADE, MID, NEG, shine } from '../../../photo/paper';
import { btn, el, nextBtn } from '../../../ui/dom';
import { AT, SHEET } from '../../layout';
import { ROLLS } from '../../photo';
import type { Frame, Order } from '../schema';
import type { Kit, Result } from '../kit';
import type { Job } from '../store';
/** Негатив в серый позитив: как кадр выйдет без хитростей. */
const LUT = Array.from({ length: 256 }, (_, v) => Math.round(255 * Math.pow(Math.min(1, shine(density(MID - (v / 255) * NEG, GRADE[5], 1)) * 1.08), 1 / 2.2)));
const FIRST: Record<string, string> = { club: 'club-08', street: 'street-05', city: 'city-03' };
/** Красный карандаш: обвести кадр от руки. */
export function circle(k: Kit, i: number, part = 1) {
  k.photo.mark((g, w, h) => {
    const b = frameBox(i),
      x = b.x * w,
      y = b.y * h,
      rx = (b.w * w) / 2 + 9,
      ry = (b.h * h) / 2 + 9;
    g.strokeStyle = 'rgba(196,34,24,.92)';
    g.lineWidth = 7;
    g.lineCap = 'round';
    g.beginPath();
    for (let j = 0; j <= 60 * part; j++) {
      const a = -2.2 + (j / 60) * 6.7,
        // прямоугольник со скруглёнными углами, проведённый живой рукой
        c = Math.cos(a),
        s = Math.sin(a),
        n = 1 / Math.pow(Math.abs(c) ** 5 + Math.abs(s) ** 5, 0.2),
        wob = 1 + 0.02 * Math.sin(a * 3 + i) + 0.02 * (j / 60);
      g[j ? 'lineTo' : 'moveTo'](x + c * n * rx * wob, y + s * n * ry * wob);
    }
    g.stroke();
  });
}
export async function pick(k: Kit, job: Job, o: Order): Promise<Result> {
  const t = k.token,
    { audio } = k.ctx,
    roll = o.roll!,
    frames = ROLLS[roll] ?? [],
    img = new Image();
  img.src = k.ctx.assets.url(`photos/ny/contact-${roll}.webp`);
  await img.decode().catch(() => {});
  await k.room('contact', () => {
    k.place('loft');
    k.photo.mark((g, w, h) => g.clearRect(0, 0, w, h));
    k.photo.roll(img);
    void k.put('contact', 'table', { instant: true });
  });
  if (!k.alive(t)) return 'left';
  const pic = document.createElement('canvas');
  pic.width = 576;
  pic.height = 384;
  pic.className = 'frame';
  const name = el('p', 'name'),
    cache = new Map<number, ImageData>(),
    g = pic.getContext('2d', { willReadFrequently: true })!;
  let over = -1,
    u = 0.5,
    v = 0.5;
  const find = (i: number) => frames.find(f => f.n === i + 1) ?? null;
  const look = (i: number) => {
    if (i === over || i < 0) return;
    over = i;
    let d = cache.get(i);
    if (!d) {
      const w = img.naturalWidth / FILM.cols,
        h = img.naturalHeight / FILM.rows;
      g.drawImage(img, (i % FILM.cols) * w, Math.floor(i / FILM.cols) * h, w, h, 0, 0, 576, 384);
      d = g.getImageData(0, 0, 576, 384);
      for (let j = 0; j < d.data.length; j += 4) d.data[j] = d.data[j + 1] = d.data[j + 2] = LUT[d.data[j]];
      cache.set(i, d);
    }
    g.putImageData(d, 0, 0);
    const f = find(i);
    name.textContent = f ? `Кадр ${f.n}. ${f.title}` : `Кадр ${i + 1}`;
    go.disabled = !f;
    audio.play('loupe', { gain: 0.4 });
    k.ui.line(k.rules.coach({ step: 'pick', over: f, marked: null }));
  };
  const move = (a: number, b: number) => {
    u = Math.min(0.98, Math.max(0.02, a));
    v = Math.min(0.98, Math.max(0.02, b));
    const x = AT.contact[0] + (u - 0.5) * SHEET.w,
      z = AT.contact[2] + (v - 0.5) * SHEET.h;
    k.dev.loupe({ x, z });
    k.photo.peer(u, v);
    k.photo.lens.position.set(x, AT.contact[1] + 0.0515, z);
    k.photo.lens.visible = true;
    look(frameAt(u, v));
  };
  const step = (d: number) => {
    const b = frameBox((Math.max(0, over) + d + 12) % 12);
    move(b.x, b.y);
  };
  const arrow = (sign: string, name: string, d: number) => {
    const b = btn(sign, () => step(d), 'ghost turn');
    b.setAttribute('aria-label', name);
    return b;
  };
  let resolve: (r: Result) => void;
  const go = nextBtn(k.content.STEP.pick.act[0], () => resolve('next'));
  go.disabled = true;
  const r = await new Promise<Result>(ok => {
    resolve = ok;
    let any = false;
    const at = (p: { x: number; y: number; touch: boolean }) => {
      any = true;
      move(...k.touch('contact', p.x, p.y, p.touch ? 46 : 0));
    };
    k.use({
      gesture: { grab: () => true, down: at, move: at, arrows: (x, y, dt) => ((any = true), move(u + x * dt * 0.5, v + y * dt * 0.6)) },
      key: (c, down) => void (down && c === 'Space' && !go.disabled && go.click()),
      update: () => k.ui.hint(any ? null : { at: k.onSheet('contact', 0.62, 0.45), kind: 'swing' }),
    });
    // лупа лежит на кадре, про который просили
    const start = frameBox(Math.max(0, (frames.find(f => f.id === (job.frame ?? FIRST[roll]))?.n ?? 1) - 1));
    k.panel('pick', { body: [pic, name], foot: [arrow('‹', 'Предыдущий кадр', -1), arrow('›', 'Следующий кадр', 1), go] }, job);
    move(start.x, start.y);
    k.why('pick');
  });
  const f = find(over);
  if (!k.alive(t) || !f) return 'left';
  k.use({});
  k.ui.panel(null);
  audio.play('crayon');
  const at = over;
  for (let i = 1; i <= 8; i++) {
    k.photo.mark((c, w, h) => c.clearRect(0, 0, w, h));
    circle(k, at, i / 8);
    await wait(0.07);
  }
  await wait(0.7);
  k.photo.lens.visible = false;
  k.dev.loupe(null);
  choose(job, f);
  return r;
}
/** Новый кадр: прежние решения к нему не относятся. */
export function choose(job: Job, f: Frame) {
  if (job.frame === f.id) return;
  Object.assign(job, { frame: f.id, crop: { x: 0.5, y: 0.5, zoom: 1, turned: f.h > f.w }, strokes: [], map: null, filter: 5, soft: 0 });
}

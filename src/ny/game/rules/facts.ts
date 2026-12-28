// Что игрок сделал с этим снимком: решения и изъяны по числам отпечатка. Границы проверены на настоящих кадрах, см. docs/GAME-NY.md.
import { sheetRatio, span, toSheet } from '../../../photo/paper';
import type { Flaw, Frame, OrderId, Stroke, Work } from '../schema';
/** Главное место на хорошем отпечатке, отражение. */
export const TONE = 0.34;
/** На сколько ступеней глаза светлее: tone .34 и .13 дают .54, tone .04 и .13 дают .10. Для тёмного лица и малая добавка заметна. */
export const lighter = (tone: number, step: number) => Math.pow(Math.pow(tone, 1 / 2.2) + step, 2.2);
/** Светлее этого место на листе уже голая бумага. */
export const BLANK = 0.84;
/** Решение, о котором можно спорить. Это не ошибки. */
export type Deed = 'lit' | 'opened' | 'left' | 'burned' | 'deep' | 'bright' | 'tight' | 'whole' | 'turned' | 'hard' | 'gentle' | 'bare';
export interface Facts {
  deeds: Deed[];
  flaws: Flaw[];
  /** Где на листе тёмное и светлое место: «слева», «наверху»… */
  dark: string;
  light: string;
  /** Главное место само просит придержать свет (лицо в клубе). */
  self: boolean;
  /** Лишнее пятно: рука работала не над тем местом. where — где на листе. */
  stray: { kind: 'light' | 'dark'; where: string } | null;
  /** Передержали рукой: пятно светлее или темнее соседей. */
  halo: 'light' | 'dark' | null;
  dodge: number;
  burn: number;
}
/** Число из строки. */
export const hash = (t: string) => [...t].reduce((h, c) => (Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0), 2166136261);
/** Середина a лежит внутри b. */
const inside = (a: readonly number[], b: readonly number[], k = 0.75) => Math.hypot((a[0] - b[0]) / b[2], (a[1] - b[1]) / b[3]) < k;
const place = (u: number, v: number) => (v < 0.32 ? 'наверху' : v > 0.72 ? 'внизу' : u < 0.38 ? 'слева' : u > 0.62 ? 'справа' : 'в середине');
function side(w: Work, f: Frame, p: readonly number[] | undefined) {
  if (!p) return 'там';
  return place(...toSheet(w.crop, f.w / f.h, p[0], p[1]));
}
/** Доли основной выдержки, с которых пятно заметно. */
export const STRAY = { dodge: 0.45, burn: 0.7 };
/** Мазок мимо нужных мест. От мазка известны середина пути и размер, поэтому считаем круг; соседние мазки складываются. */
function stray(w: Work, f: Frame): Facts['stray'] {
  const ratio = sheetRatio(w.crop),
    far = (a: { u: number; v: number }, b: { u: number; v: number }) => Math.hypot((a.u - b.u) * ratio, a.v - b.v),
    [sw, sh] = span(w.crop, f.w / f.h),
    /** Мазок относится к месту, если его середина внутри места с запасом на размер кружка. */
    meant = (q: Stroke, list: readonly (readonly number[])[]) =>
      list.some(p => {
        const [u, v] = toSheet(w.crop, f.w / f.h, p[0], p[1]);
        return Math.hypot((q.u - u) / (p[2] / sw + (q.size * 0.6) / ratio), (q.v - v) / (p[3] / sh + q.size * 0.6)) < 1;
      });
  let worst = 0,
    out: Facts['stray'] = null;
  for (const kind of ['dodge', 'burn'] as const) {
    // край картона закрывает пол-листа: пятна от него не бывает
    const all = w.strokes.filter(q => q.kind === kind && q.tool !== 'edge' && q.tool !== 'strip'),
      good = kind === 'dodge' ? [f.main, ...f.dodge] : f.burn;
    for (const q of all) {
      if (q.u < -0.02 || q.v < -0.02 || q.u > 1.02 || q.v > 1.02 || meant(q, good)) continue;
      const k = all.reduce((a, o) => a + (far(o, q) < o.size ? o.sec : 0), 0) / Math.max(0.1, w.sec) / STRAY[kind];
      if (k > 1 && k > worst) {
        worst = k;
        out = { kind: kind === 'dodge' ? 'light' : 'dark', where: place(q.u, q.v) };
      }
    }
  }
  return out;
}
const sum = (s: Stroke[], k: Stroke['kind']) => s.reduce((a, q) => a + (q.kind === k ? q.sec : 0), 0);
export function facts(w: Work, f: Frame, order: OrderId = w.order): Facts {
  const { stats: s, plain: p } = w,
    self = !!f.dodge[0] && inside(f.main, f.dodge[0]),
    odd = stray(w, f),
    // у каждого кадра своя правда: тёмное лицо должно остаться тёмным
    tone = f.tone ?? TONE,
    m = s.main.mean,
    d = s.dodge[0]?.on > 0.5 ? s.dodge[0] : undefined,
    b = s.burn[0]?.on > 0.35 ? s.burn[0] : undefined,
    d0 = p.dodge[0]?.mean ?? 0,
    b0 = p.burn[0]?.mean ?? 0,
    // тёмное место открыли рукой
    risen = !!d && d.mean > d0 * 1.18 && d.mean > d0 + 0.02,
    sunk = !!b && b.mean < b0 - 0.025,
    halo: Facts['halo'] = risen && ((self && m > lighter(tone, 0.19)) || (!self && d.mean > Math.max(0.5, m * 1.5))) ? 'light' : sunk && b.mean < Math.min(0.3, m * 0.85) ? 'dark' : null;
  const flaws: Flaw[] = [],
    add = (c: boolean, x: Flaw) => void (c && flaws.push(x)),
    weak = w.dev < 0.72,
    fog = w.flash > 0.05,
    on = s.main.on >= 0.6,
    tried = w.strokes.some(q => q.kind === 'burn'),
    // почти чёрный ночной лист: о жёлтом стекле по нему не судят
    night = s.mean < 0.17,
    dark = on && m < tone * 0.4,
    pale = on && !halo && !(self && risen) && m > lighter(tone, 0.2);
  // чёрный или пустой лист видно раньше любого пятна, пятно — раньше остального
  add(!!odd && s.mean < 0.07 && dark, 'dark');
  add(!!odd && s.mean > 0.8 && pale, 'pale');
  add(!!odd, 'halo');
  // то, что испортило весь лист
  add(!on, 'cropped');
  add(fog, 'fogged');
  add(weak, 'weak');
  add(w.uneven > 0.45, 'streaks');
  add(w.soft > 0.25, 'soft');
  add(dark && !fog && !flaws.includes('dark'), 'dark');
  add(pale && !weak && !flaws.includes('pale'), 'pale');
  add(!!halo && !odd, 'halo');
  if (!fog && !weak && !dark && !pale && on) {
    add(!!d && (self ? m < tone * 0.62 : order !== 'plate96' && !risen && d.mean < 0.05), 'hidden');
    // на уличной плёнке ради этого места и пришли; картон, от которого ничего не изменилось, тоже не в счёт
    add(!!b && order !== 'plate96' && (b.mean > BLANK || (b.hi > 0.895 && !tried) || (b.mean > BLANK - 0.06 && !sunk && (tried || order === 'street'))), 'blank');
    // ночной кадр почти весь чёрный, вялым его не назвать
    add(!night && s.range < (w.filter <= 3 ? 0.55 : 0.45), 'flat');
    add(w.filter >= 7 && (s.black > 0.1 || (w.filter === 10 && s.range > 0.84) || (!b && s.white > 0.5)), 'harsh');
  }
  add(s.empty > 0.03, 'edge');
  const deeds: Deed[] = [],
    did = (c: boolean, x: Deed) => void (c && deeds.push(x)),
    flat = f.w > f.h;
  did(risen && self && !halo, 'lit');
  did(risen && !self && !halo, 'opened');
  // на светлом снимке тёмный угол никто не заметит
  did(!!d && !risen && !self && d.mean < 0.12 && s.mean < 0.34, 'left');
  did(sunk && !halo, 'burned');
  did(on && !dark && m < tone * 0.72, 'deep');
  did(on && m > lighter(tone, 0.12) && !pale && !(self && risen), 'bright');
  did(w.crop.zoom > 1.4, 'tight');
  did(w.crop.turned === flat, 'turned');
  did(w.filter >= 7, 'hard');
  did(w.filter <= 3 && !night && s.range < 0.86, 'gentle');
  did(!w.strokes.length, 'bare');
  did(w.crop.zoom <= 1.06 && w.crop.turned !== flat, 'whole');
  return { deeds, flaws, dark: side(w, f, f.dodge[0]), light: side(w, f, f.burn[0]), self, stray: odd, halo, dodge: sum(w.strokes, 'dodge'), burn: sum(w.strokes, 'burn') };
}

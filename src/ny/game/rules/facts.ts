// Что игрок сделал с этим снимком: решения и изъяны по числам отпечатка. Границы проверены на настоящих кадрах, см. docs/GAME-NY.md.
import { toSheet } from '../../../photo/paper';
import type { Flaw, Frame, OrderId, Stroke, Work } from '../schema';
/** Главное место на хорошем отпечатке, отражение. */
export const TONE = 0.34;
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
  /** Передержали рукой: пятно светлее или темнее соседей. */
  halo: 'light' | 'dark' | null;
  dodge: number;
  burn: number;
}
/** Число из строки. */
export const hash = (t: string) => [...t].reduce((h, c) => (Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0), 2166136261);
const near = (a: readonly number[], b: readonly number[]) => Math.abs(a[0] - b[0]) < a[2] + b[2] && Math.abs(a[1] - b[1]) < a[3] + b[3];
function side(w: Work, f: Frame, p: readonly number[] | undefined) {
  if (!p) return 'там';
  const [u, v] = toSheet(w.crop, f.w / f.h, p[0], p[1]);
  return v < 0.32 ? 'наверху' : v > 0.72 ? 'внизу' : u < 0.38 ? 'слева' : u > 0.62 ? 'справа' : 'в середине';
}
const sum = (s: Stroke[], k: Stroke['kind']) => s.reduce((a, q) => a + (q.kind === k ? q.sec : 0), 0);
export function facts(w: Work, f: Frame, order: OrderId = w.order): Facts {
  const { stats: s, plain: p } = w,
    self = !!f.dodge[0] && near(f.main, f.dodge[0]),
    // лицо, которое просит кружка, на полоске темнее, чем должно стать на листе
    tone = self ? Math.max(TONE, f.tone ?? TONE) : f.tone ?? TONE,
    m = s.main.mean,
    d = s.dodge[0]?.on > 0.5 ? s.dodge[0] : undefined,
    b = s.burn[0]?.on > 0.35 ? s.burn[0] : undefined,
    d0 = p.dodge[0]?.mean ?? 0,
    b0 = p.burn[0]?.mean ?? 0,
    // тёмное место открыли рукой
    risen = !!d && d.mean > d0 * 1.18 && d.mean > d0 + 0.02,
    sunk = !!b && b.mean < b0 - 0.025,
    halo = risen && ((self && m > Math.max(0.68, tone * 1.95)) || (!self && d.mean > Math.max(0.5, m * 1.5))) ? 'light' : sunk && b.mean < Math.min(0.3, m * 0.85) ? 'dark' : null;
  const flaws: Flaw[] = [],
    add = (c: boolean, x: Flaw) => void (c && flaws.push(x)),
    weak = w.dev < 0.72,
    fog = w.flash > 0.05,
    on = s.main.on >= 0.6,
    dark = on && m < (self ? Math.min(tone * 0.4, (f.tone ?? TONE) * 0.7) : tone * 0.4),
    pale = on && !halo && !(self && risen) && m > Math.max(0.5, tone * 1.8);
  // сначала то, что испортило весь лист
  add(!on, 'cropped');
  add(fog, 'fogged');
  add(weak, 'weak');
  add(w.uneven > 0.45, 'streaks');
  add(w.soft > 0.25, 'soft');
  add(dark && !fog, 'dark');
  add(pale && !weak, 'pale');
  add(!!halo, 'halo');
  if (!fog && !weak && !dark && !pale && on) {
    add(!!d && (self ? m < tone * 0.62 : order !== 'plate96' && d.mean < 0.05), 'hidden');
    add(!!b && order !== 'plate96' && (b.mean > BLANK || (b.hi > 0.895 && !w.strokes.some(q => q.kind === 'burn'))), 'blank');
    add(s.range < (w.filter <= 3 ? 0.62 : 0.5), 'flat');
    add(w.filter >= 7 && (s.black > 0.1 || (w.filter === 10 && s.range > 0.84) || (!b && s.white > 0.5)), 'harsh');
  }
  add(s.empty > 0.03, 'edge');
  const deeds: Deed[] = [],
    did = (c: boolean, x: Deed) => void (c && deeds.push(x)),
    flat = f.w > f.h;
  did(risen && self && !halo, 'lit');
  did(risen && !self && !halo, 'opened');
  did(!!d && !risen && !self && d.mean < 0.12, 'left');
  did(sunk && !halo, 'burned');
  did(on && !dark && m < tone * 0.72, 'deep');
  did(on && m > tone * 1.4 + 0.05 && !pale, 'bright');
  did(w.crop.zoom > 1.4, 'tight');
  did(w.crop.turned === flat, 'turned');
  did(w.filter >= 7, 'hard');
  did(w.filter <= 3, 'gentle');
  did(!w.strokes.length, 'bare');
  did(w.crop.zoom <= 1.06 && w.crop.turned !== flat, 'whole');
  return { deeds, flaws, dark: side(w, f, f.dodge[0]), light: side(w, f, f.burn[0]), self, halo, dodge: sum(w.strokes, 'dodge'), burn: sum(w.strokes, 'burn') };
}

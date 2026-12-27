// Изъяны снимка: насколько заметен, почему вышел и что с этим делать. Тексты причин — в content/causes.ts.
import { HARD, type Process, type Stats } from '../../photo/model';
import type { Flaw, OrderId, Shot, StepId } from '../schema';
import { contrast, exposed, relief, shadows, veil } from './contrast';
export type CauseId =
  | 'dark.print' | 'dark.thin' | 'dark.shot' | 'dark.fix' | 'pale.print' | 'pale.dense' | 'flat.sun' | 'flat.dev' | 'flat.light' | 'harsh.shade' | 'harsh.dev' | 'harsh.light'
  | 'blur.long' | 'blur.light' | 'blur.bird' | 'blur.still' | 'soft.focus' | 'streaks.rock' | 'fogged.dev' | 'fogged.fix' | 'empty.shot'
  | 'burnt.shot' | 'burnt.shade' | 'burnt.pale' | 'orange.tone' | 'cold.tone';
export interface Found { flaw: Flaw; /** 0 — не видно, .2 — заметит мастер, 1 — заметит заказчик, 2 — снимок испорчен. */ sev: number; cause: CauseId; step: StepId }
/** С этой силы изъян называют вслух. */
export const SEEN = 0.2;
/** 0 в точке a, 1 в точке b, дальше растёт до 3. */
const ramp = (x: number, a: number, b: number) => Math.min(3, Math.max(0, (x - a) / (b - a)));
const flatOf = (c: number) => ramp(c, 0.86, 0.76),
  harshOf = (c: number) => ramp(c, 1.24, 1.34);
interface Case { s: Stats; p: Process; shot: Shot | null; place: 'sun' | 'shade'; order: OrderId | null }
/** Вялый снимок: берём первое средство, которое по модели и правда помогает. */
function flatCause(c: Case): [CauseId, StepId] {
  const shade = { ...c.p, hard: HARD.shade };
  if (c.shot && c.p.dev >= 0.8 && relief(c.shot) < 0.88) return ['flat.light', 'light'];
  if (c.place === 'sun' && (!c.shot || flatOf(contrast(c.s, shade, c.shot)) < SEEN)) return ['flat.sun', 'print'];
  if (!c.shot) return ['flat.sun', 'print'];
  return relief(c.shot) < 0.88 && c.p.dev > 0.65 ? ['flat.light', 'light'] : ['flat.dev', 'develop'];
}
function harshCause(c: Case): [CauseId, StepId] {
  if (!c.shot || (c.place === 'shade' && harshOf(contrast(c.s, { ...c.p, hard: HARD.sun }, c.shot)) < SEEN)) return ['harsh.shade', 'print'];
  return relief(c.shot) > 1.04 ? ['harsh.light', 'light'] : ['harsh.dev', 'develop'];
}
function blurCause(h: Shot, order: OrderId | null): [CauseId, StepId] {
  if (h.sec > h.need * 1.5) return ['blur.long', 'expose'];
  if (order === 'red') return ['blur.still', 'expose'];
  // птичку забыли, а свет был терпимый: дело в Эмиле, а не в шторах
  if (h.need > (h.bird ? 3.3 : 5)) return ['blur.light', 'light'];
  return [h.bird ? 'blur.still' : 'blur.bird', 'expose'];
}
/** Недодержанную пластину поневоле держат в проявителе дольше: резкость и вуаль тут следствие, причина — нехватка света. */
function rootFirst(out: Found[]) {
  const root = out.find(f => f.cause === 'empty.shot');
  if (root && root.sev >= 1) for (const f of out) if (f.cause === 'harsh.dev' || f.cause === 'fogged.dev') f.sev = Math.min(f.sev, 0.9);
  return out;
}
/** Изъяны самой пластины: их видно ещё до печати. */
export function plateFlaws(c: Case): Found[] {
  const { s, p, shot } = c,
    out: Found[] = [];
  if (!shot) return out;
  const add = (flaw: Flaw, sev: number, cause: CauseId, step: StepId) => sev >= SEEN && out.push({ flaw, sev, cause, step });
  add('blur', ramp(s.blur, 0.06, 0.42), ...blurCause(shot, c.order));
  add('soft', ramp(s.soft, 0.05, 0.36), 'soft.focus', 'focus');
  add('streaks', ramp(p.uneven, 0.12, 0.52), 'streaks.rock', 'develop');
  const dev = ramp(veil(p), 0.19, 0.27),
    milk = ramp(p.fix, 0.92, 0.78);
  if (milk > dev) add('fogged', milk, 'fogged.fix', 'fix');
  else add('fogged', dev, 'fogged.dev', 'develop');
  add('emptyShadows', ramp(shadows(shot, p), -0.1, -0.36), 'empty.shot', 'expose');
  add('burntLights', ramp(exposed(shot), 0.3, 0.52), 'burnt.shot', 'expose');
  return rootFirst(out);
}
/** Всё, что видно на готовом отпечатке, главное первым. */
export function printFlaws(c: Case, tone: boolean): Found[] {
  const { s, p, shot } = c,
    out = plateFlaws(c),
    add = (flaw: Flaw, sev: number, [cause, step]: [CauseId, StepId]) => sev >= SEEN && out.push({ flaw, sev, cause, step });
  const dark = ramp(s.pFace, 0.37, 0.275),
    pale = ramp(s.pFace, 0.475, 0.605);
  add('dark', dark, p.pfix < 0.6 ? ['dark.fix', 'tone'] : shot && s.nFace < 0.42 ? (p.dev < 0.75 ? ['dark.thin', 'develop'] : ['dark.shot', 'expose']) : ['dark.print', 'print']);
  add('pale', pale, shot && s.nFace > 1.75 ? ['pale.dense', 'develop'] : ['pale.print', 'print']);
  const k = contrast(s, p, shot);
  add('flat', flatOf(k), flatCause(c));
  add('harsh', harshOf(k), harshCause(c));
  // белое небо — ещё не изъян, изъян — голая бумага без рисунка
  if (!out.some(f => f.flaw === 'burntLights') && pale < 1) add('burntLights', ramp(s.pHi, 0.92, 0.98), c.place === 'shade' ? ['burnt.shade', 'print'] : ['burnt.pale', 'print']);
  if (tone) {
    add('orange', ramp(p.tone, 0.42, 0.22), ['orange.tone', 'tone']);
    add('cold', ramp(p.tone, 1.2, 1.42), ['cold.tone', 'tone']);
  }
  return rootFirst(out).sort((a, b) => b.sev - a.sev);
}

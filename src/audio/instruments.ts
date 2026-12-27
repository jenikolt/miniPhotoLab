// Маленький оркестр из настоящих нот: пианино Knight, струнная группа, щипок контрабаса, колокольчики. Между записанными нотами — сдвиг скорости, не больше трёх с половиной полутонов.
import { TAKES } from './bank';
export type InstName = 'piano' | 'felt' | 'strings' | 'bass' | 'bells' | 'stool';
export const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);
/** Записанные ноты каждого инструмента, по списку дублей. */
export const INST = { piano: [], felt: [], strings: [], bass: [], bells: [], stool: [] } as Record<InstName, number[]>;
for (const k in TAKES) {
  const m = /^i-(\w+)-(\d+)$/.exec(k);
  if (m) INST[m[1] as InstName].push(+m[2]);
}
/** Без высоты: частоту не сдвигаем. */
export const DRUMS = new Set<InstName>(['stool']);
export const keyOf = (i: InstName, n: number) => `i-${i}-${n}`;
/** Ближайшая записанная нота. */
export function nearest(i: InstName, n: number) {
  let best = INST[i][0] ?? 0;
  for (const q of INST[i]) if (Math.abs(q - n) < Math.abs(best - n)) best = q;
  return best;
}

// Инструменты города: какие ноты записаны. Между записанными — сдвиг скорости.
export const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);
export const keyOf = (i: string, n: number) => `i-${i}-${n}`;
export class Players {
  /** Записанные ноты каждого инструмента, по списку дублей. У ударных вместо ноты — номер дубля. */
  readonly inst: Record<string, number[]> = {};
  /** drums — без высоты: частоту не сдвигаем. */
  constructor(
    takes: Record<string, number>,
    readonly drums: ReadonlySet<string>,
  ) {
    for (const k in takes) {
      const m = /^i-(\w+)-(\d+)$/.exec(k);
      if (m) (this.inst[m[1]] ??= []).push(+m[2]);
    }
  }
  /** Ближайшая записанная нота. */
  nearest(i: string, n: number) {
    const list = this.inst[i] ?? [];
    let best = list[0] ?? 0;
    for (const q of list) if (Math.abs(q - n) < Math.abs(best - n)) best = q;
    return best;
  }
}

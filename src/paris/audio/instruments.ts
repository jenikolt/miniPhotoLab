// Маленький оркестр из настоящих нот: пианино Knight, струнная группа, щипок контрабаса, колокольчики. Сдвиг не больше трёх с половиной полутонов.
import { Players } from '../../audio/instruments';
import { TAKES } from './bank';
export { hz, keyOf } from '../../audio/instruments';
export type InstName = 'piano' | 'felt' | 'strings' | 'bass' | 'bells' | 'stool';
/** Без высоты: частоту не сдвигаем. */
export const DRUMS = new Set<InstName>(['stool']);
export const PLAYERS = new Players(TAKES, DRUMS);
export const INST = PLAYERS.inst as Record<InstName, number[]>;
export const nearest = (i: InstName, n: number) => PLAYERS.nearest(i, n);

// Джазовый состав из настоящих нот: контрабас, щётки, пианино; для верхних слоёв — вибрафон и труба под сурдиной.
import { Players } from '../../audio/instruments';
import { TAKES } from './bank';
export { hz, keyOf } from '../../audio/instruments';
/** piano — ударом, soft — едва касаясь; stir — взмах щётки (0, 1 длинный, 2, 3 короткий), tap — шлепок, ride, hat, kick. */
export type InstName = 'piano' | 'soft' | 'bass' | 'vibes' | 'horn' | 'stir' | 'tap' | 'ride' | 'hat' | 'kick';
/** Без высоты: вместо ноты номер дубля, частоту не сдвигаем. */
export const DRUMS = new Set<InstName>(['stir', 'tap', 'ride', 'hat', 'kick']);
export const PLAYERS = new Players(TAKES, DRUMS);
export const INST = PLAYERS.inst as Record<InstName, number[]>;
export const nearest = (i: InstName, n: number) => PLAYERS.nearest(i, n);

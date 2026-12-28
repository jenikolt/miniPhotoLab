// Чьи голоса записаны в Нью-Йорке: имена звуков «кто-что».
import type { PersonId } from '../types';
export { MOOD, nameOf, Speaker, type Kind } from '../../audio/speaker';
export type Talker = PersonId;
export const TALKERS: Talker[] = ['mae', 'sol', 'nell', 'guest'];

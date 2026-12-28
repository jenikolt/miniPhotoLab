// Чьи голоса записаны в Париже: имена звуков «кто-что».
import type { PersonId } from '../types';
export { MOOD, nameOf, Speaker, type Kind } from '../../audio/speaker';
export type Talker = Exclude<PersonId, 'cat'>;
export const TALKERS: Talker[] = ['perrin', 'clemence', 'father', 'mother', 'emile'];

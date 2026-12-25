// Numbers, times and names, the way people say them.
import { DOGS } from '@wander-pets/engine';

/** 25:00, or 1:05:00 */
export function clock(milliseconds) {
  const seconds = Math.ceil(milliseconds / 1000);
  const h = Math.floor(seconds / 3600);
  const m = Math.floor(seconds / 60) % 60;
  const two = (n) => String(n).padStart(2, '0');
  const rest = two(seconds % 60);
  return h ? `${h}:${two(m)}:${rest}` : `${m}:${rest}`;
}

/** 25 min, 2 h, or 1 h 40 min */
export function spell(minutes) {
  const all = Math.round(minutes);
  const h = Math.floor(all / 60);
  const m = all % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The dog that is chosen: the name of one of the five, or a dog somebody made. */
export const dogOf = ({ dog, own }) =>
  own.find((d) => d.id === dog) ?? (Object.hasOwn(DOGS, dog) ? dog : 'shadow');

export function nameOf(state) {
  const dog = dogOf(state);
  return typeof dog === 'string' ? DOGS[dog] : dog.name;
}

/** The five dogs. */
export type DogName = 'shadow' | 'bodhi' | 'rusty' | 'tiger' | 'toffee';

/** Where a dog can be. */
export type Place = 'snow' | 'meadow' | 'woods' | 'room' | 'beach';

/** A dog somebody made. `startFrom()` gives the first one. */
export interface HomeMadeDog {
  /** Which of the five it was made from. */
  base: DogName;
  place: Place;
  name?: string;
  id?: string | null;
  marks: DogName | 'plain';
  coat: 'natural' | 'black' | 'brown' | 'red' | 'gold' | 'cream' | 'white' | 'grey';
  ears: 'own' | 'tip' | 'up' | 'half' | 'side' | 'long';
  tail: 'own' | 'curl' | 'up' | 'level' | 'low';
  eyes: 'own' | 'brown' | 'amber' | 'blue';
  nose: 'own' | 'black' | 'brown' | 'pink';
  collar: 'none' | 'red' | 'blue' | 'green' | 'yellow' | 'purple' | 'black';
  /** The body, each from -100 to 100. */
  size: number;
  legs: number;
  build: number;
  muzzle: number;
  fur: number;
}

/** A home-made dog in short: what it does not say is as with the dog that it was made from. */
export type DogWish = Pick<HomeMadeDog, 'base'> & Partial<HomeMadeDog>;

/** A home-made dog that still looks like one of the five. */
export function startFrom(dog: DogName): HomeMadeDog;

/** Check a dog that comes from storage or from somebody else. Null if it is not a dog. */
export function clean(dog: unknown): HomeMadeDog | null;

/** A short text that carries a dog to somebody else, and back. The text may stand in the middle of others, for example in
 * a link. */
export function toCode(dog: HomeMadeDog): string;
export function fromCode(code: string): HomeMadeDog | null;

/** What decides how a dog looks: two dogs with the same key look the same. */
export function lookKey(dog: DogName | HomeMadeDog): string;

/** The one of the five that looks just like this dog, or null. */
export function fiveOf(dog: DogName | HomeMadeDog): DogName | null;

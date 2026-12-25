import type { HTMLAttributes, ReactNode, Ref } from 'react';

import type { DogName, DogWish, HomeMadeDog, Place } from '@wander-pets/engine/own';

export type { DogName, DogWish, HomeMadeDog, Place };
export { clean, fromCode, startFrom, toCode } from '@wander-pets/engine/own';

/**
 * How a dog is shown.
 * - `auto`: filmed, or pixel art when the computer is weak or busy
 * - `film`: the most lifelike, down to single hairs
 * - `pixel`: the same dog in small pixels, the lightest of all
 * - `drawn`: drawn while it moves, in an earlier style
 * - `live`: real 3D, you can drag to look around; needs a good graphics card
 */
export type Look = 'auto' | 'film' | 'pixel' | 'drawn' | 'live';

export type Trick =
  | 'wag'
  | 'sit'
  | 'wave'
  | 'spin'
  | 'five'
  | 'down'
  | 'roll'
  | 'dead'
  | 'belly'
  | 'beg'
  | 'bow'
  | 'jump'
  | 'tilt'
  | 'shake'
  | 'walk'
  | 'run'
  | 'rise'
  | 'pet'
  | 'treat'
  | 'drink'
  | 'gaze';

/**
 * - `free`: the dog does as it likes
 * - `rest`: it lies down and sleeps
 * - `breathe`: it lies still and breathes along, see `breathe()` of the handle
 */
export type Mood = 'free' | 'rest' | 'breathe';

export interface DogHandle {
  /** Ask for a trick. False if there is no dog yet. */
  play(trick: Trick): boolean;
  /** What is on the screen, as a PNG. */
  photo(): Promise<Blob>;
  /** The face of the dog, as a data address. */
  portrait(): Promise<string>;
  /** In the mood `breathe`: how full the breath is, from 0 to 1, or null to let the dog breathe by itself. */
  breathe(full: number | null): void;
  /** Tell the dog that somebody is there. It notices the pointer and the keyboard by itself. */
  wake(): void;
}

/** How far a home-made dog is with its fur. */
export interface Painting {
  /** `waiting`: another window is painting a dog. `done`: told once, when everything is there. */
  state: 'on' | 'waiting' | 'paused' | 'done';
  /** How much of it is painted, from 0 to 1. */
  share: number;
  /** How long it will still take, or null while that is not known. */
  minutes: number | null;
  /** The tricks that it knows by now. */
  knows: Trick[];
}

export interface WanderPetProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onError'> {
  ref?: Ref<DogHandle>;
  /** One of the five, or a home-made dog: `{ base: 'bodhi', name: 'Pepper', coat: 'grey' }`. */
  dog?: DogName | DogWish;
  /** Where one of the five is, if not at home. A home-made dog has a place of its own. */
  place?: Place;
  look?: Look;
  /** How much fur a dog in live 3D has. */
  quality?: 'auto' | 'light' | 'full';
  /**
   * A home-made dog that is filmed or in pixels has to be painted once, hair by hair. The computer of the person who looks
   * at it does that, in a few minutes, and keeps it. Until then the dog knows fewer tricks.
   * - `auto`: while the dog is on the screen
   * - `later`: not now; it goes on when this is `auto` again
   * - `never`: home-made dogs are drawn
   */
  paint?: 'auto' | 'later' | 'never';
  mood?: Mood;
  /** A sound is playing: the pixel dog wears headphones. */
  headphones?: boolean;
  /** The dog is still being changed: it stands still, as a painted picture, and every change shows at once. */
  draft?: boolean;
  /**
   * Without its place: the dog stands on the lower edge of its box, with its shadow, and the page can be seen behind it. A
   * dog that leaps or walks away may leave the box, unless the page cuts it off with `overflow`.
   */
  cutout?: boolean;
  /** For screen readers. */
  label?: string;
  /** A text while the dog is loading, null when it is there. */
  onBusy?(text: string | null): void;
  /** The dog is there. `still`: as a picture, because it is being changed or painted. */
  onReady?(dog: DogName | HomeMadeDog, look: Exclude<Look, 'auto'> | 'still'): void;
  /** A trick begins, or, with null, the trick `over` is over. */
  onTrick?(trick: Trick | null, over?: Trick): void;
  /** How far a home-made dog is, or null for a dog that needs no painting. */
  onPainting?(painting: Painting | null): void;
  /**
   * This look does not work here, and another one is shown. `slow`: the computer is busy, so the dog is in pixels.
   * `paint`: a home-made dog cannot be painted here, so it is drawn.
   */
  onFallback?(look: Exclude<Look, 'auto'> | 'slow' | 'paint'): void;
  /** `dog`: this dog did not come. `all`: no look works on this computer. */
  onError?(why: 'dog' | 'all'): void;
  /** Shown over the dog. */
  children?: ReactNode;
}

export function WanderPet(props: WanderPetProps): ReactNode;

export interface DogEditorProps {
  value: HomeMadeDog;
  onChange(dog: HomeMadeDog): void;
  /** False where a dog has no place to choose. */
  places?: boolean;
  className?: string;
}

/** Everything that can be chosen for a home-made dog. */
export function DogEditor(props: DogEditorProps): ReactNode;

export interface TrickPictureProps extends HTMLAttributes<HTMLSpanElement> {
  dog?: DogName | DogWish;
  trick: Trick;
}

/**
 * The dog in the middle of one of the sixteen tricks of `TRICKS`, as a small picture for a button. A home-made dog with a
 * coat of its own is shown as a shape in that colour.
 */
export function TrickPicture(props: TrickPictureProps): ReactNode;

/** Calls back, at most once a second, when somebody moves the pointer or presses a key. */
export function useVisitor(callback: () => void): void;

/** Where the films and pictures are on your server. Call it once, before the first dog. Default: `/wander-pets/` */
export function configure(options: { assets: string }): void;

/** The address of one of the pictures, for example `img/rusty-face.webp`. */
export function assetUrl(path: string): string;

/** Throws away what was painted of all home-made dogs but these. */
export function keepOnly(dogs: HomeMadeDog[]): Promise<void>;

/** Throws everything away that was made on this computer. */
export function forget(): Promise<void>;

/** The five dogs, and what they are called. */
export const DOGS: Record<DogName, string>;

/** The place where each of the five is at home. */
export const HOMES: Record<DogName, Place>;

/** The tricks to offer: name for the code, name for people. */
export const TRICKS: [Trick, string][];

/** What a trainer calls out for each trick. */
export const CUES: Record<string, string>;

export const LOOKS: Look[];

/** The places, and what they are called. */
export const PLACES: Record<Place, string>;

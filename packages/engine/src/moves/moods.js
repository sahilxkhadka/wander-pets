// What a dog does with its time, whether it is live, filmed or drawn: tricks when asked, naps while the person works.
import { play } from './tricks.js';

export const QUIET = new Set(['nap', 'settle']);
/** For views that have a real dog moving inside: this.now.actor. Mixed into their classes. */
export const Moods = {
  /** Nobody can see it: the page is in the background, or the dog has been scrolled out of sight. */
  get away() {
    return document.hidden || !!this.offscreen;
  },
  play(name, ...args) {
    if (!this.now) return false;
    this.there();
    this.quietFor = 0;
    this.on.trick(QUIET.has(name) ? null : name);
    play(this.now.actor, name, ...args);
    return true;
  },
  done(d) {
    if (d !== this.now) return;
    const name = d.actor.name;
    this.on.trick(null, name);
    if (d.actor.busy) return;
    this.feel(this.mood, true);
  },
  /** Somebody is there: the pointer is over the panel, or a key was pressed. */
  there() {
    this.calm.there();
    if (!this.held) return;
    this.held = false;
    clearTimeout(this.timer);
    this.go();
  },
  /** Nobody is there and the dog is only waiting or asleep: then the picture stands still for a while. True if it does now. */
  holds() {
    const a = this.now?.actor;
    if (
      !a ||
      this.mood === 'breathe' ||
      this.drag ||
      (a.busy && !(a.name === 'nap' && a.v.blink > 0.4)) ||
      !this.calm.holds
    ) {
      return false;
    }
    this.held = true;
    this.timer = setTimeout(() => {
      this.held = false;
      this.go();
    }, 700);
    return true;
  },
  /** free: does as it likes. rest: lies down and sleeps. breathe: lies still, breathes with this.breath (0 to 1). */
  feel(mood, again) {
    if (mood === this.mood && !again) return;
    this.mood = mood;
    this.there();
    if (!this.now) return;
    const a = this.now.actor;
    if (mood !== 'free') this.on.trick(null);
    if (mood === 'rest') {
      if (a.name !== 'nap' || !a.busy) play(a, 'nap');
    } else if (mood === 'breathe') {
      if (a.name !== 'settle' || !a.busy) play(a, 'settle');
    } else if (a.busy && QUIET.has(a.name)) {
      play(a, 'rise');
    }
    if (mood !== 'breathe') this.breath = null;
  },
};

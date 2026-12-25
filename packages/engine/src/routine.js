// What a dog made of clips does next, and when it holds still. The filmed dog and the pixel dog share this; how a clip gets
// onto the screen is their own business. Every picture costs something, so the dog is lively while somebody is there, and
// moves only now and then when nobody is.
import { CLIPS, way } from './clips.js';

const { min, max, floor, round, random } = Math;
const rand = (a, b) => a + random() * (b - a);
const pick = (a) => a[floor(random() * a.length)];
export const now = () => performance.now() / 1000;
// How lively it is, in seconds.
const WATCHED = 25; // somebody counts as there for so long after the last sign of them
const ALONE = [22, 42]; // when nobody is, it holds still for so long between two moves
const BORED = 150; // and goes to sleep after so long
const NEARLY = 1.1; // a clip with less than this left may finish before the next one
const RESTS = { sit: 'sit', down: 'down', rise: 'stand' }; // tricks that are only a way of being
const THERE = { sit: ['pet'], down: [], rise: ['wag'] }; // and what it does when it already is
const WISH = {
  stand: [['stand-sit'], ['stand-sit'], ['bow'], ['shake']],
  sit: [['sit-down'], ['sit-stand'], ['tilt'], ['tilt']],
  down: [['down-sit'], ['down-sit', 'sit-stand']],
  sleep: [[]],
};
const wish = () => rand(14, 28);
/** How far below the middle of the camera's picture the dog reaches, in units. A lying dog comes closer to the camera than a
    standing one; the camera then looks lower, so that its nose is not behind the buttons. */
export const PAWS = 0.134;
const LOWER = {
  'sit-down': 0.156,
  'sleep-down': 0.156,
  down: 0.156,
  calm: 0.156,
  belly: 0.156,
  dead: 0.156,
  roll: 0.156,
  'down-sleep': 0.172,
  sleep: 0.172,
};
export const lowOf = (clip) => LOWER[clip] ?? PAWS;
/** As far down as a dog ever reaches. */
export const LOWEST = Math.max(PAWS, ...Object.values(LOWER));

// Looking up at a leap, in units.
const SOFTLY = 0.05; // from so far below the edge the camera begins to look up
const ROOM = 0.015; // so much stays free above the ears
const BACK = 1.2; // units a second: as fast as it comes down again

/** A leap would take the head out of the picture, so the camera looks up with it, and begins and ends softly: how far.
    top: how high the dog reaches; above: how much the camera shows above its middle. */
export function upTo(top, above) {
  const over = top - above + ROOM + SOFTLY;
  if (over <= 0) return 0;
  return over < SOFTLY * 2 ? (over * over) / SOFTLY / 4 : over - SOFTLY;
}

/** The same at t seconds of a clip, dt seconds after it was at last. Only clips with a leap say how high the dog reaches, everywhere else the camera stays level. */
export function upOf({ tops, fps }, t, above, last, dt) {
  const n = tops?.length;
  const to = n
    ? upTo(tops[min(round(t * fps), n - 1)], above) * min(1, t * 6, (n / fps - t) * 6)
    : 0;
  return max(to, last - dt * BACK, 0);
}
/** How much of the scene is behind the buttons, in points: the style sheet knows it. */
export const footOf = (scene) =>
  parseFloat(getComputedStyle(scene).getPropertyValue('--wander-foot')) || 0;
/** From one value towards another, the way a camera on a tripod does it: dt seconds nearer. */
export const ease = (is, to, dt, rate, near = 0.001) =>
  Math.abs(to - is) < near ? to : is + (to - is) * (1 - Math.exp(-dt * rate));

/** For the dogs that are worked out while they move: may they hold still now? With somebody there never, and otherwise most of the time. */
export class Calm {
  until = now() + WATCHED;
  next = 0; // when it moves again, for a few seconds
  there() {
    this.until = now() + WATCHED;
    this.next = 0;
  }
  get holds() {
    const t = now();
    if (t < this.until) return false;
    if (!this.next || t > this.next + 6) this.next = t + rand(...ALONE);
    return t < this.next;
  }
}

/** Where the camera looks: a little to the right of the middle, further only if the dog could not be seen whole, from l to r, and never past the picture of the place.
    half: half of what can be seen; shift: at which spot of the picture the dog stands; last: where it was meant to look until now, and it stays there if that is good enough, because every turn of the camera is a whole new picture. All in units. */
export function aim(l, r, half, shift = 0, last = null, edge = 0.9) {
  const x =
    r - l > half * 2 - 0.03 ? (l + r) / 2 : min(max(0.02, r + 0.015 - half), l - 0.015 + half);
  const to = max(half - edge - shift, min(edge - half - shift, x));
  return last !== null &&
    Math.abs(last - to) < 0.03 &&
    l > last - half - 0.015 &&
    r < last + half + 0.015
    ? last
    : to;
}

/** A view is made of this and of: enter(what is coming), which puts up a dog and says with first() what it does; perform(clip), which is over when the clip
    is, or when this.hurry is set; and left(), how many seconds of the clip are still to come. */
export class Routine {
  // which dog
  now = null; // the one that is here
  want = null; // the one that was asked for last
  coming = null; // the one on its way
  over = false; // the view has been taken down
  offscreen = false; // the view has been scrolled out of sight

  // what it does
  rest = 'stand'; // the rest it will be in when the clip is over
  clip = null; // the clip it plays, or played last
  queue = []; // what comes next
  doing = null; // the trick somebody asked for
  mood = 'free';
  hurry = false; // break off the clip, something else was asked for

  // when it does something of its own accord
  until = now() + WATCHED;
  wishAt = now() + wish();
  alone = 0;
  calmFrom = null;
  goal = null; // where the camera is meant to look
  still = matchMedia('(prefers-reduced-motion: reduce)');
  constructor(on, test = {}) {
    this.on = on;
    this.test = test;
    this.seen = () => this.poke();
    document.addEventListener('visibilitychange', this.seen);
  }

  /** Nobody can see it: the page is in the background, or the dog has been scrolled out of sight. */
  get away() {
    return document.hidden || this.offscreen;
  }

  // ---- what it can do. A home-made dog learns one clip after the other, while it is being painted.
  /** The clips that are there, by their names. */
  get clips() {
    return CLIPS;
  }
  /** May it do this clip: is it there, and the rest that comes after it, and the way back? */
  may(name) {
    const { from, to } = CLIPS[name];
    return [name, to, ...way(to, from)].every((clip) => Object.hasOwn(this.clips, clip));
  }
  /** The clips from one rest to another, or as far as it can go. */
  way(to, from = this.rest) {
    const all = way(from, to);
    const end = all.findIndex((clip) => !this.may(clip));
    return end < 0 ? all : all.slice(0, end);
  }
  /** Can it come to this rest? */
  reaches(rest) {
    return this.way(rest, 'stand').length === way('stand', rest).length;
  }
  /** Can it do this trick? */
  knows(name) {
    if (!this.now) return false;
    if (RESTS[name]) return this.reaches(RESTS[name]);
    return Object.hasOwn(CLIPS, name) && this.reaches(CLIPS[name].from) && this.may(name);
  }

  // ---- what somebody wants of it
  play(name) {
    if (!this.knows(name)) return false;
    this.there();
    this.wishAt = now() + wish();
    const go = RESTS[name]
      ? way(this.rest, RESTS[name])
      : [...way(this.rest, CLIPS[name].from), name];
    if (!go.length) go.push(...THERE[name].filter((clip) => this.may(clip)));
    this.doing = name;
    this.on.trick(name);
    this.queue = go;
    this.nudge();
    return true;
  }
  /** It has just learned this trick, and shows it, unless it has something else to do. */
  shows(name) {
    const isFree = this.mood === 'free' && !this.doing && !this.queue.length;
    if (isFree && !this.still.matches) this.play(name);
  }
  /** free: does as it likes. rest: lies down and sleeps. breathe: lies there and breathes along. */
  feel(mood, again) {
    if (mood === this.mood && !again) return;
    this.mood = mood;
    if (mood !== 'breathe') this.calmFrom = null;
    if (!this.now) return;
    if (mood !== 'free') {
      this.doing = null;
      this.on.trick(null);
    }
    this.queue = this.settle();
    this.nudge();
  }
  settle() {
    if (this.mood === 'rest') return this.way('sleep');
    if (this.mood === 'breathe') {
      return [...this.way('down'), ...(this.knows('calm') ? ['calm'] : [])];
    }
    return this.rest === 'sleep' ? this.way('stand') : [];
  }
  /** Somebody is there: the pointer is over the panel, or a key was pressed. */
  there() {
    const was = this.watched;
    this.until = now() + WATCHED;
    if (was || !this.now) return;
    this.alone = 0;
    if (this.mood === 'free' && this.rest === 'sleep' && !this.queue.length) {
      this.queue = [...this.way('sit'), ...(this.knows('tilt') ? ['tilt'] : [])];
    }
    if (!this.playing) this.poke();
  }
  get watched() {
    return now() < this.until;
  }
  /** The guide tells how full its breath is; it always begins with breathing in, and so does the clip. */
  set breath(full) {
    if (full === null || full === undefined) this.calmFrom = null;
    else if (this.calmFrom === null) this.calmFrom = now();
  }
  get breath() {
    return null;
  }
  phase() {
    return this.calmFrom === null ? 0 : (now() - this.calmFrom + 0.05) % (CLIPS.calm.sec - 0.1);
  }

  // ---- one thing after the other, for as long as the view is open
  resting() {
    return !this.playing || this.clip === 'calm' || CLIPS[this.clip].from === this.clip;
  }
  /** Change over now if the dog is only waiting; let a move that is nearly over finish; break off a longer one. */
  nudge() {
    if (!this.queue.length) return;
    if (!this.playing) {
      this.poke();
    } else if (this.resting() || this.left() > NEARLY) {
      this.hurry = true;
      this.poke();
    }
  }
  /** The clip that comes next, or nothing if the dog holds still until this.due. */
  next() {
    if (this.queue.length) return this.queue.shift();
    if (this.doing) {
      const was = this.doing;
      this.doing = null;
      this.on.trick(null, was);
      if (this.queue.length) return this.queue.shift();
    }
    const t = now();
    const { rest, mood, watched } = this;
    this.due = Infinity;
    const likes = () => {
      const all = WISH[rest].filter((go) => go.every((clip) => this.may(clip)));
      this.queue = all.length ? [...pick(all)] : [];
      return this.queue.shift() ?? rest;
    };
    if (mood !== 'free') {
      this.queue = this.settle();
      if (this.queue.length) return this.queue.shift();
    } else if (this.still.matches) {
      return null;
    } // who prefers less motion only sees the dog move when they ask for it
    if (watched) {
      if (mood === 'free' && rest !== 'sleep' && t > this.wishAt) {
        this.wishAt = t + wish();
        return likes();
      }
      return rest;
    }
    if (this.held) {
      this.held = false;
      this.alone ||= t;
      if (mood === 'free' && rest !== 'sleep' && t - this.alone > BORED) {
        this.queue = this.way('sleep');
        if (this.queue.length) return this.queue.shift();
      }
      return mood === 'free' && rest !== 'sleep' && random() < 0.3 ? likes() : rest;
    }
    this.held = true;
    this.alone ||= t;
    this.due = t + rand(...ALONE);
    return null;
  }
  /** Wait until then, or until something comes up. */
  pause(until) {
    return new Promise((ok) => {
      let t = 0;
      const end = () => {
        clearTimeout(t);
        if (this.wake === end) this.wake = null;
        ok();
      };
      this.wake = end;
      if (until < Infinity) t = setTimeout(end, max(until - now(), 0) * 1000);
    });
  }
  poke() {
    this.wake?.();
  }
  async run() {
    while (!this.over) {
      const c = this.coming;
      try {
        if (c) {
          this.coming = null;
          this.hurry = false;
          this.playing = false;
          await this.enter(c);
          c.ok();
          continue;
        }
        if (this.away || !this.now) {
          await this.pause(Infinity);
          continue;
        }
        const name = this.next();
        if (!name) {
          await this.pause(this.due);
          continue;
        }
        const { from, to } = CLIPS[name];
        this.clip = name;
        this.playing = true;
        const was = this.rest;
        this.rest = to;
        await this.perform(name, this.hurry || was !== from);
        this.playing = false; // it does not flow on from what was there
      } catch (e) {
        this.playing = false;
        if (this.over) return;
        if (c) {
          this.now = null;
          c.no(e);
        } else {
          console.error('Wander Pets:', e);
          this.now = null;
          this.want = null;
          this.on.fail('dog');
        }
      }
    }
  }
  /** Another dog, perhaps in another place. key: what makes it another one. */
  async change(key, make) {
    if (this.want === key) return this.here === key;
    this.want = key;
    try {
      const what = await make();
      if (this.want !== key) return false;
      await new Promise((ok, no) => {
        if (this.coming) this.coming.ok();
        this.coming = { ...what, ok, no };
        this.poke();
      });
      if (this.want !== key) return false;
      this.here = key;
      return true;
    } catch (e) {
      if (this.want === key) this.want = null;
      else return false;
      throw e;
    }
  }
  /** What a dog does when it has just come. */
  first(greets) {
    this.queue = [];
    this.doing = null;
    this.held = false;
    this.alone = 0;
    this.wishAt = now() + wish();
    this.on.trick(null);
    const rest = { rest: 'sleep', breathe: 'down' }[this.mood] ?? 'stand';
    this.rest = this.reaches(rest) ? rest : 'stand';
    if (this.mood !== 'free' || this.test.quiet || this.still.matches) return;
    this.queue = [greets, ['wag'], []].find((go) => go.every((clip) => this.may(clip)));
  }
  end() {
    this.over = true;
    this.hurry = true;
    document.removeEventListener('visibilitychange', this.seen);
    this.poke();
  }
}

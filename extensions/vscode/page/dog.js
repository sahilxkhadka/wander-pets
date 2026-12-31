// One dog on the stage: its pictures, its moves, and what it is doing. A lively dog performs for as long as an agent works,
// and finds something to do by itself while somebody is there. A calm one moves for a few seconds when something has
// changed and then holds still. Both sleep when nobody is there, because everybody needs the computer for something else.
import { BEAT, beat, changed, rested, until } from './clock.js';
import * as looks from './looks.js';
import { SCENES } from './scenes.js';

const { min, max, abs, ceil, floor, sign, random, log } = Math;
const now = () => performance.now();
/** The rest a move starts from and the one it ends in. The moves from one rest to the next are called stand-sit,
 * sit-down and so on. */
export const RESTS = ['stand', 'sit', 'down', 'sleep'];
const FROM = { roll: 'down' };
const TO = { roll: 'sit' };
for (const n of ['wag', 'jump', 'spin', 'bow', 'shake', 'go', 'trot', 'sniff']) {
  FROM[n] = TO[n] = 'stand';
}
for (const n of ['tilt', 'pet', 'gaze', 'wave', 'beg', 'five']) FROM[n] = TO[n] = 'sit';
/** So many units high these moves are. In a low view there is no room for them, least of all with a hat. */
const TALL = { jump: 90, beg: 78 };
const FREE = [...RESTS, 'gaze', 'tilt', 'pet']; // these can be broken off at any moment, because only the head moves
/** So long a lively dog stays awake after the last sign of somebody, in milliseconds. */
const AWAKE = 4 * 60_000;
/** What it does when nobody has a job for it. More of what costs little comes more often. */
const OWN = [
  ['gaze'],
  ['gaze'],
  ['tilt'],
  ['tilt'],
  ['wag'],
  ['bow', 'shake'],
  ['spin', 'wag'],
  ['jump', 'wag'],
  ['wave'],
  ['beg'],
  ['roll'],
  ['shake'],
  'stroll',
  'stroll',
  'nose',
  'ball',
];
const KEEP = 4e6; // so many bytes of pictures stay in memory for each dog

/** All pictures of a clip, without the nothing around the dog. The file holds, for every row of every picture, where
 * the dog begins in it and how wide it is there, and then the colour numbers of all these pieces: first row of all
 * pictures, second row of all pictures, and so on. */
class Strip {
  constructor(bytes, { w, h, n }) {
    const rows = new Uint16Array(bytes, 0, h * n * 2);
    const at = new Uint32Array(h * n);
    let to = h * n * 4;
    for (let i = 0; i < at.length; i++) {
      at[i] = to;
      to += rows[i * 2 + 1];
    }
    if (to !== bytes.byteLength) throw new Error('A strip of pictures is damaged');
    Object.assign(this, {
      w,
      h,
      n,
      rows,
      at,
      data: new Uint8Array(bytes),
      size: bytes.byteLength,
      seen: now(),
    });
  }
  /** One picture as a grid of colour numbers, and the first and the last row with something in it. */
  picture(k, grid = new Uint8Array(this.w * this.h)) {
    const { w, h, n, rows, at, data } = this;
    let head = h;
    let foot = 0;
    grid.fill(0);
    this.seen = now();
    for (let y = 0, i = k; y < h; y++, i += n) {
      const long = rows[i * 2 + 1];
      if (!long) continue;
      for (let a = at[i], b = y * w + rows[i * 2], end = a + long; a < end;) grid[b++] = data[a++];
      if (y < head) head = y;
      foot = y;
    }
    return { grid, head, foot };
  }
}

/** The pictures of one of the dogs, loaded when they are needed. */
export class Breed {
  /** at: where its pictures are, that is all but the ending */
  constructor(id, at, about) {
    Object.assign(this, {
      id,
      at,
      clips: about.clips,
      colours: about.colours,
      coat: looks.coat(about.colours),
      strips: new Map(),
    });
    for (const c of Object.values(this.clips)) {
      // in units of the stage
      Object.assign(c, { left: c.x / looks.FINE, top: c.y / looks.FINE, wide: c.w / looks.FINE });
    }
  }
  /** Its colours after a spell; the first of four is its own. */
  tinted(n) {
    n %= 4;
    if (!n) return this.coat;
    this.spells ??= [];
    this.spells[n] ??= looks.tinted(this.coat, this.colours, [0, 5.2, 2.6, 4][n]);
    return this.spells[n];
  }
  static async load(id, at) {
    return new Breed(id, at, await (await fetch(`${at}.json`)).json());
  }
  /** Opens the strip of a clip. The strips are kept in the order in which they were asked for last. */
  open(n) {
    const known = this.strips.get(n);
    if (known) {
      this.strips.delete(n);
      this.strips.set(n, known);
      return known.ready;
    }
    const s = {};
    this.strips.set(n, s);
    s.ready = this.#load(n, s);
    return s.ready;
  }
  /** The browser unpacks a strip, and it is used as it is. */
  async #load(n, s) {
    try {
      const { body } = await fetch(`${this.at}/${n}.bin`);
      const unpacked = new Response(body.pipeThrough(new DecompressionStream('deflate-raw')));
      s.strip = new Strip(await unpacked.arrayBuffer(), this.clips[n]);
    } catch (e) {
      this.strips.delete(n);
      throw e;
    }
    this.#makeRoom(n);
  }
  /** The strips that were not needed for the longest time go. */
  #makeRoom(newest) {
    let all = 0;
    for (const [n, { strip }] of [...this.strips].reverse()) {
      if (!strip) continue;
      all += strip.size;
      if (all > KEEP && n !== newest && now() - strip.seen > 3000) this.strips.delete(n);
    }
  }
}

const range = (a, b) => Array.from({ length: max(b - a, 0) }, (_, i) => a + i);
const nearer = (a, b) => (abs(log(a.off)) < abs(log(b.off)) ? a : b);
const way = (a, b) => {
  const out = [];
  const i = RESTS.indexOf(a);
  const j = RESTS.indexOf(b);
  const d = sign(j - i);
  for (let k = i; k !== j; k += d) out.push(`${RESTS[k]}-${RESTS[k + d]}`);
  return out;
};
const one = (all) => all[floor(random() * all.length)];
const nameOf = (m) => m.mill ?? m.play ?? m.clip ?? m;

export class Dog {
  // the picture to be seen
  clip = 'stand';
  at = 0;
  x = 0; // how far right of the middle of the scene the dog is
  face = 1; // which way it looks

  // how it moves
  rest = 'stand'; // the rest it was in last
  queue = []; // what it does next
  looked = 0; // how long it has rested
  turn = 0; // counts who may move it: only the last one who took over
  todo = null; // what has come up in the meantime
  hurry = false; // and whether the dog breaks off for it what it is doing

  // what it is doing
  scene = SCENES.quiet;
  t = 0; // for how many beats
  gone = 0; // how far it has walked on the spot
  moving = false;
  shows = 0; // how often it has performed
  next = Infinity; // when it does that again
  awake = 0; // until when a lively dog finds something to do by itself
  tour = null; // brings the next word, when it has performed often enough for this one

  home = 0; // where it belongs
  sign = false; // it says that something is broken
  hat = null; // what it wears when it has no other hat
  ball = null; // what it plays with
  more = 0; // so many bones come after the one it has

  constructor(stage, breed, small = false) {
    this.stage = stage;
    this.breed = breed;
    this.small = small;
  }

  get clips() {
    return this.breed.clips;
  }
  get sits() {
    return (this.clip === 'sit' || TO[this.clip] === 'sit') && this.clip !== 'roll';
  }
  /** Can all of this clip be seen from where the dog is? */
  fits(n) {
    const { left: a, wide: w } = this.clips[n];
    if (!this.small && TALL[n] + this.stage.hatOf(this).high > this.stage.H + 2) return false;
    return max(abs(this.x + this.face * a), abs(this.x + this.face * (a + w))) <= this.stage.W / 2;
  }

  // ---- moving
  /** Has it run out of the view, after a ball? */
  get away() {
    return !this.leaving && !this.left && abs(this.x) > this.stage.W / 2;
  }
  /** What it takes to make these moves from the rest the dog is in. A move is the name of a clip, or the same with something
   * to do afterwards: { play, then }, or a walk: { clip, to, from, out, then } or { mill }. */
  path(moves) {
    let r = this.rest;
    const out = [];
    for (const m of moves) {
      const n = nameOf(m);
      out.push(...way(r, FROM[n]), m);
      r = TO[n];
    }
    return out;
  }
  pause(due) {
    this.waits?.wake();
    this.waits = until(due);
    return this.waits.done;
  }
  wake() {
    this.waits?.wake();
  }
  /** Somebody is there: a lively dog stays awake for a while. */
  stir() {
    if (this.stage.lively && !this.small) {
      const { scene, clip, queue, rest } = this;
      this.awake = now() + AWAKE;
      if (scene.idle) this.next = min(this.next, now() + 9000);
      if (
        scene.idle &&
        (rest === 'sleep' || clip === 'down-sleep' || queue.at(-1) === 'down-sleep')
      ) {
        this.looked = 0;
        this.next = now() + 4000;
        if (rest !== 'sleep') {
          this.queue = [];
          this.hurry = clip === 'down-sleep';
        }
      }
    }
    this.wake();
  }

  /** Plays pictures of a clip in the given order. step(k) comes before the k-th of them; stop() ends it early. */
  async play(n, order, mine, step, stop) {
    await this.breed.open(n);
    if (mine !== this.turn) return;
    const long = 1000 / this.clips[n].fps;
    let due = now();
    for (let k = 0; k < order.length && !stop?.(); k++) {
      if (document.hidden) {
        await this.stage.shown();
        due = now();
      }
      if (mine !== this.turn) return;
      this.clip = n;
      this.at = order[k];
      this.t += long / 250;
      step?.(k);
      this.fresh();
      due = beat(max(due + long, now() + 4), min(long, BEAT));
      await this.pause(due);
      if (mine !== this.turn) return;
    }
  }
  fresh() {
    this.changed = true;
    changed();
  }
  /** How far the dog comes with each of these pictures of a walk. */
  paces(n, order) {
    const {
      gone,
      loop: [a, b],
    } = this.clips[n];
    const steady = (gone[b] - gone[a]) / (b - a);
    return order.map((i, k) => (!k ? 0 : i === order[k - 1] + 1 ? gone[i] - gone[i - 1] : steady));
  }
  /** The pictures of a walk that comes closest to this distance, and how much longer than drawn every step has to be.
   * first and last: with its start and with its end. Between them is one round of all four paws, clip.loop, as often
   * as it takes. */
  plan(n, far, first, last) {
    const {
      loop: [a, b],
      n: many,
    } = this.clips[n];
    const round = range(a, b);
    const start = first ? range(0, a) : [];
    const stop = last ? range(b, many) : [];
    let best;
    for (let rounds = first && last ? [] : round; ; rounds = [...rounds, ...round]) {
      const order = [...start, ...rounds, ...stop];
      const steps = this.paces(n, order);
      const p = { n, order, steps, off: far / steps.reduce((a, b) => a + b, 0) };
      if (best && nearer(p, best) !== p) return best;
      best = p;
    }
  }
  /** Walks to a place, in pixels from the middle. from: comes in from there; out: does not stop at the end; fast: twice
   * as fast. A short way takes small steps, so that the paws do not slide. */
  async walk({ clip: n, to, from, out, fast }, mine) {
    const x = from ?? this.x;
    const far = abs(to - x);
    if (far < 1) return;
    let p = this.plan(n, far, from === undefined, !out);
    if (n === 'go' && this.clips.step) {
      p = nearer(p, this.plan('step', far, from === undefined, !out));
    }
    let gone = 0;
    const at = p.steps.map((s) => (gone += s * p.off));
    const shown = range(0, p.order.length).filter(
      (k) => !fast || k % 2 === 0 || k === p.order.length - 1,
    );
    this.face = sign(to - x);
    this.walks = true; // the things of its scene do not come along
    await this.play(
      p.n,
      shown.map((k) => p.order[k]),
      mine,
      (k) => {
        this.x = x + this.face * at[shown[k]];
      },
    );
    if (mine === this.turn) this.walks = false;
  }
  /** Somebody has thrown a ball from this point of the scene. It rolls out of the view on that side, and the dog brings
   * it back. thing: or a bone, which it eats then. */
  fetch(u, v, thing) {
    const { stage, home } = this;
    const x = u - stage.W / 2;
    const side = x < this.x ? -1 : 1;
    const away = side * (stage.W / 2 + 46);
    // it is out of the view before the dog is, however wide that is
    const speed = max(95, (stage.W / 2 + 46 - side * x) / 0.7);
    this.act([
      {
        clip: 'trot',
        to: away,
        out: true,
        fast: true,
        then: () => {
          this.ball = { held: true, thing };
        },
      },
      {
        clip: 'trot',
        from: away,
        to: home,
        fast: true,
        then: () => {
          if (!thing) this.ball = this.laid(); // it keeps the bone, and goes down with it
        },
      },
      ...(thing
        ? [
            {
              play: 'bow',
              then: () => {
                this.ball = null;
                if (!this.more || this.scene.call) return;
                this.more--;
                this.fetch(stage.W / 2 + this.x + this.face * 20, stage.H / 3, thing);
              },
            },
            'wag',
          ]
        : one([['wag'], ['jump'], ['bow'], ['spin']].filter(([n]) => this.fits(n)))),
    ]);
    this.ball = { x, side, speed, thing, high: max(stage.H - 4 - v, 6), at: now() };
  }
  /** It has just fallen out of its mouth. thing: or it is no ball. */
  laid(thing) {
    const x = this.stage.within(this.x + this.face * 29, this.stage.W / 2 - 13);
    return { lies: true, thing, x, high: 38, at: now() };
  }
  /** Where nothing may move, the bone lies before the dog for a moment, and then it is eaten. */
  lay(thing) {
    const ball = { ...this.laid(thing), high: 0 };
    this.ball = ball;
    this.fresh();
    setTimeout(() => {
      if (this.ball !== ball) return;
      this.ball = null;
      this.fresh();
    }, 4000);
  }
  /** Walks on the spot for some seconds: the ground goes by instead. */
  async mill(n, mine) {
    const {
      loop: [a, b],
      n: many,
      fps,
    } = this.clips[n];
    const steps = (order) => {
      const p = this.paces(n, order);
      p[0] = p[1];
      return this.play(n, order, mine, (k) => {
        this.gone += p[k] * (this.scene.back ? -1 : 1);
      });
    };
    const scene = this.scene;
    this.moving = true;
    await steps(range(0, a));
    for (
      let k = 0;
      k < (3.3 * fps) / (b - a) && mine === this.turn && !this.todo && scene === this.scene;
      k++
    ) {
      await steps(range(a, b));
    }
    if (mine === this.turn) await steps(range(b, many));
    this.moving = false;
  }
  /** Nose down from one side to the other and back, for as long as the dog is tracking. */
  async sniff(mine) {
    const {
      loop: [a, b],
      n: many,
    } = this.clips.sniff;
    const wide = () => this.stage.room(59);
    const steps = (order) => {
      const p = this.paces('sniff', order);
      p[0] = p[1];
      return this.play('sniff', order, mine, (k) => {
        this.x += this.face * p[k];
        if (this.x * this.face > wide()) this.face = -this.face;
      });
    };
    await steps(range(0, a));
    while (
      mine === this.turn &&
      this.scene === SCENES.tracking &&
      !this.todo &&
      !this.stage.quiet
    ) {
      await steps(range(a, b));
    }
    if (mine === this.turn) await steps(range(b, many));
  }

  /** The next move, or nothing when the dog may hold still. A tired dog lies down where all of it can be seen. */
  move() {
    const { stage, scene, queue } = this;
    if (queue.length) return queue.shift();
    if (stage.quiet) return null;
    if (this.away) {
      this.queue = this.path([{ clip: 'trot', to: this.home, fast: true }]);
      return this.queue.shift();
    }
    if (scene === SCENES.tracking) {
      this.queue = this.path(['sniff']);
      return this.queue.shift();
    }
    if (!scene.idle) return this.work();
    if (stage.lively && !this.small && now() < this.awake) return this.live();
    if (this.rest === 'sleep' && this.looked) return null;
    if (this.rest === 'stand') return 'stand-sit';
    if (this.looked < 2) {
      this.looked++;
      return this.rest;
    }
    if (scene.duty) return null;
    this.looked = 0;
    this.ball = null;
    const to = stage.within(this.home, stage.room(57));
    const goes = this.rest === 'sit' && abs(this.x - to) > 12;
    this.queue = goes
      ? [...this.path([{ clip: 'go', to }]), ...way('stand', 'sleep')]
      : way(this.rest, 'sleep');
    return this.queue.shift();
  }
  /** Nobody has a job for it, but somebody is there: every now and then it finds something to do. While something is broken it
   * keeps its place and its eyes on that. */
  live() {
    const { scene, stage } = this;
    if (now() >= this.next) {
      this.next = now() + (12 + random() * 14) * (stage.spares ? 2000 : 1000);
      const want = one(scene.duty ? scene.moves : OWN);
      this.ball = null;
      if (want === 'ball') {
        const side = random() < 0.5 ? -1 : 1;
        this.fetch(stage.W / 2 + this.x + side * 30, stage.H / 2);
        this.queue = this.path(this.todo ?? []);
        this.todo = null;
        this.hurry = false;
      } else if (want === 'stroll') {
        this.queue = this.walkabout('go');
      } else if (want === 'nose') {
        this.queue = this.walkabout('sniff');
      } else if (want.every((n) => this.fits(n))) {
        this.queue = this.path(want);
      }
      if (this.queue.length) return this.queue.shift();
    }
    if (this.rest !== 'sit') {
      this.queue = way(this.rest, 'sit');
      return this.queue.shift();
    }
    return 'nap';
  }
  /** To some other place in the view. Where there is no room for that it only looks around. */
  walkabout(clip) {
    const to = this.stage.within(this.home + (random() - 0.5) * this.stage.W, this.stage.room(59));
    return this.path(abs(to - this.x) > 14 ? [{ clip, to }] : ['tilt']);
  }
  /** At work it performs, and then it holds still; again after a while. A calm dog does that less and less often, and so does
   * one that waits for somebody. */
  work() {
    const { scene, stage } = this;
    const pose = scene.pose ?? 'sit';
    this.ball = null;
    if (abs(this.x - this.home) > 12) {
      this.queue = this.path([{ clip: this.clips.go ? 'go' : 'trot', to: this.home }]);
      return this.queue.shift();
    }
    if (this.face < 0 && stage.places > 1) this.face = 1; // the things are in front of it, and there has to be room for them
    if (now() >= this.next) {
      if (!stage.may(scene)) {
        this.next = now() + 15000;
      } else {
        const steady = stage.lively && !scene.call;
        const wait = steady
          ? (6 + random() * 5) * (stage.spares ? 2 : 1)
          : [18, 35, 60, 120, 240][min(this.shows, 4)];
        // it has shown this word often enough: another one
        if (steady && this.shows >= 2 && this.tour?.()) return this.work();
        this.shows++;
        this.next = scene.once ? Infinity : now() + wait * 1000;
        const m = scene.moves.filter((l) => l.every((n) => n.mill || this.fits(n)));
        if (m.length) this.queue = this.path(one(m));
      }
    }
    if (this.queue.length) return this.queue.shift();
    if (this.rest !== pose) {
      this.queue = way(this.rest, pose);
      return this.queue.shift();
    }
    return 'hold';
  }
  /** Only the things around it move, slowly, and its breath. With a calm dog they stop too after a while. */
  async hold(mine) {
    const n = this.rest;
    const began = now();
    const { stage } = this;
    const over = () => mine !== this.turn || this.todo || this.hurry || now() >= this.next;
    await this.breed.open(n);
    if (over()) return;
    if (this.clip !== n) {
      this.clip = n;
      this.at = 0;
    }
    this.t = ceil(this.t);
    this.fresh();
    while (!over()) {
      if (
        !stage.slow ||
        document.hidden ||
        (now() - began > 30000 && !(stage.lively && !this.scene.call)) ||
        !(this.scene.fx || this.scene.bend)
      ) {
        await this.pause(this.next);
        continue;
      }
      await this.pause(stage.spares ? beat(now() + 800, 1000) : beat(now() + 400, 500));
      if (over()) return;
      this.at = (this.at + 1) % this.clips[n].n;
      this.t++;
      this.fresh();
    }
  }
  /** One move after the other, until somebody else takes over. */
  async run() {
    const mine = ++this.turn;
    this.walks = false;
    this.wake();
    try {
      while (mine === this.turn) {
        if (this.todo) {
          // from outside it comes back before it does anything else
          const home = this.away && !this.todo[0].clip;
          const back = home ? [{ clip: 'trot', to: this.home, fast: true }] : [];
          this.queue = this.path([...back, ...this.todo]);
          this.todo = null;
        }
        this.hurry = false;
        this.stage.keep(); // the dog will be here again when the side bar comes back
        const m = this.move();
        if (!m) await this.wait(mine);
        else if (m === 'hold') await this.hold(mine);
        else if (m === 'nap') await this.nap(mine);
        else await this.make(m, mine);
      }
    } catch (e) {
      if (mine === this.turn) this.stage.fail(e);
    }
  }
  /** It sits there and breathes now and then, until it finds something to do or falls asleep. */
  async nap(mine) {
    if (this.scene.duty) this.fresh();
    else await this.play('sit', range(0, this.clips.sit.n), mine, null, () => this.hurry);
    if (mine === this.turn && !this.todo && !this.hurry) {
      await this.pause(min(this.next, this.awake, now() + 5000));
    }
  }
  /** Nothing runs until there is news, or until the computer has less to do again. */
  async wait(mine) {
    const { scene, stage } = this;
    if (this.away) {
      this.x = this.home;
      stage.keep();
    }
    const works = stage.quiet && (!scene.idle || scene.duty);
    const n = works ? (scene.pose ?? 'sit') : this.clip;
    if (this.clip !== n || !this.breed.strips.get(n)?.strip) {
      await this.breed.open(n);
      if (mine !== this.turn) return;
      if (this.clip !== n) {
        this.clip = n;
        this.rest = n;
        this.at = 0;
      }
    }
    this.fresh();
    await this.pause(rested());
  }
  /** Makes one move. */
  async make(m, mine) {
    const n = nameOf(m);
    if (m.mill) {
      await this.mill(n, mine);
    } else if (m.clip) {
      await this.walk(m, mine);
    } else if (n === 'sniff') {
      await this.sniff(mine);
    } else {
      // with a ball to chase it moves twice as fast
      const every = this.ball && !this.ball.lies && n !== 'bow' ? 2 : 1;
      const order = range(0, this.clips[n].n).filter((k) => k % every === 0);
      const canStop = FREE.includes(n) || n === 'down-sleep';
      await this.play(n, order, mine, null, canStop ? () => this.hurry : null);
    }
    if (n === 'down-sleep' && this.hurry && mine === this.turn) {
      // it was not asleep yet: its head comes up again
      const from = this.at;
      const back = ceil(from / 10) || 1;
      const order = range(0, floor(from / back)).map((k) => from - (k + 1) * back);
      await this.play(n, order, mine);
      this.rest = 'down';
    } else {
      this.rest = TO[n] ?? n.split('-').pop();
    }
    if (mine === this.turn) m.then?.();
  }
  stop() {
    this.turn++;
    this.wake();
  }
  /** There is something to do. A rest is broken off for it, a move is finished first. */
  act(moves) {
    this.looked = 0;
    this.queue = [];
    this.ball = null;
    this.todo = moves.length && !this.stage.quiet ? moves : null;
    this.hurry = !!this.todo || !this.scene.idle;
    this.wake();
  }
  /** Something else is going on now. */
  show(scene) {
    this.scene = scene;
    this.t = this.stage.quiet ? 10 : 0;
    this.shows = 0;
    this.gone = 0;
    this.next = scene.idle ? now() + 9000 : now();
    if (this.stage.lively) this.awake = now() + AWAKE;
    if (this.ball && !this.ball.lies && !scene.idle && !scene.call) return; // it brings the ball first
    const m = scene.moves.filter((l) => l.every((n) => n.mill || this.fits(n)));
    this.act(
      !scene.idle || (scene.asleep && this.rest === 'sleep')
        ? []
        : (one(m.length ? m : scene.moves) ?? []),
    );
    this.fresh();
  }
}

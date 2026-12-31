// Who is on the stage: the dog that lives here, one more dog for every further agent, and a puppy for each of their
// helpers.
import { Breed, Dog, RESTS } from './dog.js';
import { anyWord, SCENES, sceneOf } from './scenes.js';

const { min, max, floor } = Math;
const ALL = ['bodhi', 'shadow', 'rusty', 'tiger', 'toffee'];
const OUT = 44; // units: so far outside a dog is gone
const LONG = 2600; // milliseconds: so long everything can be seen, however fast the agent is
const SOON = 600; // milliseconds: so long the dog waits for the word of a new turn, before it acts without one
const URGENT = new Set(['ask', 'done', 'sorry']);

/** What the dog that lives here wears on some days of the year. */
function dressed(date = new Date()) {
  const day = (date.getMonth() + 1) * 100 + date.getDate();
  if (day >= 1224 && day <= 1226) return 'santa';
  if (day === 1231 || day === 101) return 'party';
  return null;
}

/** Work that says more than the verb does. */
const JOBS = new Set([
  'read',
  'search',
  'write',
  'run',
  'test',
  'web',
  'plan',
  'tidy',
  'ask',
  'done',
  'sorry',
]);

/** A puppy does what puppies do. */
const PUP = {
  moves: [['tilt'], ['wag'], ['jump'], ['spin'], [{ mill: 'sniff' }], ['jump', 'wag']],
};

/** The name of the scene for what an agent does: its work, or else a word. */
function whatToPlay({ old, job }, word) {
  if (old || job === 'rest') return 'quiet';
  if (JOBS.has(job)) return job;
  return sceneOf(word);
}

/** Agents that need somebody come first, and those that have finished last. */
const rank = ({ job }) => {
  if (job === 'ask') return 0;
  return job === 'done' || job === 'rest' ? 2 : 1;
};

export class Pack {
  breeds = new Map();
  id = ''; // of the dog that lives here
  here = null; // that dog
  guest = null; // the one that comes when it has left
  news = { is: 'quiet' }; // about the code
  pals = []; // the agents
  dogs = new Map(); // who plays which agent
  homes = {}; // where the pictures of dogs are that somebody made

  /** folder: where the pictures of the five dogs are; kept: where the dog was when the page was closed; shown: is told when a
   * dog has begun with a scene */
  constructor(stage, folder, kept, shown) {
    Object.assign(this, { stage, folder, kept, shown });
  }
  /** The word that the dog of this agent acts out, if it does that now. */
  wordOf(id) {
    const d = this.dogs.get(id);
    return d?.speaks ? d.word : undefined;
  }
  /** Somebody is there. */
  stir() {
    this.here?.stir();
  }
  /** Where the pictures of a dog are that somebody made, that is all but the ending, and those of its puppies. */
  settle(id, at, pup) {
    for (const [name, place] of Object.entries({ [id]: at, [`${id}-pup`]: pup })) {
      if (this.homes[name] !== place) this.breeds.delete(name);
      this.homes[name] = place;
    }
  }
  breed(id) {
    let b = this.breeds.get(id);
    if (!b) {
      b = Breed.load(id, this.homes[id] ?? `${this.folder}/${id}`);
      this.breeds.set(id, b);
      b.catch(() => this.breeds.delete(id));
    }
    return b;
  }

  // ---- the dog that lives here
  /** Another dog comes. The one that is here trots off first. */
  async call(id) {
    this.id = id;
    const b = await this.breed(id);
    if (id !== this.id) return;
    const { stage, here } = this;
    const leaving = this.guest;
    this.guest = b;
    if (!here || stage.quiet || document.hidden) {
      this.come();
    } else if (!leaving) {
      here.leaving = true;
      here.scene = SCENES.quiet;
      here.act([{ clip: 'trot', to: stage.W / 2 + OUT, out: true, then: () => this.come() }]);
    }
  }
  come() {
    const { stage, here } = this;
    const was = here ? null : this.kept;
    const back = was?.dog === this.guest.id && RESTS.includes(was.rest);
    const scene = this.scene();
    const dog = new Dog(stage, this.guest);
    if (here) stage.remove(here);
    this.guest = null;
    this.here = dog;
    dog.place = 0;
    dog.hat = dressed();
    stage.scene.hidden = false;
    dog.scene = scene;
    dog.sign = this.news.is === 'broken';
    if (back) {
      Object.assign(dog, { rest: was.rest, x: was.x, face: was.face, looked: scene.duty ? 0 : 1 });
    } else if (stage.quiet) {
      dog.rest = 'sit';
    } else {
      dog.queue.push({ clip: 'trot', from: -stage.W / 2 - OUT, to: 0 });
    }
    dog.clip = dog.rest;
    stage.dogs.unshift(dog);
    stage.measure();
    dog.home = stage.place(0);
    for (const m of dog.queue) m.to = dog.home;
    const pal = this.pals[0];
    if (pal) {
      this.dogs.set(pal.id, dog);
      dog.pal = null;
      this.play(dog, pal, true);
    } else if (scene.duty && !stage.quiet && !(back && dog.rest === 'sit')) {
      dog.queue.push(...dog.path(scene.moves[0])); // it takes the news in before it rests
    }
    dog.stir();
    void dog.run();
  }
  scene() {
    return this.pals.length ? SCENES.quiet : (SCENES[this.news.is] ?? SCENES.quiet);
  }
  /** News about the code. While an agent is at work the dog acts for the agent, and only shows that something is
   * broken. */
  tell(news) {
    const same = news.is === this.news.is;
    this.news = news;
    const { here } = this;
    if (here) {
      here.sign = news.is === 'broken';
      here.hat = dressed();
      here.fresh();
    }
    if (same || !here || here.leaving) return;
    if (!this.pals.length || news.is === 'tracking' || news.is === 'found' || news.is === 'fixed') {
      here.show(SCENES[news.is]);
    } else if (here.scene.idle && this.pals[0]) {
      this.play(here, this.pals[0], true);
    }
  }

  // ---- the agents and their dogs
  /** All agents that are there now. As many as there is room for have a dog here, first those that need somebody. */
  follow(pals) {
    const { stage, here } = this;
    stage.works(pals.some((p) => p.took === undefined));
    const places = stage.invite(pals.length);
    this.pals =
      pals.length > places ? pals.toSorted((a, b) => rank(a) - rank(b)).slice(0, places) : pals;
    if (!here || here.leaving) return;
    for (const [id, d] of this.dogs) {
      if (this.pals.some((p) => p.id === id)) continue;
      this.dogs.delete(id);
      if (d !== here) this.off(d);
    }
    // the dog that lives here plays an agent as well
    if (![...this.dogs.values()].includes(here)) {
      const p = this.pals.find(({ id }) => !this.dogs.has(id)) ?? this.pals[0];
      if (p) {
        // its own agent has gone: it takes over from another dog, which leaves
        const other = this.dogs.get(p.id);
        if (other) this.off(other);
        this.dogs.set(p.id, here);
        here.pal = null;
      }
    }
    this.pals.forEach((p, i) => {
      const d = this.dogs.get(p.id);
      if (d) {
        this.put(d, i);
        this.play(d, p);
      } else {
        void this.join(p, i);
      }
    });
    if (!this.pals.length) {
      this.puppies(here, 0);
      this.put(here, 0);
      if (!here.scene.idle || here.pal) {
        here.pal = null;
        here.speaks = false;
        clearTimeout(here.later);
        here.show(this.scene());
      }
    }
  }
  put(d, i) {
    d.place = i;
    d.home = this.stage.place(i);
  }
  /** Another dog for another agent. */
  async join(p, i) {
    const { stage } = this;
    const used = new Set([this.id, ...[...this.dogs.values()].map((d) => d.breed.id)]);
    const id = ALL.find((a) => !used.has(a)) ?? ALL[i % ALL.length];
    const d = new Dog(stage, null);
    this.dogs.set(p.id, d);
    d.breed = { id, strips: new Map(), clips: {} };
    d.breed = await this.breed(id);
    if (this.dogs.get(p.id) !== d) return;
    this.put(d, i);
    if (stage.quiet) {
      Object.assign(d, { rest: 'sit', clip: 'sit', x: d.home });
    } else {
      d.queue.push({ clip: 'trot', from: stage.W / 2 + OUT, to: d.home });
    }
    stage.dogs.push(d);
    this.play(d, this.pals.find((q) => q.id === p.id) ?? p, true);
    void d.run();
  }
  off(d) {
    const { stage } = this;
    clearTimeout(d.later);
    this.puppies(d, 0);
    d.leaving = true;
    if (stage.quiet || !stage.dogs.includes(d)) {
      stage.remove(d);
      return;
    }
    d.scene = SCENES.quiet;
    d.act([{ clip: 'trot', to: stage.W / 2 + OUT, out: true, then: () => stage.remove(d) }]);
  }

  /** The word for an agent that thinks or talks. The one it shows itself comes first. When the dog has acted that out for a
   * while, or if there is none, as in the panel of Claude Code, the dog takes others. */
  wordFor(d, p) {
    if (p.word && p.word !== d.heard) {
      d.heard = p.word;
      d.word = p.word;
      d.used = false;
    } else if (!d.word || d.used) {
      d.word = anyWord(d.last);
      d.used = false;
    }
    return d.word;
  }
  /** The dog has performed for this word a few times, so there comes another one. */
  tour(d) {
    const p = d.pal;
    if (!p || p.old || p.job === 'rest' || JOBS.has(p.job)) return false;
    d.used = true;
    const name = whatToPlay(p, this.wordFor(d, p));
    d.scene = SCENES[name];
    d.last = name;
    d.t = 0;
    d.shows = 0;
    d.gone = 0;
    d.next = performance.now();
    this.shown?.(name);
    return true;
  }

  /** What an agent does, on the stage: everything for a moment at least. sure: there is no word to wait for. */
  play(d, p, first, sure) {
    const acts = !p.old && p.job !== 'rest' && !JOBS.has(p.job);
    const mute = acts && !p.word && !sure && d.turnOf !== p.turn;
    d.tour ??= () => this.tour(d);
    // it was at work in between: when it thinks again, there comes another word
    if (!acts && d.stage.lively) d.used = true;
    if (d.wordOf !== p.turn) {
      d.wordOf = p.turn;
      d.heard = undefined;
      d.used = true;
    }
    const name = whatToPlay(p, acts && this.wordFor(d, p));
    const scene = SCENES[name];
    const now = performance.now();
    d.light = p.light;
    if (this.stage.dogs.includes(d)) {
      this.puppies(d, p.job === 'done' || p.job === 'rest' ? 0 : (p.helpers ?? 0));
    }
    clearTimeout(d.later);
    if (!first && d.scene === scene && d.turnOf === p.turn) {
      d.fresh();
      return;
    }
    const soon = mute && !first && !sure && d.turnOf !== p.turn;
    const atOnce = first || URGENT.has(p.job) || d.scene.idle || (d.mute && p.word);
    let wait = 0;
    if (soon) wait = SOON;
    else if (!atOnce) wait = (d.began ?? 0) + LONG - now;
    if (wait > 0) {
      d.later = setTimeout(() => {
        const q = this.pals.find((q) => q.id === p.id);
        if (q) this.play(d, q, false, sure || soon);
      }, wait);
      return;
    }
    d.began = now;
    d.turnOf = p.turn;
    d.mute = mute;
    d.pal = p;
    d.speaks = acts;
    if (acts) d.last = name;
    this.shown?.(name);
    if (first && d.queue.length) {
      d.scene = scene;
      d.next = now;
    } else {
      d.show(scene);
    }
  }

  // ---- the puppies
  /** As many as fit behind this dog. */
  roomForPuppies({ place }) {
    const { W, places } = this.stage;
    const [aside, more] = places > 1 ? [11, place ? 1 : 0] : [0, 0];
    return max(floor((W / places / 2 - aside - 27) / 22) + more, 1);
  }
  /** So many helpers are at work for this one. */
  puppies(d, n) {
    const { stage } = this;
    d.pups ??= [];
    const { pups } = d;
    n = min(n, 5, this.roomForPuppies(d));
    while (pups.length > n) {
      const p = pups.pop();
      p.left = true;
      if (stage.quiet || !stage.dogs.includes(p)) {
        stage.remove(p);
      } else {
        p.scene = SCENES.quiet;
        p.act([{ clip: 'trot', to: -stage.W / 2 - OUT, out: true, then: () => stage.remove(p) }]);
      }
    }
    while (pups.length < n) {
      const k = pups.length;
      const p = new Dog(stage, null, true);
      pups.push(p);
      void this.pup(d, p, k);
    }
  }
  async pup(d, p, k) {
    const { stage } = this;
    const b = await this.breed(`${d.breed.id}-pup`);
    if (p.left) return;
    p.breed = b;
    p.place = d.place;
    p.aside = -40 - 22 * k;
    p.home = stage.within(d.home + p.aside, stage.W / 2 - 14);
    p.scene = PUP;
    if (stage.quiet) {
      Object.assign(p, { rest: 'sit', clip: 'sit', x: p.home });
    } else {
      p.queue.push({ clip: 'trot', from: -stage.W / 2 - 20 - k * 16, to: p.home });
    }
    p.next = performance.now();
    stage.dogs.push(p);
    void p.run();
  }
}

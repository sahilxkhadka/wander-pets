// Has a home-made dog painted, once, on the computer of whoever made it: every picture of every clip, for the films and for
// the small pictures at the same time. A few workers do that, see painter-worker.js. Each clip is kept as soon as it is
// painted, so another studio can go on from where this one was stopped.
import { PICTURES } from '../clips.js';
import { keepReel, openNews, reelKey, reelOf, shareOf } from '../shelf.js';

// workers at most, and never more than half of what the computer has; a phone has few fast cores, and the page needs one
const MOST = matchMedia('(pointer: coarse)').matches ? 2 : 3;
const OFTEN = 500; // milliseconds between two pieces of news
const ONE = 'wander-pets-paint'; // the name of the lock: one window paints at a time
const ALL = Object.values(PICTURES).reduce((sum, pictures) => sum + pictures, 0);

/** One worker. It does one thing at a time. */
class Hand {
  clip = null; // what it paints
  share = 0; // and how much of that is done

  constructor() {
    this.worker = new Worker(new URL('./painter-worker.js', import.meta.url), { type: 'module' });
  }

  /** @returns {Promise<any>} what comes of it */
  ask(what, more) {
    return new Promise((ok, no) => {
      this.no = no;
      this.worker.onmessage = ({ data }) => {
        if ('painted' in data) this.share = data.painted;
        else if ('error' in data) no(Error(data.error));
        else ok(data.done);
      };
      this.worker.onerror = (event) => no(Error(event.message || 'The painter did not start.'));
      this.worker.postMessage({ what, ...more });
    });
  }

  dismiss() {
    this.worker.terminate();
    this.no?.(Error('dismissed'));
  }
}

export class Studio {
  /** Another window is painting a dog now. This one waits, and goes on when that is done. */
  isWaiting = false;
  #hands = [];
  #end = new AbortController();
  #news = openNews();

  /**
   * Begins to paint. How far it is hears whoever listens to the news, see openNews(): { key, share, minutes } from time to
   * time, { key, clip } for every clip that is there now, and { key, isDone } at the end.
   * @param {object} dog a home-made dog
   * @param {object} options
   * @param {boolean} options.films also films, in a browser that can make and play them; otherwise only small pictures
   * @param {(why: Error) => void} options.failed
   */
  constructor(dog, { films, failed }) {
    this.key = reelKey(dog);
    this.films = films;
    this.#run(dog).catch((error) => {
      if (this.#end.signal.aborted) return;
      console.error('Wander Pets: painting', error);
      this.stop();
      failed(error);
    });
  }

  stop() {
    this.#end.abort();
    for (const hand of this.#hands) hand.dismiss();
    this.#hands = [];
    this.#news.close();
  }

  async #run(dog) {
    const { signal } = this.#end;
    const { locks } = navigator; // not there on a page without https
    const isFree = locks && (await locks.query()).held.every(({ name }) => name !== ONE);
    this.isWaiting = !!locks && !isFree;
    if (this.isWaiting) this.#tell({});
    const work = async () => {
      signal.throwIfAborted();
      this.isWaiting = false;
      await this.#paint(dog, this.films);
      this.#tell({ isDone: true });
    };
    await (locks ? locks.request(ONE, { signal }, work) : work());
  }

  #tell(news) {
    if (!this.#end.signal.aborted) this.#news.postMessage({ key: this.key, ...news });
  }

  async #paint(dog, withFilm) {
    const { key } = this;
    const kinds = withFilm ? ['film', 'pixel'] : ['pixel'];
    let reel = await reelOf(key);
    const isThere = (name) => kinds.every((kind) => reel?.[kind][name]);
    const left = Object.keys(PICTURES).filter((name) => !isThere(name));
    if (!left.length) return;

    const half = Math.floor((navigator.hardwareConcurrency || 4) / 2);
    const many = Math.max(1, Math.min(half, MOST, left.length));
    this.#hands = Array.from({ length: many }, () => new Hand());
    const all = (what, more) =>
      Promise.all(this.#hands.map((hand, i) => hand.ask(what, more?.(i) ?? {})));
    const [about] = await all('begin', () => ({ dog }));
    if (!reel) {
      const samples = await all('samples', (part) => ({ part, parts: many }));
      const colours = await this.#hands[0].ask('colours', { dog, samples });
      reel = { key, ...about, colours, film: {}, pixel: {} };
      await keepReel(reel);
    }

    const { colours } = reel;
    const before = shareOf(reel, kinds);
    const start = performance.now();
    let finished = before * ALL; // pictures
    const tell = () => {
      const begun = this.#hands.filter(({ clip }) => clip);
      const some = begun.reduce((sum, { clip, share }) => sum + PICTURES[clip] * share, 0);
      const share = (finished + some) / ALL;
      const each = (performance.now() - start) / (share - before); // the time that all of it would take
      this.#tell({ share, minutes: share - before > 0.005 ? ((1 - share) * each) / 60_000 : null });
    };
    const clock = setInterval(tell, OFTEN);
    const paint = async (hand) => {
      while (left.length) {
        Object.assign(hand, { clip: left.shift(), share: 0 });
        await hand.ask('clip', { key, name: hand.clip, colours, withFilm });
        finished += PICTURES[hand.clip];
        hand.clip = null;
      }
      hand.dismiss();
    };
    try {
      await Promise.all(this.#hands.map(paint));
    } finally {
      clearInterval(clock);
    }
  }
}

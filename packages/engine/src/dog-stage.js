// The stage for one dog, whichever look it has: filmed, in pixels, drawn or live 3D. Loads only the parts that look needs,
// goes from one look to the next without a gap, and takes a lighter look when one does not work on this computer. A home-made
// dog has to be painted once before it can be filmed or in pixels: that happens here too, while it is on the stage.
import { asset } from './assets.js';
import { PAPER } from './dogs/names.js';
import { dogOf, fiveOf, known } from './dogs/own.js';
import { TRICKS } from './dogs/tricks.js';
import { canPlay, isPainted, playerHere } from './films.js';
import { openNews, reelKey, reelOf, shareOf } from './shelf.js';

const canRecord = async () => (await import('./studio/record.js')).canRecord();

/** Every look, from the choice that suits most people to the one that asks most of a computer. */
export const LOOKS = ['auto', 'film', 'pixel', 'drawn', 'live'];

const LOAD = {
  async still(...args) {
    const { StillView } = await import('./looks/still.js');
    return () => new StillView(...args);
  },
  async film(box, on, options) {
    const [{ FilmedView }, Player] = await Promise.all([import('./looks/filmed.js'), playerHere()]);
    return () => new FilmedView(box, on, { ...options, Player });
  },
  async pixel(...args) {
    const { PixelView } = await import('./looks/pixel.js');
    return () => new PixelView(...args);
  },
  async drawn(...args) {
    const { DrawnView } = await import('./looks/drawn.js');
    return () => new DrawnView(...args);
  },
  async live(box, on, options) {
    const { DogView } = await import('./looks/live.js');
    return () => {
      const canvas = document.createElement('canvas');
      canvas.className = 'wander-live';
      box.append(canvas);
      try {
        return new DogView(canvas, on, options);
      } catch (error) {
        canvas.remove();
        throw error;
      }
    };
  },
};

/** What a look needs of the browser. */
const PLAYS = { film: canPlay, pixel: async () => true };

/** Two cores or little memory: better not a film. */
const isWeak = () =>
  (navigator.hardwareConcurrency || 4) <= 2 || (navigator.deviceMemory || 8) <= 4;

/** Everything somebody can ask of a dog. */
const ASKS = [...TRICKS.map(([name]) => name), 'pet', 'treat', 'drink', 'gaze'];

const nothing = () => {};

/**
 * Puts a dog into an element and keeps it there. The element needs a size of its own.
 *
 *     const stage = new DogStage(document.querySelector('#dog'), { look: 'auto' });
 *     await stage.show('rusty');
 *     stage.play('wave');
 */
export class DogStage {
  view = null; // what shows the dog now
  mood = 'free';
  #breath = null;
  #sound = false;
  #bad = new Set(); // looks that did not work here
  #job = 0; // counts the calls of show(), so that only the last one counts
  #last = null; // what was shown last, to show it again in another look
  #curtain = null; // the old picture, until the new dog is there
  #seen = true;
  #watch;
  #studio = null; // paints the dog
  #key = null; // under which name it is kept
  #news = null;
  #told = null; // what was said about it last

  /**
   * @param {HTMLElement} box the element to fill
   * @param {object} options
   * @param {'auto' | 'film' | 'pixel' | 'drawn' | 'live'} [options.look]
   * @param {'auto' | 'light' | 'full'} [options.quality] how much fur a live dog has
   * @param {'auto' | 'later' | 'never'} [options.paint] whether home-made dogs are painted on this computer; that takes a few
   *   minutes, once for each dog. later: it goes on when this is 'auto' again. never: they are drawn
   * @param {boolean} [options.cutout] no place behind the dog: it stands on the lower edge of the element, with its shadow, and
   *   what is behind the element can be seen
   * @param {object} [options.on] what to call: busy(text or null) while it loads, ready(dog, look), trick(name or null, the
   *   one that is over), painting(how far a home-made dog is, or null for a dog that needs no painting: { state: 'on',
   *   'waiting' for another window, 'paused' or 'done', share: from 0 to 1, minutes: how long it still takes, or null,
   *   knows: the tricks that are there }), instead(look that did not work, 'paint' or 'slow') and fail('dog' when one did
   *   not come, 'all' when no look works here)
   * @param {object} [options.test] for tests only: quiet dogs do not greet, patient ones stay in their look however slow it
   *   is, and the stage can be found as box.stage
   */
  constructor(
    box,
    { look = 'auto', quality = 'auto', paint = 'auto', cutout = false, on = {}, test } = {},
  ) {
    this.box = box;
    this.cutout = cutout;
    box.classList.toggle('wander-cutout', cutout);
    this.look = look;
    this.quality = quality;
    this.paint = paint;
    this.test = test;
    this.on = {
      busy: nothing,
      ready: nothing,
      trick: nothing,
      painting: nothing,
      instead: nothing,
      fail: nothing,
      ...on,
    };
    box.classList.add('wander-stage');
    if (test) box.stage = this;
    this.#watch = new IntersectionObserver(([entry]) => {
      this.#seen = entry.isIntersecting;
      this.#tellSeen();
    });
    this.#watch.observe(box);
  }

  /** Is there a dog? */
  get now() {
    return this.view && this.view.now;
  }

  /** The look that is on the screen, or null. */
  get showing() {
    return this.now ? this.view.kind : null;
  }

  /** Would pixels do for this dog, or are films wanted too? */
  get #isSmall() {
    if (this.look === 'pixel') return true;
    return this.look !== 'film' && (isWeak() || this.#bad.has('film'));
  }

  /** Are home-made dogs painted, as things are now? */
  get #paints() {
    const isPainted = this.look !== 'drawn' && this.look !== 'live';
    return isPainted && this.paint !== 'never' && !this.#bad.has('still');
  }

  /** How a dog is painted: a home-made one that is shown without its place is painted on paper. */
  #painted(dog) {
    return this.cutout && !fiveOf(dog) ? { ...dog, place: PAPER } : dog;
  }

  /** Which look this dog gets now. */
  async #pick(dog, draft) {
    const { look } = this;
    const works = (name) => !this.#bad.has(name);
    if (look === 'live' && works('live')) return 'live';
    if (look !== 'drawn' && !draft) {
      for (const name of this.#isSmall ? ['pixel', 'film'] : ['film', 'pixel']) {
        if (!works(name)) continue;
        const [there, plays] = await Promise.all([
          isPainted(this.#painted(dog), name),
          PLAYS[name](),
        ]);
        if (there && plays) return name;
      }
    }
    if (this.#paints && (draft || !fiveOf(dog))) return 'still';
    return ['drawn', 'live'].find(works) ?? null;
  }

  /** Fetches what the first of the five will need, while the browser is still being tried out: on a slow line it comes half a
   * second earlier. */
  #hasten(dog) {
    if (!fiveOf(dog) || this.look === 'drawn' || this.look === 'live') return;
    if (this.#isSmall) return void import('./looks/pixel.js').catch(() => {});
    import('./looks/filmed.js').catch(() => {});
    if (this.cutout) return;
    const place = new Image();
    place.fetchPriority = 'high';
    place.src = asset(`img/${dogOf(dog).set}-still.webp`);
  }

  /**
   * Bring this dog.
   * @param {string | object} wish one of the five by name, or a home-made dog; what it does not say is as with its base
   * @param {object} [options]
   * @param {boolean} [options.draft] it is still being changed
   * @param {number} [options.rough] above 1: made faster and less finely, for a dog that is still being changed
   */
  async show(wish, { draft = false, rough = 1 } = {}) {
    const job = ++this.#job;
    const dog = known(wish); // a copy: an editor goes on changing its dog while this one is being made
    if (!dog) {
      console.error('Wander Pets: there is no such dog:', wish);
      return void this.on.fail('dog');
    }
    if (!this.view && !draft) this.#hasten(dog);
    const look = await this.#pick(dog, draft);
    if (job !== this.#job) return;
    if (!look) return void this.on.fail('all');
    const wanted = { dog, draft, rough };
    if (this.view?.kind !== look) {
      let make;
      try {
        make = await LOAD[look](this.box, this.#ears(look), {
          quality: this.quality,
          cutout: this.cutout,
          test: this.test,
        });
      } catch (error) {
        console.error('Wander Pets:', error);
        return this.#instead(look, wanted);
      }
      if (job !== this.#job) return;
      this.#takeDown(true);
      this.on.trick(null);
      try {
        this.view = make();
      } catch (error) {
        console.warn(`Wander Pets: no ${look} dog here.`, error.message);
        this.box.querySelectorAll('.wander-pixels, .wander-set').forEach((e) => e.remove());
        return this.#instead(look, wanted);
      }
      this.view.feel(this.mood);
      this.view.hears?.(this.#sound);
      if (this.#breath !== null) this.view.breath = this.#breath;
      this.#tellSeen();
      this.box.dataset.look = look;
    }
    this.#last = wanted;
    if (draft) this.#rest();
    await this.view.show(look === 'drawn' || look === 'live' ? dog : this.#painted(dog), rough);
    if (job === this.#job && !draft) await this.#paint(dog);
  }

  /** Has a home-made dog painted, if there is something left to paint. */
  async #paint(dog) {
    const key = this.#paints && !fiveOf(dog) ? reelKey(this.#painted(dog)) : null;
    if (key !== this.#key) this.#rest();
    if (this.paint !== 'auto') this.#stop();
    this.#key = key;
    const films = !!key && !this.#isSmall && (await canPlay()) && (await canRecord());
    const share = key ? shareOf(await reelOf(key), films ? ['film', 'pixel'] : ['pixel']) : 1;
    if (key !== this.#key) return;
    if (share === 1) {
      this.#key = null;
      return this.#tell(null);
    }
    if (this.#studio && (this.#studio.films || !films)) return; // it is at it
    this.#stop();
    if (!this.#news) {
      this.#news = openNews();
      this.#news.onmessage = ({ data }) => this.#hear(data);
    }
    this.#tell({ share });
    if (this.paint !== 'auto') return;
    const { Studio } = await import('./studio/studio.js');
    if (key !== this.#key || this.paint !== 'auto' || this.#studio) return;
    const failed = () => {
      this.#rest();
      this.#bad.add('still');
      this.on.instead('paint');
      void this.show(dog);
    };
    this.#studio = new Studio(this.#painted(dog), { films, failed });
  }

  /** News about a dog that is being painted, here or in another window. */
  async #hear({ key, clip, isDone, ...news }) {
    if (key !== this.#key) return;
    if (!clip && !isDone) return this.#tell({ ...this.#told, ...news });
    const { dog } = this.#last;
    if ((await this.#pick(dog)) !== this.view?.kind) return this.show(dog); // it comes alive
    await this.view.renew?.();
    if (key !== this.#key) return;
    const before = this.#told.knows;
    if (isDone) {
      // this news may have overtaken that of the last clip
      this.#stop();
      this.#key = null;
      this.#tell({ share: 1, minutes: 0 }, 'done');
    } else {
      this.#tell(this.#told);
    }
    const isNew = ([name]) => this.#told.knows.includes(name) && !before.includes(name);
    const learned = TRICKS.find(isNew);
    if (learned) this.view.shows(learned[0]);
  }

  /** How far a dog is: { share, minutes }, or null when there is nothing to paint. */
  #tell(news, state = this.paint === 'auto' ? 'on' : 'paused') {
    this.#told = news && {
      share: news.share,
      minutes: news.minutes ?? null,
      state: this.#studio?.isWaiting ? 'waiting' : state,
      knows: ASKS.filter((name) => this.view?.knows?.(name)),
    };
    this.on.painting(this.#told);
  }

  #stop() {
    this.#studio?.stop();
    this.#studio = null;
  }

  /** Stops painting, because another dog comes. */
  #rest() {
    this.#stop();
    if (!this.#key) return;
    this.#key = null;
    this.#tell(null);
  }

  #takeDown(curtain) {
    if (!this.view) return;
    if (curtain) this.#curtain = this.view.curtain() || this.#curtain;
    this.view.remove();
    this.view = null;
  }

  #rise() {
    this.#curtain?.rise();
    this.#curtain = null;
  }

  /** This look did not work, or was too slow: show the dog in another one. */
  #instead(look, { dog, ...options }, why = look) {
    this.#bad.add(look);
    this.#takeDown(why === 'slow');
    if (look === 'still') this.on.instead('paint');
    else if (look === this.look || why === 'slow') this.on.instead(why);
    return this.show(dog, options);
  }

  /** What the view of one look reports. Once it has been replaced nobody listens any more. */
  #ears(look) {
    const mine =
      (call) =>
      (...args) => {
        if (this.view?.kind === look) return call(...args);
      };
    return {
      busy: mine((text) => {
        if (!text && this.view.now) this.#rise(); // there is something to see
        this.on.busy(text);
      }),
      trick: mine((...args) => this.on.trick(...args)),
      ready: mine((dog) => {
        this.#rise();
        return this.on.ready(dog.place === PAPER ? this.#last.dog : dog, look);
      }),
      fail: mine((why) =>
        why === 'dog' ? this.on.fail('dog') : void this.#instead(look, this.#last),
      ),
      slow: mine(() => {
        const isBusy = this.#studio || this.#last.draft; // that will pass
        const isOurs = this.look === 'auto' || look === 'live'; // a film that jerks is what they asked for; 3D would stand still
        if (isOurs && !isBusy && !this.test?.patient) void this.#instead(look, this.#last, 'slow');
      }),
    };
  }

  #tellSeen() {
    if (!this.view) return;
    this.view.offscreen = !this.#seen;
    if (this.#seen) this.view.poke?.();
  }

  /** Choose another look. The caller shows the dog again. */
  choose(look) {
    this.look = look;
    this.#bad.clear();
  }

  /** How much fur a live dog has. True if the dog has to be shown again for it. */
  setQuality(quality) {
    this.quality = quality;
    return !!this.view?.setQuality(quality);
  }

  /** Ask for a trick, see TRICKS. False if there is no dog yet, or if it does not know this one yet. */
  play(...args) {
    return !!this.now && this.view.play(...args);
  }

  /** free: does as it likes. rest: lies down and sleeps. breathe: lies still and breathes along with somebody. */
  feel(mood) {
    this.mood = mood;
    this.view?.feel(mood);
  }

  /** Somebody is at the page: the dog is lively for a while. Otherwise it only moves now and then. */
  there() {
    this.view?.there?.();
  }

  /** A sound is playing: the pixel dog puts on headphones. */
  hears(sound) {
    this.#sound = sound;
    this.view?.hears?.(sound);
  }

  /** How full the breath is that the dog follows in the mood "breathe", from 0 to 1, or null. */
  set breath(full) {
    this.#breath = full;
    if (this.view) this.view.breath = full;
  }

  /** @returns {Promise<Blob>} what is on the screen, as a PNG */
  photo() {
    return this.view.photo();
  }

  /** @returns {Promise<string>} the face of the dog as a data address */
  async portrait() {
    return this.view.portrait();
  }

  /** Take the dog and everything it needed away again. */
  remove() {
    this.#job++;
    this.on = Object.fromEntries(Object.keys(this.on).map((name) => [name, nothing]));
    this.#rest();
    this.#news?.close();
    this.#watch.disconnect();
    this.#takeDown(false);
    this.box.querySelectorAll('.wander-curtain').forEach((e) => e.remove());
    this.box.classList.remove('wander-stage', 'wander-cutout');
    delete this.box.dataset.look;
  }
}

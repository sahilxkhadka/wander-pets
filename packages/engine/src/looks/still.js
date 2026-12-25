// A home-made dog as a painted picture in its place: while somebody is still choosing how it looks, and until the first of
// its clips is painted. It does not move, but it looks just like the dog that comes after it.
import { cameraIn } from '../clips.js';
import { dogOf, lookKey } from '../dogs/own.js';
import { Easel } from '../painter/easel.js';
import { PAWS, aim } from '../routine.js';
import { Scenery, curtain } from '../scenery.js';

const FINEST = 1200; // points to a unit: more than that is not seen
const FADE = 180; // milliseconds from one picture to the next
const REST = 900; // so long nothing may change before a dog is painted finely: that takes a while, and holds up the next change
const IDLE = 15_000; // the painter goes home when nobody has asked for a picture for so long
const FACE = { clip: 'wag', at: 0.43, face: 1, points: 800 }; // for a portrait

export class StillView {
  kind = 'still';
  now = null; // the picture on the screen
  offscreen = false;
  #easel = null;
  #shown = null; // which dog the picture shows, and how finely
  #turn = 0; // counts the dogs, so that only the last one counts
  #home;

  /** scene: the element to fill. on: as for the other looks. */
  constructor(scene, on, { cutout } = {}) {
    this.on = on;
    this.set = new Scenery(scene, 'still', cutout);
    this.cast = document.createElement('div');
    this.cast.className = 'wander-reels';
    this.set.world.append(this.cast);
    this.set.resized = () => this.#lay();
  }

  /** Paints a picture, see Stills.paint() and Easel.paint(). */
  async #paint(wish, how) {
    this.#easel ??= new Easel(
      new Worker(new URL('../painter/easel-worker.js', import.meta.url), { type: 'module' }),
    );
    clearTimeout(this.#home);
    try {
      return await this.#easel.paint(wish, how);
    } finally {
      clearTimeout(this.#home);
      this.#home = setTimeout(() => this.#rest(), IDLE);
    }
  }
  #rest() {
    clearTimeout(this.#home);
    this.#easel?.remove();
    this.#easel = null;
  }

  /** rough: above 1 for a dog that is still being changed. It is painted quickly first, and finely when nothing changes for
   * a moment. */
  async show(dog, rough = 1) {
    const turn = ++this.#turn;
    this.dog = dog;
    const info = dogOf(dog);
    if (!this.now) this.on.busy(`Painting ${info.name || 'your dog'}`);
    try {
      await this.set.set(info.set);
      if (turn !== this.#turn) return;
      this.set.frame(cameraIn(info.set));
      this.#lay();
      const points = Math.min(this.set.unit * (devicePixelRatio || 1), FINEST);
      const what = `${lookKey(dog)}|${info.set}|${points}`;
      if (what === this.#shown) return void this.on.ready(dog);
      this.#shown = null;
      if (rough > 1 || !this.now) {
        await this.#bring(turn, { dog, points: points / 2, quick: true });
      }
      if (turn !== this.#turn) return;
      this.on.busy(null);
      if (rough > 1) await new Promise((ok) => setTimeout(ok, REST));
      if (turn !== this.#turn) return;
      await this.#bring(turn, { dog, points });
      if (turn !== this.#turn) return;
      this.#shown = what;
      this.on.ready(dog);
    } catch (error) {
      if (turn !== this.#turn) return;
      console.error('Wander Pets:', error);
      this.on.busy(null);
      this.on.fail('start');
    }
  }

  async #bring(turn, wish) {
    const picture = await this.#paint(wish);
    if (!picture || turn !== this.#turn) return;
    const { data, width, height, box, span } = picture;
    const canvas = document.createElement('canvas');
    Object.assign(canvas, { width, height });
    canvas.getContext('2d').putImageData(new ImageData(data, width, height), 0, 0);
    const old = this.now;
    this.now = { canvas, box, span };
    this.cast.append(canvas);
    this.#lay();
    if (!old) return;
    // both together are always as solid as one of them
    this.cast.classList.add('wander-mix');
    const how = { duration: FADE, fill: 'both' };
    const fades = [
      canvas.animate([{ opacity: 0 }, { opacity: 1 }], how),
      old.canvas.animate([{ opacity: 1 }, { opacity: 0 }], how),
    ];
    const end = () => {
      old.canvas.remove();
      for (const fade of fades) fade.cancel();
      if (this.cast.childElementCount < 2) this.cast.classList.remove('wander-mix');
    };
    setTimeout(end, FADE);
  }

  /** Puts the picture where it belongs, and looks at the dog. */
  #lay() {
    if (!this.now) return;
    const { canvas, box, span } = this.now;
    this.set.put(canvas, box);
    const half = this.set.w / this.set.unit / 2;
    this.set.move(aim(...span, half, this.set.shift, null, this.set.edge), PAWS, 0);
  }

  // ---- what the other looks can do, as far as a picture can
  feel() {}
  play() {
    return false;
  }
  knows() {
    return false;
  }
  setQuality() {
    return false;
  }
  photo() {
    return this.set.photo(this.now.canvas, this.now.box);
  }
  curtain() {
    if (!this.now) return null;
    const { canvas, box } = this.now;
    return curtain(this.set.scene, (g, k, x) => this.set.picture(g, k, x, 0, canvas, box));
  }
  async portrait(px = 160) {
    const { dog } = this;
    const { data, width, height, box } = await this.#paint({ dog, ...FACE }, { hasTime: true });
    const face = new OffscreenCanvas(width, height);
    face.getContext('2d').putImageData(new ImageData(data, width, height), 0, 0);
    const [x, y, w, h] = box;
    return this.set.portrait(face, box, [x + w / 2, y - h / 2], h / 2, px);
  }
  remove() {
    this.#turn++;
    this.#rest();
    this.set.remove();
  }
}

// The flat set: a still picture of the place that fills the scene, and the measures to put a dog in it.
// One unit is as wide as the distance to the dog; the camera is the one every dog was filmed with.
import { asset } from './assets.js';
import { SPAN } from './clips.js';
import { LOWEST, PAWS, footOf } from './routine.js';

const { min, max, tan, PI } = Math;
const WIDE = tan((14.2 * PI) / 180);
const TALL = tan((15 * PI) / 180);

/** Hang a picture of how it looks now over the scene. What is changed behind it is not seen until it rises.
 * draw(context, scale, x): x is where the left edge of the picture is, in points from that of the scene. */
export function curtain(scene, draw) {
  const w = scene.clientWidth;
  const h = scene.clientHeight;
  if (!w || !h) return null;
  const c = document.createElement('canvas');
  const k = min(devicePixelRatio || 1, 2);
  const end = () => c.remove();
  // without a place one can see the new dog behind the old one, so that must be over sooner; and the box may be another now
  const isCutout = scene.classList.contains('wander-cutout');
  const ms = isCutout ? 120 : 320;
  const more = isCutout ? h : 0; // on each side, for a shadow that leaves the box
  if (isCutout) {
    const at = { inset: 'auto auto 0 50%', translate: '-50%' };
    Object.assign(c.style, { ...at, width: `${w + 2 * more}px`, height: `${h}px` });
  }
  c.className = 'wander-curtain';
  c.width = Math.round((w + 2 * more) * k);
  c.height = Math.round(h * k);
  draw(c.getContext('2d'), k, -more);
  scene.querySelectorAll('.wander-curtain').forEach((e) => e.remove());
  scene.append(c);
  return {
    rise() {
      c.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: ms,
        easing: 'ease-in-out',
        fill: 'forwards',
      }).finished.then(end, end);
      setTimeout(end, ms + 400);
    },
  };
}

/** Where the middle of a dog is that stands alone on the lower edge of its scene, in points from the top. */
export const groundLine = (scene, h, unit) => h - footOf(scene) - LOWEST * unit;

export class Scenery {
  /** look: which set of still pictures, 'still' or 'paint'; cutout: there is only the dog, and no picture behind it. */
  constructor(scene, look, cutout = false) {
    this.scene = scene;
    this.look = look;
    this.cutout = cutout;
    this.edge = cutout ? Infinity : SPAN.x[1]; // so far to each side the picture goes
    this.box = document.createElement('div');
    this.box.className = 'wander-set';
    this.back = [new Image(), new Image()];
    for (const b of this.back) {
      b.alt = '';
      b.className = 'wander-back';
      b.draggable = false;
      b.style.opacity = 0;
    }
    this.world = document.createElement('div');
    this.world.className = 'wander-world';
    this.world.append(...this.back);
    this.box.append(this.world);
    scene.prepend(this.box);
    this.zoom = 1;
    this.eyeY = 0;
    this.shift = 0;
    this.points = 0;
    this.pan = 0;
    this.low = PAWS;
    this.up = 0;
    this.place = null;
    this.watch = new ResizeObserver(() => this.measure());
    this.watch.observe(scene);
    this.measure();
  }
  /** Put up the picture of another place. */
  async set(place) {
    if (place === this.place) return;
    this.place = place;
    if (this.cutout) return;
    const [a, b] = this.back;
    b.src = asset(`img/${place}-${this.look}.webp`);
    await b.decode().catch(() => {});
    if (place !== this.place) return;
    b.style.opacity = 1;
    a.style.opacity = 0;
    a.removeAttribute('src');
    this.back = [b, a];
  }
  /** What the camera shows: how close it is, how high it looks, at which spot of the picture the dog stands (all in units), and how many points to a unit the film has. */
  frame({ zoom, y, shift = 0, points = 0 }) {
    this.zoom = zoom;
    this.eyeY = y;
    this.shift = this.cutout ? 0 : shift;
    this.points = points;
    this.measure();
  }
  measure() {
    // points on the page per unit, and where the middle of the camera's picture is
    const w = this.scene.clientWidth;
    const h = this.scene.clientHeight;
    if (!w || !h) return;
    this.w = w;
    this.h = h;
    this.foot = footOf(this.scene);
    const half = min(max(TALL, (WIDE * h) / w), 0.47);
    this.unit = (h / 2 / half) * this.zoom;
    const ratio = devicePixelRatio || 1;
    const fits = Math.round((this.unit * ratio) / this.points);
    if (this.points && fits && Math.abs((this.unit * ratio) / this.points / fits - 1) < 0.06) {
      this.unit = (this.points * fits) / ratio;
    }
    /* a point of the film is a point of the screen, sharp and nothing to work out */ this.cx =
      w / 2;
    for (const b of this.back) {
      Object.assign(b.style, {
        left: `${(SPAN.x[0] - this.shift) * this.unit}px`,
        top: `${-SPAN.y[1] * this.unit}px`,
        width: `${(SPAN.x[1] - SPAN.x[0]) * this.unit}px`,
        height: `${(SPAN.y[1] - SPAN.y[0]) * this.unit}px`,
      });
    }
    this.move(this.pan);
    this.resized();
  }
  resized() {}
  /** Where the camera looks: only as far to the side as the dog leaves the middle of a narrow scene, and never past the picture. */
  follow(x) {
    const room = max(this.w / this.unit / 2 - 0.2, 0.02);
    const over = max(Math.abs(x) - room, 0) * Math.sign(x);
    if (this.cutout) return over; // no picture that could end
    const most = SPAN.x[1] - this.w / this.unit / 2;
    return max(-most - this.shift, min(most - this.shift, over));
  }
  /** pan: how far to the side it looks; low: how far down the dog reaches, which has to stay above the buttons; up: how much higher it looks than usual. */
  move(pan, low = this.low, up = this.up) {
    this.pan = pan;
    this.low = low;
    this.up = up;
    const { h, unit } = this;
    if (this.cutout) return this.stand();
    const middle = h / 2 + this.eyeY * unit - h * 0.012;
    const level = max(
      this.points ? min(middle, h - this.foot - low * unit) : middle,
      h + SPAN.y[0] * unit,
    );
    this.above = level / unit;
    this.cy = max(min(level + up * unit, SPAN.y[1] * unit), level);
    this.world.style.transform = `translate(${this.cx - pan * this.unit}px, ${this.cy}px)`;
  }
  /** A dog alone stands on the lower edge, and stays on this line whatever it does. */
  stand() {
    this.above = Infinity; // it may leap out of the picture
    this.cy = groundLine(this.scene, this.h, this.unit);
    this.world.style.transform = `translate(${this.cx - this.pan * this.unit}px, ${this.cy}px)`;
  }
  /** The camera is about to go along with the dog: then the place is kept ready as one picture that only has to be pushed. */
  travel(on) {
    this.world.classList.toggle('wander-travels', on);
  }
  /** The picture of the place, painted on another canvas: s points per point on the page, from x, y. */
  paper(g, s, x, y) {
    g.setTransform(s, 0, 0, s, -x * s, -y * s);
    if (this.cutout) return;
    const b = this.back[0];
    const w = parseFloat(b.style.width);
    const h = parseFloat(b.style.height);
    g.drawImage(
      b,
      this.cx + (SPAN.x[0] - this.shift - this.pan) * this.unit,
      this.cy - SPAN.y[1] * this.unit,
      w,
      h,
    );
  }

  // ---- a picture of a dog in front of it. box: left, top, width and height, in units from the spot where the dog stands
  /** Puts an element of the page there. */
  put(element, [x, y, w, h]) {
    const U = this.unit;
    Object.assign(element.style, {
      ...{ left: `${x * U}px`, top: `${-y * U}px` },
      ...{ width: `${w * U}px`, height: `${h * U}px` },
    });
  }
  /** Paints all of it on another canvas, as paper() does: the place, and the dog in front of it. */
  picture(g, s, x, y, dog, box) {
    this.paper(g, s, x, y);
    this.paste(g, dog, box);
  }
  paste(g, dog, [x, y, w, h]) {
    const U = this.unit;
    g.drawImage(dog, this.cx - this.pan * U + x * U, this.cy - y * U, w * U, h * U);
  }
  /** What is seen now, three times as large, as a PNG. */
  photo(dog, box) {
    const k = 3;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(this.w * k);
    canvas.height = Math.round(this.h * k);
    const g = canvas.getContext('2d');
    g.imageSmoothingQuality = 'high';
    this.picture(g, k, 0, 0, dog, box);
    return new Promise((ok) => canvas.toBlob(ok, 'image/png'));
  }
  /** Only a face, with the place behind it, as an address with a small square picture in it. middle: in units, as in box;
   * reach: so far to every side; px: how large the picture gets. */
  portrait(dog, box, [x, y], reach, px) {
    const U = this.unit;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = px;
    const g = canvas.getContext('2d');
    g.imageSmoothingQuality = 'high';
    const left = this.cx - this.pan * U + (x - reach) * U;
    this.picture(g, px / (2 * reach * U), left, this.cy - (y + reach) * U, dog, box);
    return canvas.toDataURL('image/webp', 0.9);
  }
  remove() {
    this.watch.disconnect();
    this.box.remove();
  }
}

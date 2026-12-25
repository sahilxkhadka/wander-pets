// The filmed dog: plays short see-through videos of a dog over the still picture of its place, one flowing into the next.
// While the dog holds still the video is over and nothing runs; after a while the picture stays and the video goes.
import { dogOf, lookKey } from '../dogs/own.js';
import { filmOf } from '../films.js';
import { Routine, aim, ease, lowOf, now, upOf } from '../routine.js';
import { Scenery, curtain } from '../scenery.js';

const { min, max, floor, abs } = Math;
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const SOFT = 0.2;
const CUT = 0.3;
const REST = 6; // seconds: flowing on where the end of a clip is not quite the start of the next, breaking off, and until a video that is over goes

export class FilmedView extends Routine {
  /** scene: the element to fill. on: as for the live view, and slow() when this computer cannot keep up. */
  constructor(scene, on, opt = {}) {
    super(on, opt.test);
    this.kind = 'film';
    this.set = new Scenery(scene, 'still', opt.cutout);
    this.cast = document.createElement('div');
    this.cast.className = 'wander-reels';
    this.set.world.append(this.cast);
    this.reels = [0, 1].map(() => {
      const v = document.createElement('video');
      Object.assign(v, {
        muted: true,
        playsInline: true,
        preload: 'auto',
        disablePictureInPicture: true,
        tabIndex: -1,
      });
      v.setAttribute('aria-hidden', 'true');
      v.style.visibility = 'hidden';
      v.addEventListener('ended', () => this.poke());
      this.cast.append(v);
      return { v, name: null, clip: null, url: null };
    });
    this.card = document.createElement('canvas');
    this.card.hidden = true;
    this.cast.append(this.card);
    this.front = null;
    this.behind = 0;
    this.eye = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    this.eye.canvas.width = this.eye.canvas.height = 1;
    this.set.resized = () => this.lay();
    this.set.box.addEventListener('click', (e) => {
      if (this.hit(e)) this.play('pet');
    });
    void this.run();
  }

  get clips() {
    return this.now.film.clips;
  }
  /** Looks whether more of this dog has been painted. */
  renew() {
    return this.now?.film.renew?.();
  }

  async show(dog) {
    const info = dogOf(dog);
    this.dog = dog;
    const slow = setTimeout(() => this.on.busy(`Calling ${info.name}`), 350);
    try {
      const come = async () => ({ film: await filmOf(dog, this.set), info });
      if (await this.change(`${lookKey(dog)}|${info.set}`, come)) this.on.ready(this.dog);
    } catch (e) {
      console.error('Wander Pets:', e);
      this.on.fail(this.now ? 'dog' : 'start');
    } finally {
      clearTimeout(slow);
      this.on.busy(null);
    }
  }
  async enter({ film, info }) {
    // another dog, perhaps in another place
    const old = this.now;
    const up = old && this.curtain();
    await this.set.set(info.set);
    this.now = { film, info };
    this.first(old ? ['stand-sit', 'tilt'] : ['wag']);
    this.set.move(0, lowOf(this.queue[0] ?? this.rest), 0);
    this.set.frame(film.about);
    this.goal = null;
    this.stop();
    this.front = null;
    for (const r of this.reels) this.empty(r);
    if (!old) this.lay();
    const first = this.queue[0] ?? this.rest;
    const r = this.reels[0];
    await this.load(r, first);
    this.place(r);
    this.set.move(this.aims(r.clip, 0));
    r.v.style.visibility = 'visible';
    this.front = r;
    this.clip = first;
    this.fresh = true;
    if (up) up.rise();
    if (old) old.film.free();
  }

  // ---- how a clip gets onto the screen
  /** Get a clip ready without showing it. */
  async load(r, name) {
    const { film } = this.now;
    const url = await film.url(name);
    const { v } = r;
    if (r.url !== url) {
      r.url = url;
      r.ready = new Promise((ok, no) => {
        v.onloadeddata = ok;
        v.onerror = () => {
          r.url = null;
          no(Error(v.error ? v.error.message : 'the video did not open'));
        };
      });
      v.src = url;
    }
    r.name = name;
    r.clip = film.clips[name];
    await r.ready;
    if (v.currentTime) await this.seek(v, 0);
  }
  seek(v, t) {
    return new Promise((ok) => {
      v.onseeked = ok;
      v.currentTime = t;
      setTimeout(ok, 1500);
    });
  }
  empty(r) {
    r.v.style.visibility = 'hidden';
    if (!r.url) return;
    r.v.onerror = r.v.onloadeddata = null;
    r.v.pause();
    r.v.removeAttribute('src');
    r.v.load();
    r.url = r.name = null;
  }
  async perform(name, cut) {
    const old = this.front;
    const joined = !!this.now.film.about.joined;
    const again = old.name === name && old.url && (this.fresh || (joined && !cut));
    const r = again ? old : this.reels.find((r) => r !== old);
    const { v } = r;
    this.stop();
    this.hurry = this.fresh = false;
    await this.load(r, name);
    if (this.coming || this.over) return;
    const long = r.clip.n / r.clip.fps;
    const from = name === 'calm' ? this.phase() : 0;
    if (from > 0.06) await this.seek(v, from);
    const fade = r === old ? 0 : cut ? CUT : joined ? 0 : SOFT;
    this.place(r);
    if (fade) {
      v.style.opacity = 0;
      this.cast.classList.add('wander-mix');
    }
    v.style.visibility = 'visible';
    const began = new Promise((ok) => {
      v.requestVideoFrameCallback(ok);
      setTimeout(ok, 500);
    });
    const before = v.getVideoPlaybackQuality();
    const t0 = now();
    await v.play().catch((e) => {
      if (e.name !== 'AbortError') throw e;
    });
    this.front = r;
    this.track(r);
    if (r !== old || !this.card.hidden) {
      await began;
      if (fade) {
        const o = { duration: fade * 1000, fill: 'both' };
        const both = [
          v.animate([{ opacity: 0 }, { opacity: 1 }], o),
          old.v.animate([{ opacity: 1 }, { opacity: 0 }], o),
        ];
        await Promise.race([
          Promise.all(both.map((a) => a.finished)).catch(() => {}),
          wait(fade * 1000 + 120),
        ]);
        v.style.opacity = 1;
        old.v.style.visibility = 'hidden';
        both.forEach((a) => a.cancel());
        this.cast.classList.remove('wander-mix');
      }
      this.card.hidden = true;
      if (r !== old) this.empty(old);
    }
    const next = this.queue[0];
    if (next && next !== name) {
      this.load(
        this.reels.find((q) => q !== r),
        next,
      ).catch(() => {});
    } // the next one is fetched ahead
    const end = joined ? long : long - SOFT - 0.1;
    while (!this.hurry && !this.coming && !this.over) {
      if (this.away) {
        v.pause();
        await this.pause(Infinity);
        if (!this.away && !this.over) await v.play().catch(() => {});
        continue;
      }
      const left = end - v.currentTime;
      if (v.ended || left <= 0.02) break;
      await this.pause(now() + left + (joined ? 0.4 : 0));
    }
    if (this.watched && now() - t0 > long * 0.8) {
      const q = v.getVideoPlaybackQuality();
      const lost = q.droppedVideoFrames - before.droppedVideoFrames;
      this.behind = lost > r.clip.n * 0.3 ? this.behind + 1 : 0;
      if (this.behind > 2) {
        this.behind = 0;
        this.on.slow?.();
      }
    } // it has skipped many pictures several times
    if (joined) this.halt = setTimeout(() => this.settleDown(), REST * 1000);
  }
  left() {
    const f = this.front;
    return f.clip.n / f.clip.fps - f.v.currentTime;
  }
  stop() {
    clearTimeout(this.halt);
  }
  /** The dog has held still for a while: its picture stays, and what plays the videos gives back its memory. */
  settleDown() {
    const f = this.front;
    const { v } = f;
    if (!v.videoWidth || !this.card.hidden || this.playing) return;
    this.card.width = v.videoWidth;
    this.card.height = v.videoHeight;
    this.card.getContext('2d').drawImage(v, 0, 0);
    this.card.clip = f.clip;
    this.card.hidden = false;
    this.lay();
    for (const r of this.reels) this.empty(r);
  }

  /** The camera goes along when the dog leaves the middle; it knows the way, so it starts a little early. */
  aims(clip, t) {
    if (clip.span) {
      const { span } = clip;
      const i = min(floor((t + 0.3) * 4) * 2, span.length - 2);
      const j = min(i + 2, span.length - 2);
      return (this.goal = aim(
        min(span[i], span[j]),
        max(span[i + 1], span[j + 1]),
        this.set.w / this.set.unit / 2,
        this.set.shift,
        this.goal,
        this.set.edge,
      ));
    }
    const { at } = clip;
    if (!at) return 0;
    const i = min((t + 0.4) * 4, at.length - 1);
    const a = floor(i);
    return this.set.follow(at[a] + ((at[a + 1] ?? at[a]) - at[a]) * (i - a));
  }
  /** The camera follows the dog through this clip, picture by picture. */
  track(r) {
    const { clip, v } = r;
    const turn = (this.tracked = {}); // a video keeps a call that was asked for in an earlier clip: that one is over then
    const moves = (clip.span?.length ?? 0) > 2 || !!clip.at || !!clip.tops;
    const deep = lowOf(r.name);
    let t0 = null;
    this.set.travel(moves);
    const step = (_, m) => {
      if (this.tracked !== turn || this.over) return;
      const t = m ? m.mediaTime : v.currentTime;
      const dt = t0 === null ? 0.04 : min(abs(t - t0), 0.2);
      const to = this.aims(clip, t);
      const pan = ease(this.set.pan, to, dt, 6);
      const low = ease(this.set.low, deep, dt, 3);
      const up = this.still.matches ? 0 : upOf(clip, t, this.set.above, this.set.up, dt);
      t0 = t;
      if (pan !== this.set.pan || low !== this.set.low || up !== this.set.up) {
        this.set.move(pan, low, up);
      }
      if (moves || pan !== to || low !== deep || up) v.requestVideoFrameCallback(step);
    };
    step();
  }

  // ---- where the pictures go
  place(r) {
    if (r.clip) this.set.put(r.v, r.clip.box);
  }
  lay() {
    this.goal = null;
    for (const r of this.reels) this.place(r);
    if (this.card.clip) this.set.put(this.card, this.card.clip.box);
    if (this.front?.clip && this.now) {
      this.set.move(this.aims(this.front.clip, this.front.v.currentTime || 0));
    }
  }
  get seenNow() {
    return this.card.hidden
      ? {
          e: this.front.v,
          w: this.front.v.videoWidth,
          h: this.front.v.videoHeight,
          clip: this.front.clip,
        }
      : { e: this.card, w: this.card.width, h: this.card.height, clip: this.card.clip };
  } // what the picture is on, a video or a card
  photo() {
    const { e, clip } = this.seenNow;
    return this.set.photo(e, clip.box);
  }
  hit(e) {
    if (!this.front) return false;
    const { e: from, w, h } = this.seenNow;
    const r = from.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    if (x < 0 || y < 0 || x >= 1 || y >= 1) return false;
    const g = this.eye;
    g.clearRect(0, 0, 1, 1);
    g.drawImage(from, x * w, y * h, 1, 1, 0, 0, 1, 1);
    return g.getImageData(0, 0, 1, 1).data[3] > 215;
  } // the dog itself, not its shadow
  curtain() {
    if (!this.now || !this.front) return null;
    const { e, clip } = this.seenNow;
    return curtain(this.set.scene, (g, k, x) => this.set.picture(g, k, x, 0, e, clip.box));
  }
  setQuality() {
    return false;
  }
  /** The face at the start of the film of its standing about, for the list of dogs. */
  async portrait(px = 160) {
    const { film } = this.now;
    const { box } = film.clips.stand;
    const v = document.createElement('video');
    v.muted = true;
    v.src = await film.url('stand');
    const comes = (event) =>
      new Promise((ok, no) => {
        v[event] = ok;
        v.onerror = () => no(Error('no portrait'));
      });
    await comes('onloadeddata');
    const sought = comes('onseeked');
    v.currentTime = 0.05; // a film that never moved has no picture to copy yet
    await sought;
    const [x, y, reach] = film.about.face;
    return this.set.portrait(v, box, [x, y], reach, px);
  }
  remove() {
    this.stop();
    this.end();
    for (const r of this.reels) this.empty(r);
    if (this.now) this.now.film.free();
    this.set.remove();
  }
}

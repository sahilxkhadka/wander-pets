// One of the workers that paint a home-made dog. studio.js tells it what to do, one thing after the other.
import { cameraIn } from '../clips.js';
import { files } from '../painter/files.js';
import { Films, PixelClip, SHADOWS } from '../painter/films.js';
import { Painter } from '../painter/painter.js';
import { POINTS } from '../painter/small.js';
import { asText, fromText, palette } from '../painter/shrink.js';
import { squeeze } from '../painter/pack.js';
import { lookOf } from '../painter/own.js';
import { keepClip, openNews } from '../shelf.js';
import { Recording } from './record.js';

const HAIRS = 80000;
let films;
let news;

const DO = {
  /** Gets the dog ready, and says what there is to know about it. */
  async begin({ dog }) {
    const painter = await Painter.load(...(await files()));
    films = new Films(painter.dog(dog, { hairs: HAIRS }), dog.place);
    news = openNews();
    const points = (films.over / 2) * POINTS;
    const about = { ...cameraIn(dog.place), face: films.face(), points, joined: true };
    return { about, ...SHADOWS };
  },

  /** Pixels of all its colours, or a part of them, one after the other: many small arrays would take long to send. */
  samples: ({ part, parts }) => Float32Array.from(films.samples(part, parts).flat()),

  /** The few colours of the small pictures. */
  colours({ dog, samples }) {
    const all = samples.flatMap((some) =>
      Array.from({ length: some.length / 3 }, (_, i) => [...some.subarray(i * 3, i * 3 + 3)]),
    );
    return asText(palette(all, lookOf(dog).collar));
  },

  /** Paints a clip for both looks, or only in small pixels, and puts it on the shelf. */
  async clip({ key, name, colours, withFilm }) {
    const plan = films.plan(name);
    const pixels = new PixelClip(films, plan, fromText(colours));
    let film = null;
    for (let i = 0; i < plan.n; i++) {
      const isSmall = i % plan.step === 0;
      if (withFilm || isSmall) {
        const picture = films.paint(plan, i);
        if (isSmall) pixels.add(picture);
        if (withFilm) {
          const [w, h] = [plan.W, plan.H].map((v) => (v * films.over) / 2);
          film ??= new Recording(w, h, plan.fps);
          await film.add(films.film(picture));
        }
      }
      postMessage({ painted: (i + 1) / plan.n });
    }
    const { about, bytes } = pixels.done();
    const made = { pixel: new Blob([await squeeze(bytes)]) };
    const abouts = { pixel: about };
    if (film) {
      made.film = await film.done();
      abouts.film = { n: plan.n, fps: plan.fps, box: plan.box, ...pixels.common() };
    }
    await keepClip(key, name, made, abouts);
    news.postMessage({ key, clip: name });
  },
};

self.addEventListener('message', async ({ data: { what, ...more } }) => {
  try {
    postMessage({ done: await DO[what](more) });
  } catch (error) {
    console.error('Wander Pets:', error);
    postMessage({ error: String(error?.message ?? error) });
  }
});

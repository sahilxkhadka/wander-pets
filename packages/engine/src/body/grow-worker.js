// Grows dogs away from the page, because that takes a while. Every message holds a job, and the answer the same one.
import { build, sketch } from './grow.js';

/** The memory of all lists of numbers in a grown dog: it is handed over instead of copied. */
const memoryOf = ({ nose, skin, fur, collar }) =>
  [nose, skin, fur, collar ?? {}]
    .flatMap(Object.values)
    .filter(ArrayBuffer.isView)
    .map(({ buffer }) => buffer);

self.onmessage = ({ data: { job, dog, count, thick, rough, sketch: isSketch } }) => {
  try {
    if (isSketch) {
      self.postMessage({ job, r: sketch(dog) });
    } else {
      const r = build(dog, count, thick, rough);
      self.postMessage({ job, r }, memoryOf(r));
    }
  } catch (error) {
    self.postMessage({ job, error: String(error?.stack ?? error) });
  }
};

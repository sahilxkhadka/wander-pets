// The painter as a worker: it gets wishes, see Stills.paint(), and answers each with a picture.
import { Painter } from './painter.js';
import { Stills } from './stills.js';

/** load: brings the bytes of fur.wasm and of dog_skin.skn, once. */
export function serve(load) {
  let stills;
  self.addEventListener('message', async ({ data: { id, wish } }) => {
    if (!wish) return;
    try {
      stills ??= load()
        .then((files) => Painter.load(...files))
        .then((painter) => new Stills(painter));
      const picture = (await stills).paint(wish);
      self.postMessage({ id, picture }, [picture.data.buffer]);
    } catch (error) {
      self.postMessage({ id, error: String(error) });
    }
  });
}

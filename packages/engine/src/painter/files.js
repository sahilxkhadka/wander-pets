// The two files that the painter needs, for a worker of a web page.
const FILES = [
  new URL('./fur.wasm', import.meta.url),
  new URL('../../model/dog_skin.skn', import.meta.url),
];

/** The bytes of fur.wasm and of dog_skin.skn, for Painter.load(). */
export const files = () =>
  Promise.all(
    FILES.map(async (url) => {
      const response = await fetch(url);
      if (!response.ok) throw Error(`${url}: ${response.status}`);
      return response.arrayBuffer();
    }),
  );

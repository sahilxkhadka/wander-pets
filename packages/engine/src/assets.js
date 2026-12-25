// Where the films, the pixel pictures and the pictures of the places are. They are too large for the code itself, so they
// come from the package @wander-pets/assets and stand somewhere on the server.
let base = '/wander-pets/';

/** Tell the engine where the assets are: a path on this server or a full address. Once per page, before the first dog. */
export function configure({ assets }) {
  if (assets) base = assets.endsWith('/') ? assets : `${assets}/`;
}

export const asset = (path) => base + path;

/** The full address of the folder, for a worker: that one does not know the page it belongs to. */
export const assetBase = () => new URL(base, document.baseURI).href;

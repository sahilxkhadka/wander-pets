// What every icon and logo of the repository looks like, from the outlines in packages/ui/src/mark.js.
import sharp from 'sharp';
import { BODY, BODY_SMALL, EAR, LETTERS, LOGO_BOX } from '../../packages/ui/src/mark.js';

const [leaf, ink, ear, paper] = ['#93c274', '#14231a', '#c4673f', '#f6f1e6'];

const SIDE = 256;
const MIDDLE = [135.9, 128.5]; // of the mark, on its square
const svg = (box, what) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.join(' ')}">${what}</svg>\n`;
const shape = (d, colour) => `<path fill="${colour}" d="${d}"/>`;

/** The mark alone, or with the name behind it. */
const mark = (body, { own = body, isSmall = false } = {}) =>
  svg([0, 0, SIDE, SIDE], [shape(isSmall ? BODY_SMALL : BODY, body), shape(EAR, own)].join(''));
const logo = (body, own = body) =>
  svg(LOGO_BOX, [shape(BODY, body), shape(EAR, own), shape(LETTERS, body)].join(''));

/**
 * The mark on its tile. Small ones have less room around the mark, and more between ear and head.
 * @param {{ isSmall?: boolean, corner?: number, edge?: number }} [how] corner: how round the tile is; edge: nothing is
 *   painted in a frame so wide. Both in parts of the side.
 */
function tile({ isSmall = false, corner = 0.22, edge = 0 } = {}) {
  const side = SIDE * (1 - 2 * edge);
  const by = (isSmall ? 0.86 : 0.74) * (1 - 2 * edge);
  const at = SIDE * edge;
  const [x, y] = MIDDLE.map((v) => +(SIDE / 2 - v * by).toFixed(2));
  return svg(
    [0, 0, SIDE, SIDE],
    `<rect x="${at}" y="${at}" width="${side}" height="${side}" rx="${side * corner}" fill="${leaf}"/>` +
      `<g transform="translate(${x} ${y}) scale(${+by.toFixed(4)})">` +
      `${shape(isSmall ? BODY_SMALL : BODY, ink)}${shape(EAR, ear)}</g>`,
  );
}

const png = (picture, side) =>
  sharp(Buffer.from(picture), { density: Math.max(72, (72 * side) / SIDE) })
    .resize(side)
    .png({ compressionLevel: 9 })
    .toBuffer();

/** Every file, from the root of the repository. */
export async function files() {
  const small = tile({ isSmall: true });
  const chrome = (side, picture) => [`extensions/chrome/icons/${side}.png`, png(picture, side)];
  return Object.fromEntries(
    await Promise.all(
      [
        ['brand/mark.svg', mark(ink, { own: ear })],
        ['brand/mark-black.svg', mark('#000')],
        ['brand/mark-white.svg', mark('#fff')],
        ['brand/logo.svg', logo(ink, ear)],
        ['brand/logo-night.svg', logo(paper, ear)],
        ['brand/logo-black.svg', logo('#000')],
        ['brand/logo-white.svg', logo('#fff')],
        ['brand/icon.svg', tile()],
        ['brand/icon-small.svg', small],
        ['brand/icon-512.png', png(tile(), 512)],
        ['apps/web/src/images/icon.svg', small],
        ['apps/web/src/images/icon-180.png', png(tile({ corner: 0 }), 180)], // phones round it themselves
        chrome(16, small),
        chrome(32, small),
        chrome(48, tile()),
        chrome(128, tile({ edge: 0.125 })), // the Chrome Web Store asks for this empty frame
        ['extensions/vscode/images/icon.png', png(tile(), 256)],
        ['extensions/vscode/media/mark.svg', mark('currentColor', { isSmall: true })],
      ].map(async ([name, what]) => [name, await what]),
    ),
  );
}

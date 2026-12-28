// The sixteen tricks as small pictures of the dog itself, for the buttons: <dog>-tricks.webp, four rows of four.
import { join } from 'node:path';
import { TRICKS } from '@wander-pets/engine';
import { LIGHT, camera } from '@wander-pets/engine/painter';
import sharp from 'sharp';
import { filmsOf } from './dogs.js';
import { ASSETS } from './paths.js';

// Where a trick can be recognised best. Clip, how far into it (0 to 1), and seen from which side (0: from the front, 90: from
// the right).
const MOMENTS = {
  wag: ['wag', 0.33, 38],
  sit: ['sit', 0.6, 35],
  wave: ['wave', 0.55, 62],
  spin: ['spin', 0.37, 15],
  five: ['five', 0.44, 90],
  down: ['down', 0.44, 50],
  roll: ['roll', 0.155, 40],
  dead: ['dead', 0.44, 12],
  belly: ['belly', 0.44, 60],
  beg: ['beg', 0.55, 50],
  bow: ['bow', 0.44, 72],
  jump: ['jump', 0.43, 80],
  tilt: ['tilt', 0.22, 35],
  shake: ['shake', 0.33, 15],
  walk: ['walk', 0.15, 60],
  run: ['run', 0.172, 78],
};
const CELL = { width: 228, height: 186 }; // twice as fine as the largest buttons show it
const [ACROSS, EDGE] = [4, 4];
const FEET = 8; // so far from the lower edge, for the shadow
const SIDE = 900; // so large is the paper on which a pose is painted
const FINER = 2;
const POINTS = 400; // to the unit, on that paper
const SMALLER = 0.54; // from there to the button, unless a pose is too long for it
const HIGH = 24; // so high above its shadow is a dog that jumps

/** The soft shadow below a dog that is so wide. One that jumps has a smaller one. */
function shadow(wide) {
  const { width: w, height: h } = CELL;
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><filter id="soft" x="-50%" y="-200%" width="200%" height="500%"><feGaussianBlur stdDeviation="7 2.4"/></filter><ellipse cx="${w / 2}" cy="${h - 9}" rx="${wide / 2}" ry="5" opacity=".2" filter="url(#soft)"/></svg>`,
  );
}

/** Where something was painted: left, top, width, height. */
function painted(data, side) {
  let [x0, y0, x1, y1] = [side, side, 0, 0];
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 24) continue;
    const at = (i - 3) / 4;
    const [x, y] = [at % side, Math.floor(at / side)];
    [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
  }
  return { left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 };
}

async function pose(dog, [clip, when, side], lift) {
  const show = await filmsOf(dog);
  const { about, rows } = show.stage.clip(clip);
  const i = Math.round(when * (rows.length - 1));
  const { pose, controls, things } = show.moment(clip, i, about);
  const middle = pose.eyes[0].map((v, k) => (v + pose.eyes[1][k]) / 2);
  const all = SIDE * FINER;
  const cam = camera(side, 8, 800, [middle[0], 27, middle[2]], (POINTS * FINER * 800) / 100, all, all, all * 0.6, all * 0.55); // prettier-ignore
  show.dog.paint(cam, pose, controls, { lit: LIGHT, sky: show.sky, things });
  const data = show.dog.fur.frame(cam, FINER, new Float32Array(SIDE * SIDE), [0, 0, 0]).slice();
  const box = painted(data, SIDE);
  const scale = Math.min(
    SMALLER,
    (CELL.width - 2 * EDGE) / box.width,
    (CELL.height - EDGE - FEET - lift) / box.height,
  );
  const [width, height] = [box.width, box.height].map((v) => Math.round(v * scale));
  const input = await sharp(data, { raw: { width: SIDE, height: SIDE, channels: 4 } })
    .extract(box)
    .resize(width, height, { fit: 'fill' })
    .png()
    .toBuffer();
  return { input, width, height };
}

export async function poses({ dog, folder = join(ASSETS, 'img') }) {
  const sheet = [];
  for (const [n, [id]] of TRICKS.entries()) {
    const lift = id === 'jump' ? HIGH : 0;
    const { input, width, height } = await pose(dog, MOMENTS[id], lift);
    const [column, row] = [n % ACROSS, Math.floor(n / ACROSS)];
    const [left, top] = [column * CELL.width, row * CELL.height];
    sheet.push({ input: shadow(lift ? width * 0.6 : width * 0.94), left, top });
    sheet.push({
      input,
      left: left + Math.round((CELL.width - width) / 2),
      top: top + CELL.height - FEET - lift - height,
    });
  }
  const rows = Math.ceil(TRICKS.length / ACROSS);
  const all = { width: CELL.width * ACROSS, height: CELL.height * rows, channels: 4 };
  await sharp({ create: { ...all, background: '#0000' } })
    .composite(sheet)
    .webp({ quality: 80, alphaQuality: 80, effort: 6 })
    .toFile(join(folder, `${dog}-tricks.webp`));
  return `${dog}: tricks`;
}

// Clips as rows of pictures, to see whether a dog looks right.
import { LIGHT, camera } from '@wander-pets/engine/painter';
import sharp from 'sharp';
import { filmsOf, stripsOf } from './dogs.js';

const FINER = 2;
const PAPER = '#e9e6e0';

/** strips: the clips and the camera of VS Code; per: pictures in a row; width: of one picture; side: from which side, in
 * degrees (0: from the front, 90: from the right); to: the file; done(line): what is in a row. */
export async function look(dog, clips, { strips, per, width, side, to, done }) {
  const show = await (strips ? stripsOf : filmsOf)(dog);
  const { lit, sky } = strips ? { lit: LIGHT, sky: show.sky } : show.place;
  const [az, el, far] = strips ? show.eye : show.place.eye;
  const height = Math.round(width * 1.2);
  const [W, H] = [width * FINER, height * FINER];
  const points = (W / 100) * far; // a picture is one metre wide
  const cam = camera(side ?? az, el, far, [0, 27, 0], points, W, H, W / 2, H - W * 0.4);
  const nothing = new Float32Array(width * height); // no shadow on the ground
  const sheet = [];
  for (const [top, name] of clips.entries()) {
    const { about, rows } = show.stage.clip(name);
    const which = Array.from({ length: per }, (_, i) =>
      Math.round((i / Math.max(per - 1, 1)) * (rows.length - 1)),
    );
    for (const [left, i] of which.entries()) {
      const { pose, controls, things } = show.moment(name, i, about);
      show.dog.paint(cam, pose, controls, { lit, sky, things });
      const data = show.dog.fur.frame(cam, FINER, nothing, [0, 0, 0]).slice();
      const raw = { width, height, channels: 4 };
      sheet.push({ input: data, raw, left: left * width, top: top * height });
    }
    done(`${name}: pictures ${which.join(', ')} of ${rows.length}`);
  }
  const all = { width: width * per, height: height * clips.length, channels: 3 };
  await sharp({ create: { ...all, background: PAPER } })
    .composite(sheet)
    .png()
    .toFile(to);
  done(to);
}

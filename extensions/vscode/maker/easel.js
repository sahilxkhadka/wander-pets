// The painter behind this page, and how its pictures come onto it.
import { Easel } from '@wander-pets/engine/painter';

const { worker: code, fur, model } = document.body.dataset;
const bytes = async (address) => (await fetch(address)).arrayBuffer();
let easel;

/** Starts the painter. Its worker has to come from the page itself: VS Code allows no other. */
async function setUp() {
  const [script, ...files] = await Promise.all([code, fur, model].map(bytes));
  const address = URL.createObjectURL(new Blob([script], { type: 'text/javascript' }));
  const worker = new Worker(address);
  URL.revokeObjectURL(address);
  worker.postMessage({ files }, files);
  return new Easel(worker);
}

/** Paints a dog on a plain ground, see Stills.paint() and Easel.paint() in the engine. */
export async function paint(wish, how) {
  easel ??= setUp();
  return (await easel).paint({ place: 'room', ...wish }, how);
}

/** Draws a painted picture where it belongs. window: the part of the place to show, in the units of the picture: left, top,
 * width and height. */
export function draw(canvas, { data, width, height, box }, window = box) {
  const [left, top, wide, high] = window;
  const by = width / box[2]; // points to a unit
  canvas.width = Math.round(wide * by);
  canvas.height = Math.round(high * by);
  canvas
    .getContext('2d')
    .putImageData(
      new ImageData(data, width, height),
      Math.round((box[0] - left) * by),
      Math.round((top - box[1]) * by),
    );
}

/** The face of a dog for a list, as an address with a small picture in it. */
export async function portrait(dog) {
  const picture = await paint({ dog, face: 1, points: 400, quick: true }, { hasTime: true });
  const canvas = document.createElement('canvas');
  draw(canvas, picture);
  const brush = canvas.getContext('2d');
  brush.globalCompositeOperation = 'destination-over';
  brush.fillStyle = '#dcdfdb';
  brush.fillRect(0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/webp', 0.85);
}

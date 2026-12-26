// Where the pictures of a dog come from: from the package for the five, or from the shelf for a home-made dog, as far as it
// has been painted on this computer.
import { asset } from './assets.js';
import { fiveOf } from './dogs/own.js';
import { VideoPlayer } from './player/video.js';
import { clipOf, reelKey, reelOf } from './shelf.js';

const lists = new Map(); // what the package contains, by the look and the dog

/** What there is to know about the clips of one of the five in a look, film or pixel. */
function listOf(look, id) {
  const path = `${look}/${id}`;
  if (!lists.has(path)) {
    const list = fetch(asset(`${path}.json`)).then((answer) => {
      if (!answer.ok) throw Error(`${path}.json: ${answer.status}`);
      return answer.json();
    });
    list.catch(() => lists.delete(path));
    lists.set(path, list);
  }
  return lists.get(path);
}

const there = (look, id) =>
  listOf(look, id).then(
    () => true,
    () => false,
  );

/** Are there pictures of this dog in a look, film or pixel, at least of its standing about? */
export async function isPainted(dog, look) {
  const five = fiveOf(dog);
  if (!five) return !!(await reelOf(reelKey(dog)))?.[look].stand;
  return there(look, five);
}

/** What is painted of a home-made dog, for one look. It may become more while it is shown: then renew() finds it. */
async function fromShelf(dog, look) {
  const key = reelKey(dog);
  const reel = await reelOf(key);
  if (!reel?.[look].stand) throw Error('This dog is not painted yet.');
  return {
    ...reel,
    clips: reel[look],
    async renew() {
      this.clips = (await reelOf(key))?.[look] ?? this.clips;
    },
    async file(name) {
      const file = (await clipOf(key, name))?.[look];
      if (!file) throw Error(`${name} is not painted yet.`);
      return file;
    },
  };
}

/** The films of a dog: what there is to know about them, and url(name) for each of them. cutout: without its place. At home
 * grass and leaves cover a part of the paws, so there are other films for that; if a page has left them out, those from home
 * have to do. */
export async function filmOf(dog, { cutout = false } = {}) {
  const five = fiveOf(dog);
  if (five) {
    const folder = cutout && (await there('cutout', five)) ? 'cutout' : 'film';
    const list = await listOf(folder, five);
    return {
      ...list,
      key: five,
      url: async (name) => asset(`${folder}/${five}/${name}.webm`),
      free() {},
    };
  }
  const own = await fromShelf(dog, 'film');
  const urls = new Map();
  return Object.assign(own, {
    async url(name) {
      if (!urls.has(name)) urls.set(name, URL.createObjectURL(await own.file(name)));
      return urls.get(name);
    },
    free() {
      for (const url of urls.values()) URL.revokeObjectURL(url);
      urls.clear();
    },
  });
}

/** The small pictures of a dog: what there is to know about them, their colours, and bytes(name) for each clip. */
export async function pixelsOf(dog) {
  const five = fiveOf(dog);
  const unpack = (stream) =>
    new Response(stream.pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();
  if (five) {
    const list = await listOf('pixel', five);
    const file = async (name) => (await fetch(asset(`pixel/${five}/${name}.bin`))).body;
    return { ...list, key: five, bytes: async (name) => unpack(await file(name)) };
  }
  const own = await fromShelf(dog, 'pixel');
  return Object.assign(own, { bytes: async (name) => unpack((await own.file(name)).stream()) });
}

let found;

/** Can films that one can see through be played this way here? The left half of a tiny one is solid, the right half empty. */
async function works(Player) {
  const player = new Player();
  const test = async () => {
    await player.open(asset('film/see-through.webm'));
    await player.play(); // some people allow no video to start by itself
    player.pause();
    await player.seek(0.2);
    const canvas = Object.assign(document.createElement('canvas'), { width: 16, height: 16 });
    const brush = canvas.getContext('2d', { willReadFrequently: true });
    brush.drawImage(player.element, 0, 0);
    const isSolid = (x) => brush.getImageData(x, 8, 1, 1).data[3] > 127;
    return isSolid(3) && !isSolid(12);
  };
  const tooLate = new Promise((ok) => setTimeout(ok, 6000, false)); // a computer that is very busy takes a while
  try {
    return await Promise.race([test(), tooLate]);
  } catch {
    return false;
  } finally {
    player.shut();
  }
}

/** What plays films that one can see through in this browser: a class of player/, or null if nothing does. */
export function playerHere() {
  found ??= (async () => {
    const ways = [
      async () => VideoPlayer,
      async () => (await import('./player/canvas.js')).CanvasPlayer,
    ];
    // Apple's browsers show such a video in front of black, and an iPhone that saves power takes seconds to say so
    if (navigator.vendor?.startsWith('Apple')) ways.reverse();
    for (const load of ways) {
      const Player = await load();
      if (await works(Player)) return Player;
    }
    return null;
  })();
  return found;
}

/** Can this browser play films that one can see through? */
export const canPlay = async () => (await playerHere()) !== null;

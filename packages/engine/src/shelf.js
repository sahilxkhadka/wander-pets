// The browser's own database keeps what takes long to make: dogs that have been grown, and the painted clips of home-made
// dogs.
import { PICTURES } from './clips.js';
import { PAPER } from './dogs/names.js';
import { lookKey } from './dogs/own.js';

const VERSION = 6; // raise it when something here has to be made again
const OLDEST = 3; // whatever is from before that version is thrown away
// The clips that home-made dogs do differently since a version, and learn once more.
const NEW_CLIPS = {
  4: ['spin'],
  5: [
    'stand-sit',
    'sit-stand',
    'down',
    'sit-down',
    'down-sit',
    'wave',
    'five',
    'jump',
    'shake',
    'bow',
    'beg',
    'sleep',
    'down-sleep',
    'sleep-down',
    'roll',
    'walk',
    'run',
    'belly',
    'dead',
    'calm',
  ],
  6: ['run'],
};
const MOST_DOGS = 7;
const MOST_REELS = 12;

let opened = null;

function open() {
  opened ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('wander-pets', VERSION);
    request.onupgradeneeded = ({ oldVersion }) => {
      const db = request.result;
      if (oldVersion >= OLDEST) {
        unlearn(request.transaction, oldVersion);
        return;
      }
      for (const name of [...db.objectStoreNames]) db.deleteObjectStore(name);
      db.createObjectStore('grown', { keyPath: 'key' }).createIndex('used', 'used');
      db.createObjectStore('reels', { keyPath: 'key' });
      db.createObjectStore('clips', { keyPath: ['reel', 'name'] });
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        opened = null;
      };
      resolve(db);
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(Error('blocked'));
  }).catch((error) => {
    opened = null;
    throw error;
  });
  return opened;
}

/** Takes the clips out of all reels that have changed since a version. The painter sees that they are missing. */
function unlearn(transaction, version) {
  const names = Object.keys(NEW_CLIPS).flatMap((since) =>
    since > version ? NEW_CLIPS[since] : [],
  );
  const clips = transaction.objectStore('clips');
  transaction.objectStore('reels').openCursor().onsuccess = ({ target: { result: at } }) => {
    if (!at) return;
    const reel = at.value;
    for (const name of names) {
      delete reel.film[name];
      delete reel.pixel[name];
      clips.delete([reel.key, name]);
    }
    at.update(reel);
    at.continue();
  };
}

const done = (request) =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

/** When everything of a transaction is really on the disk. */
const kept = (transaction) =>
  new Promise((resolve, reject) => {
    transaction.oncomplete = resolve;
    transaction.onabort = () => reject(transaction.error ?? Error('nothing was kept'));
  });

const store = async (name, mode = 'readwrite') =>
  (await open()).transaction(name, mode).objectStore(name);

/** Reads something. Without a database, for example in a private window, nothing is there. */
async function look(name, read, otherwise) {
  try {
    return (await done(read(await store(name, 'readonly')))) ?? otherwise;
  } catch {
    return otherwise;
  }
}

/** A dog that was grown before, or null. */
export async function fetchKept(key) {
  try {
    const grown = await store('grown');
    const row = await done(grown.get(key));
    if (!row) return null;
    row.used = Date.now();
    grown.put(row);
    return row.dog;
  } catch {
    return null;
  }
}

/** Keeps a grown dog. There is room for a few, and the one not used for longest goes first. */
export async function keep(key, dog) {
  try {
    const grown = await store('grown');
    await done(grown.put({ key, dog, used: Date.now() }));
    const keys = await done(grown.index('used').getAllKeys());
    for (const old of keys.slice(0, Math.max(0, keys.length - MOST_DOGS))) grown.delete(old);
  } catch (error) {
    console.warn('Wander Pets: could not keep the dog', error);
  }
}

// ---- Reels: what is painted of a home-made dog. A reel says what there is to know about its clips; the clips themselves
// are kept one by one, so that painting can stop and go on later.

/** The name a reel is kept under: two dogs with the same look in the same place share it. */
export const reelKey = (dog) => `${lookKey(dog)}|${dog.place}`;

const clipsOf = (reel) => IDBKeyRange.bound([reel], [reel, []]);

/** What is painted of a dog so far, or null. film and pixel hold what there is to know about each clip, by its name. */
export const reelOf = (key) => look('reels', (reels) => reels.get(key), null);

/** A painted clip: { film: a Blob with the video, pixel: a Blob with small pictures, as the files in pixel/ }. */
export const clipOf = (reel, name) => look('clips', (clips) => clips.get([reel, name]), null);

/** Keeps a new reel. There is room for some, and the one not used for longest goes first. */
export async function keepReel(reel) {
  await done((await store('reels')).put({ ...reel, used: Date.now() }));
  const all = await look('reels', (reels) => reels.getAll(), []);
  all.sort((a, b) => b.used - a.used);
  for (const { key } of all.slice(MOST_REELS)) await dropReel(key);
}

/**
 * Adds a clip to a reel, and waits until it is there: the worker that made it may be gone a moment later.
 * @param {string} key of the reel
 * @param {string} name of the clip
 * @param {{ film?: Blob, pixel?: Blob }} files
 * @param {{ film?: object, pixel?: object }} about what there is to know about each of them
 */
export async function keepClip(key, name, files, about) {
  const both = (await open()).transaction(['reels', 'clips'], 'readwrite');
  const isKept = kept(both);
  const [reels, clips] = ['reels', 'clips'].map((which) => both.objectStore(which));
  const reel = await done(reels.get(key));
  if (!reel) throw Error('This dog has been thrown away meanwhile.');
  const old = await done(clips.get([key, name]));
  for (const kind in about) reel[kind][name] = about[kind];
  clips.put({ ...old, ...files, reel: key, name });
  reels.put({ ...reel, used: Date.now() });
  await isKept;
}

/** How much of a dog is painted, from 0 to 1. kinds: what counts, film or pixel or both. */
export function shareOf(reel, kinds) {
  let [there, all] = [0, 0];
  for (const [name, pictures] of Object.entries(PICTURES)) {
    all += pictures;
    if (kinds.every((kind) => reel?.[kind][name])) there += pictures;
  }
  return there / all;
}

async function dropReel(key) {
  try {
    await done((await store('clips')).delete(clipsOf(key)));
    await done((await store('reels')).delete(key));
  } catch {
    // it was not there
  }
}

/** Throws away what was painted of all home-made dogs but these. */
export async function keepOnly(dogs) {
  const wanted = new Set(dogs.flatMap((dog) => [reelKey(dog), reelKey({ ...dog, place: PAPER })]));
  for (const key of await look('reels', (reels) => reels.getAllKeys(), [])) {
    if (!wanted.has(key)) await dropReel(key);
  }
}

/** Throws everything away that was made on this computer. */
export async function forget() {
  await keepOnly([]);
  try {
    await done((await store('grown')).clear());
  } catch {
    // nothing was kept
  }
}

/** While a dog is being painted, every window that shows it hears how far it is, see Studio. */
export const openNews = () => new BroadcastChannel('wander-pets');

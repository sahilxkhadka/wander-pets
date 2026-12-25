// What the extension remembers belongs to the background worker. The panel asks it for changes and shows what comes back.
import { useSyncExternalStore } from 'react';
import { upgrade } from '../rules.js';
import { toast } from './toast.js';

let saved = { state: upgrade(null), faces: {} };
let lastText = '';
const listeners = new Set();

function change(part) {
  saved = { ...saved, ...part };
  for (const listener of listeners) listener();
}

/** Every change arrives twice: as the answer to send(), and as news from the storage. */
function takeState(raw) {
  const text = JSON.stringify(raw);
  if (text === lastText) return;
  lastText = text;
  change({ state: upgrade(raw) });
}

export async function load() {
  const { state, faces = {} } = await chrome.storage.local.get(['state', 'faces']);
  saved = { state: upgrade(state), faces };
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes.faces) change({ faces: changes.faces.newValue ?? {} });
    if (changes.state?.newValue) takeState(changes.state.newValue);
  });
}

/** What is saved now, outside of a component. */
export const now = () => saved;

/** What is saved, for a component that follows it. */
export const useSaved = () =>
  useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, now);

/**
 * Ask for a change. The actions are in rules.js.
 * @returns {Promise<object | null>} the new state, or null if it did not work
 */
export async function send(action) {
  try {
    const answer = await chrome.runtime.sendMessage(action);
    if (!answer?.state) throw Error(answer?.error ?? 'no answer');
    takeState(answer.state);
    return saved.state;
  } catch (error) {
    console.error('Wander Pets:', error);
    toast('That did not work. Close the panel and open it again.');
    return null;
  }
}

/** Keep the portrait of a home-made dog, or with null throw it away. Those of dogs that are gone go as well. */
export async function keepFace(id, face) {
  const known = { ...saved.faces, [id]: face };
  const kept = saved.state.own.map((dog) => [dog.id, known[dog.id]]).filter(([, f]) => f);
  const faces = Object.fromEntries(kept);
  change({ faces });
  await chrome.storage.local.set({ faces });
}

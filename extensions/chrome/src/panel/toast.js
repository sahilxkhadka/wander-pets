// Short news at the bottom of the panel. Can be called from anywhere; <Toast /> shows them.
import { useSyncExternalStore } from 'react';

let text = null;
let timer = 0;
const listeners = new Set();

function show(next) {
  text = next;
  for (const listener of listeners) listener();
}

export function toast(message, seconds = 3.5) {
  clearTimeout(timer);
  timer = setTimeout(() => show(null), seconds * 1000);
  show(message);
}

export const useToast = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => text,
  );

import { useEffect, useEffectEvent, useState } from 'react';

const read = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null; // nothing there, or storage is switched off
  }
};

/**
 * State that is still there on the next visit, and the same in every window.
 * @template T
 * @param {string} key
 * @param {(stored: unknown) => T} check gets what was stored, or null, and returns something that can be used
 * @returns {[T, (value: T | ((old: T) => T)) => void]}
 */
export function useStored(key, check) {
  const [value, setValue] = useState(() => check(read(key)));
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // then it is only forgotten
    }
  }, [key, value]);
  const readAgain = useEffectEvent(() => setValue(check(read(key))));
  useEffect(() => {
    const onStorage = (event) => {
      if (event.key === key) readAgain(); // another window has changed it
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [key]);
  return [value, setValue];
}

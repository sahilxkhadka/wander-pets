import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { recolour } from '../recolour.js';
import { useStored } from './useStored.js';

const NIGHT = '(prefers-color-scheme: dark)';
const isNight = () => matchMedia(NIGHT).matches;
const onSystem = (listener) => {
  const query = matchMedia(NIGHT);
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
};
const check = (stored) => (['light', 'dark'].includes(stored) ? stored : null);

/**
 * Light or dark: as the system has it, until somebody wants the other one. Whoever switches back follows the system again.
 * index.html reads what is kept here, too, before the page is painted for the first time.
 * @returns {['light' | 'dark', (scheme: 'light' | 'dark') => void]}
 */
export function useScheme() {
  const system = useSyncExternalStore(onSystem, isNight) ? 'dark' : 'light';
  const [chosen, setChosen] = useStored('wander-pets-scheme', check);

  useEffect(() => {
    recolour('scheme', chosen);
    // the bar of the browser on a phone
    for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
      meta.dataset.scheme ??= meta.media.includes('dark') ? 'dark' : 'light';
      const { scheme } = meta.dataset;
      meta.media = chosen
        ? chosen === scheme
          ? 'all'
          : 'not all'
        : `(prefers-color-scheme: ${scheme})`;
    }
  }, [chosen]);

  const choose = useCallback(
    (scheme) => setChosen(scheme === system ? null : scheme),
    [setChosen, system],
  );
  return [chosen ?? system, choose];
}

import { useEffect, useRef } from 'react';

const SIGNS = ['pointermove', 'pointerdown', 'keydown', 'wheel'];

/**
 * Calls back, at most once a second, when there is a sign of somebody at the page. A dog is lively then, and otherwise
 * moves only now and then.
 * @param {() => void} callback
 */
export function useVisitor(callback) {
  const latest = useRef(callback);
  useEffect(() => {
    latest.current = callback;
  });
  useEffect(() => {
    const options = { passive: true, capture: true };
    let last = -Infinity;
    const sign = () => {
      if (performance.now() - last < 1000) return;
      last = performance.now();
      latest.current();
    };
    for (const type of SIGNS) window.addEventListener(type, sign, options);
    window.addEventListener('focus', sign);
    return () => {
      for (const type of SIGNS) window.removeEventListener(type, sign, options);
      window.removeEventListener('focus', sign);
    };
  }, []);
}

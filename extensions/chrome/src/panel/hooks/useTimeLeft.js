import { useCallback, useSyncExternalStore } from 'react';
import { timeLeft } from '../../rules.js';

/**
 * The seconds that are left on the clock. Renders once a second while time is running and the panel can be seen, and
 * otherwise not at all.
 */
export function useTimeLeft(state) {
  const { phase, running } = state.timer;
  const isRunning = phase !== 'idle' && running;

  const subscribe = useCallback(
    (onChange) => {
      if (!isRunning) return () => {};
      let timer = 0;
      const beat = () => {
        clearTimeout(timer);
        if (document.hidden) return;
        onChange();
        const left = timeLeft(state, Date.now());
        timer = setTimeout(beat, left > 0 ? (left % 1000) + 20 : 500);
      };
      beat();
      document.addEventListener('visibilitychange', beat);
      return () => {
        clearTimeout(timer);
        document.removeEventListener('visibilitychange', beat);
      };
    },
    [state, isRunning],
  );
  return useSyncExternalStore(subscribe, () => Math.ceil(timeLeft(state, Date.now()) / 1000));
}

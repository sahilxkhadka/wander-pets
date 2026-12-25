import { useSyncExternalStore } from 'react';
import { dayKey } from '../../rules.js';

function subscribe(onChange) {
  let timer = 0;
  const waitForMidnight = () => {
    onChange();
    clearTimeout(timer);
    timer = setTimeout(waitForMidnight, new Date().setHours(24, 0, 1, 0) - Date.now());
  };
  waitForMidnight();
  document.addEventListener('visibilitychange', waitForMidnight); // the computer may have been asleep
  return () => {
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', waitForMidnight);
  };
}

/** Noon today, in milliseconds. It only changes when a new day begins. */
export function useToday() {
  const key = useSyncExternalStore(subscribe, () => dayKey(Date.now()));
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day, 12).getTime();
}

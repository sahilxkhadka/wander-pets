import { useEffect, useState } from 'react';

/**
 * For buttons that throw something away: the first press only asks, and the second one within four seconds does it.
 * @returns {[boolean, () => void]} whether it is asking, and what to call for a press
 */
export function useSure(action) {
  const [isAsking, setAsking] = useState(false);
  useEffect(() => {
    if (!isAsking) return;
    const timer = setTimeout(() => setAsking(false), 4000);
    return () => clearTimeout(timer);
  }, [isAsking]);
  const press = () => {
    setAsking(!isAsking);
    if (isAsking) action();
  };
  return [isAsking, press];
}

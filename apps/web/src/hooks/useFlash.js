import { useCallback, useEffect, useRef, useState } from 'react';

/** A text that goes away by itself. show(text) puts it up; every call counts, also with the same text. */
export function useFlash(ms) {
  const [flash, setFlash] = useState(null);
  const timer = useRef(0);
  const show = useCallback(
    (text) => {
      clearTimeout(timer.current);
      setFlash((old) => ({ text, turn: (old?.turn ?? 0) + 1 }));
      timer.current = setTimeout(() => setFlash(null), ms);
    },
    [ms],
  );
  useEffect(() => () => clearTimeout(timer.current), []);
  return [flash, show];
}

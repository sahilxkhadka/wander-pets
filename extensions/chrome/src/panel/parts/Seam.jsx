import { useEffect } from 'react';
import { clock } from '../../words.js';
import { useTimeLeft } from '../hooks/useTimeLeft.js';
import { send } from '../store.js';
import css from './Seam.module.css';

// The upper edge of the sheet is a line of hills, as on the badge of the Wander projects.
const HILLS =
  '0,11 5,5 9,9 15,2 21,10 25,6 32,11 38,3 43,8 47,5 55,12 61,5 66,9 73,2 79,10 84,6 91,11 96,4 100,8';

/** The seam between the picture and the sheet: a way over the hills that is walked while the time runs. It also keeps the title of the window. */
export function Seam({ state }) {
  const left = useTimeLeft(state);
  const { phase, running, total } = state.timer;
  const isIdle = phase === 'idle';
  const done = isIdle || !total ? 0 : Math.min(1, 1 - (left * 1000) / total);
  const title = isIdle
    ? 'Wander Pets'
    : `${clock(left * 1000)} ${phase === 'focus' ? 'focus' : 'break'}`;

  useEffect(() => {
    document.title = title;
  }, [title]);

  // The background worker rings the bell by itself. If it was held up, the panel reminds it.
  const isOver = !isIdle && running && left <= 0;
  useEffect(() => {
    if (!isOver) return;
    void send({ do: 'due' });
    const timer = setInterval(() => send({ do: 'due' }), 3000);
    return () => clearInterval(timer);
  }, [isOver]);

  return (
    <div className={css.seam} style={{ '--done': done }} aria-hidden="true">
      <svg viewBox="0 0 100 14" preserveAspectRatio="none">
        <polygon points={`${HILLS} 100,15 0,15`} />
        <polyline points={HILLS} />
      </svg>
      <svg viewBox="0 0 100 14" preserveAspectRatio="none">
        <polyline points={HILLS} />
      </svg>
      <i />
    </div>
  );
}

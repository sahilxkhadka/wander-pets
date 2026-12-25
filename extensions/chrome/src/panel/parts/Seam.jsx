import { useEffect } from 'react';
import { clock } from '../../words.js';
import { useTimeLeft } from '../hooks/useTimeLeft.js';
import { send } from '../store.js';
import css from './Seam.module.css';

/** The seam between the picture and the sheet: a line that grows while the time runs. It also keeps the title of the window. */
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
      <i />
    </div>
  );
}

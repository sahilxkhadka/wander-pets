import { useEffect, useRef } from 'react';
import { TRICKS } from '@wander-pets/react';
import { send } from '../store.js';
import { Icon } from './Icon.jsx';
import css from './Tricks.module.css';

/** The buttons on the picture: a treat, and the tricks. knows: those that the dog can do already, or null for all. */
export function Tricks({ treats, now, knows, onTrick }) {
  const list = useRef(null);
  const can = (trick) => !knows || knows.includes(trick);
  const about =
    (!can('treat') && 'Your dog has not learned to catch it yet') ||
    (!treats && 'Finish a focus round or a task to earn treats') ||
    'Give a treat';

  // A mouse wheel only turns one way, so it moves the row sideways. React cannot stop the page from scrolling for it.
  useEffect(() => {
    const row = list.current;
    const turn = (event) => {
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      row.scrollLeft += event.deltaY;
      event.preventDefault();
    };
    row.addEventListener('wheel', turn, { passive: false });
    return () => row.removeEventListener('wheel', turn);
  }, []);

  const giveTreat = async () => {
    if (await send({ do: 'treat' })) onTrick('treat', null);
  };

  return (
    <div className={css.bar}>
      <button
        type="button"
        className={`main ${css.treat}`}
        disabled={treats < 1 || !can('treat')}
        title={about}
        onClick={giveTreat}
      >
        <Icon name="bone" />
        Treat
        <b>{treats}</b>
      </button>
      <div ref={list} className={css.tricks} role="group" aria-label="Tricks">
        {TRICKS.map(([name, title]) => (
          <button
            key={name}
            type="button"
            className={name === now ? css.now : undefined}
            disabled={!can(name)}
            onClick={() => onTrick(name)}
          >
            {title}
          </button>
        ))}
      </div>
    </div>
  );
}

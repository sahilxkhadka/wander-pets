import { DOGS, TRICKS } from '@wander-pets/react';
import css from './Tricks.module.css';

/** All tricks as words to click. While the dog does one, the others step back. knows: which ones it can do, or null for all. */
export function Tricks({ dog, trick, knows, onTrick, children }) {
  const name = DOGS[dog] ?? dog.name;
  const isAtIt = TRICKS.some(([id]) => id === trick);
  return (
    <div className={css.tricks}>
      {children || (
        <p>
          Click a trick and {name} does it. Click {name} for a pat.
        </p>
      )}
      <div role="group" aria-label="Tricks" className={isAtIt ? css.busy : undefined}>
        {TRICKS.map(([id, title]) => (
          <button
            key={id}
            type="button"
            className={id === trick ? css.now : undefined}
            disabled={!!knows && !knows.includes(id)}
            onClick={() => onTrick(id)}
          >
            {title}
          </button>
        ))}
      </div>
    </div>
  );
}

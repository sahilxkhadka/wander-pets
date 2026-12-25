import { useState } from 'react';
import { DOGS } from '@wander-pets/react';
import bodhi from '../images/dogs/bodhi.webp';
import rusty from '../images/dogs/rusty.webp';
import shadow from '../images/dogs/shadow.webp';
import tiger from '../images/dogs/tiger.webp';
import toffee from '../images/dogs/toffee.webp';
import css from './Waiting.module.css';

const PICTURES = { shadow, bodhi, rusty, tiger, toffee };

/** The one that is called and the one that was in front, at the end of the row, swap places. */
const swap = (row, id) => row.with(row.indexOf(id), row.at(-1)).with(-1, id);

/** The dogs that are not in front. A click on one of them brings it there. */
export function Waiting({ chosen, isHome, onChoose }) {
  const [row, setRow] = useState(['bodhi', 'rusty', 'tiger', 'toffee', 'shadow']);
  const isOwn = !DOGS[chosen]; // then all five wait
  if (!isOwn && row.at(-1) !== chosen) setRow(swap(row, chosen));
  return (
    <div className={`${css.waiting} ${isOwn ? css.five : ''} ${isHome ? css.names : ''}`}>
      {!isHome && (
        <div aria-hidden="true">
          {row
            .filter((id) => id !== chosen)
            .map((id) => (
              <img key={id} src={PICTURES[id]} alt="" data-spot={row.indexOf(id)} />
            ))}
        </div>
      )}
      <fieldset aria-label="Dogs">
        {Object.entries(DOGS).map(([id, name]) => (
          <label
            key={id}
            className={id === chosen ? css.front : undefined}
            data-spot={row.indexOf(id)}
          >
            <input
              type="radio"
              name="dog"
              value={id}
              checked={id === chosen}
              onChange={() => onChoose(id)}
            />
            <span>{name}</span>
          </label>
        ))}
      </fieldset>
    </div>
  );
}

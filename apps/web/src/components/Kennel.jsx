import { DOGS, assetUrl } from '@wander-pets/react';
import { MOST_DOGS } from '../hooks/useKennel.js';
import { Icon } from './Icon.jsx';
import css from './Kennel.module.css';

/** The faces of all dogs, to pick one, and a place for a new one. */
export function Kennel({ kennel, onMake }) {
  const { own, faces, chosen, hasRoom, choose } = kennel;
  const dogs = [
    ...Object.entries(DOGS).map(([id, name]) => ({
      id,
      name,
      face: assetUrl(`img/${id}-face.webp`),
    })),
    ...own.map(({ id, name }) => ({ id, name, face: faces[id] })),
  ];
  return (
    <fieldset className={css.kennel}>
      <legend className="unseen">Choose a dog</legend>
      {dogs.map(({ id, name, face }) => (
        <label key={id}>
          <input
            type="radio"
            name="dog"
            value={id}
            checked={id === chosen}
            onChange={() => choose(id)}
          />
          {face ? (
            <img src={face} alt="" width="58" height="58" />
          ) : (
            <span className={css.letter} aria-hidden="true">
              {name.slice(0, 1).toUpperCase()}
            </span>
          )}
          <b>{name}</b>
        </label>
      ))}
      {hasRoom ? (
        <button type="button" onClick={onMake}>
          <span className={css.letter}>
            <Icon name="plus" />
          </span>
          <b>New dog</b>
        </button>
      ) : (
        <p>There is room for {MOST_DOGS} dogs of your own. Remove one before you bring another.</p>
      )}
    </fieldset>
  );
}

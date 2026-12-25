import { DOGS, assetUrl } from '@wander-pets/react';
import css from './Kennel.module.css';

/** The faces of all dogs, to pick one. */
export function Kennel({ own, faces, chosen, onChoose }) {
  const five = Object.entries(DOGS).map(([id, name]) => ({
    id,
    name,
    face: assetUrl(`img/${id}-face.webp`),
  }));
  const mine = own.map(({ id, name }) => ({ id, name, face: faces[id] }));
  return (
    <fieldset className={css.kennel}>
      <legend className="unseen">Choose a dog</legend>
      {[...five, ...mine].map(({ id, name, face }) => (
        <label key={id}>
          <input
            type="radio"
            name="dog"
            value={id}
            checked={id === chosen}
            onChange={() => onChoose(id)}
          />
          {face ? (
            <img src={face} alt="" width="58" height="58" />
          ) : (
            <span aria-hidden="true">{name.slice(0, 1).toUpperCase()}</span>
          )}
          <b>{name}</b>
        </label>
      ))}
    </fieldset>
  );
}

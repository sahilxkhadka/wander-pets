import { DOGS, assetUrl } from '@wander-pets/react';
import { Icon } from './Icon.jsx';
import css from './DogPicker.module.css';

const FIVE = Object.entries(DOGS).map(([id, name]) => ({ id, name }));

/** All dogs as portraits, to pick one. own: the home-made ones, faces: their portraits, onMake: brings a new one. */
export function DogPicker({ own, faces, chosen, onChoose, onMake }) {
  const dogs = [
    ...FIVE.map((dog) => ({ ...dog, face: assetUrl(`img/${dog.id}-face.webp`) })),
    ...own.map(({ id, name }) => ({ id, name, face: faces[id] })),
  ];
  return (
    <fieldset className={css.dogs}>
      <legend className="unseen">Choose a dog</legend>
      {dogs.map(({ id, name, face }) => (
        <label key={id}>
          <input
            type="radio"
            name="dog"
            value={id}
            checked={id === chosen}
            onChange={() => onChoose(id)}
          />
          <span className={css.photo}>
            {face ? (
              <img src={face} alt="" width="160" height="160" />
            ) : (
              <i aria-hidden="true">{name.slice(0, 1).toUpperCase()}</i>
            )}
            <b>{name}</b>
          </span>
        </label>
      ))}
      {onMake && (
        <button type="button" className={css.new} onClick={onMake}>
          <i aria-hidden="true">
            <Icon name="plus" />
          </i>
          New dog
        </button>
      )}
    </fieldset>
  );
}

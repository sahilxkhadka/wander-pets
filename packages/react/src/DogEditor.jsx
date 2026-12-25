import { useId } from 'react';
import { DOGS, assetUrl } from '@wander-pets/engine';
import {
  BODY,
  COAT,
  COLLAR,
  EARS,
  EYES,
  MARKS,
  NOSE,
  PLACE,
  TAIL,
  earsOf,
  startFrom,
  tailOf,
} from '@wander-pets/engine/own';

/** What a list of choices holds: a name, or a name with a colour, or a name with several colours and a sample. */
const toOption = ([id, value]) => {
  if (!Array.isArray(value)) return { id, text: value };
  const [text, colour, sample] = value;
  return { id, text, colour: sample ?? colour };
};

function Choice({ title, name, list, value, onChange, face }) {
  const group = useId();
  return (
    <fieldset className="wander-choice" data-choice={name}>
      <legend>{title}</legend>
      <div className="wander-chips">
        {Object.entries(list)
          .map(toOption)
          .map(({ id, text, colour }) => (
            <label key={id}>
              <input
                type="radio"
                name={`${group}-${name}`}
                value={id}
                checked={id === value}
                onChange={() => onChange(id)}
              />
              <span>
                {face && <img src={assetUrl(`img/${id}-face.webp`)} alt="" />}
                {colour && <i style={{ background: colour }} />}
                {text}
              </span>
            </label>
          ))}
      </div>
    </fieldset>
  );
}

function Slider({ title, low, high, value, onChange }) {
  return (
    <label className="wander-slider">
      <b>{title}</b>
      <span>
        <input
          type="range"
          min={-100}
          max={100}
          step={10}
          value={value}
          aria-label={`${title}, ${low.toLowerCase()} to ${high.toLowerCase()}`}
          onChange={(event) => onChange(event.target.valueAsNumber)}
        />
        <small aria-hidden="true">
          <span>{low}</span>
          <span>{high}</span>
        </small>
      </span>
    </label>
  );
}

/**
 * Everything that can be chosen for a home-made dog. Show the same dog with `<WanderPet draft dog={value} />` beside it.
 *
 *     const [dog, setDog] = useState(() => startFrom('bodhi'));
 *     <DogEditor value={dog} onChange={setDog} />
 */
export function DogEditor({ value: dog, onChange, places = true, className = '' }) {
  const set = (change) => onChange({ ...dog, ...change });

  // Another dog to start from brings its coat, ears and colours. What was chosen for the body stays, and the place too.
  const startAgain = (base) => {
    const kept = [...BODY.map(([part]) => part), 'name', 'id', ...(places ? ['place'] : [])];
    onChange({ ...startFrom(base), ...Object.fromEntries(kept.map((part) => [part, dog[part]])) });
  };

  const brownNosed = dog.base === 'toffee';
  const eyes = dog.eyes === 'own' ? (brownNosed ? 'amber' : 'brown') : dog.eyes;
  const nose = dog.nose === 'own' ? (brownNosed ? 'brown' : 'black') : dog.nose;
  const choices = [
    ['marks', 'Markings', MARKS, dog.marks],
    ['coat', 'Coat colour', COAT, dog.coat],
    ['ears', 'Ears', EARS, earsOf(dog)],
    ['tail', 'Tail', TAIL, tailOf(dog)],
    ['eyes', 'Eyes', EYES, eyes],
    ['nose', 'Nose', NOSE, nose],
    ['collar', 'Collar', COLLAR, dog.collar],
    ...(places ? [['place', 'Place', PLACE, dog.place]] : []),
  ];

  return (
    <div className={`wander-editor ${className}`.trim()}>
      <Choice
        title="Start from"
        name="base"
        list={DOGS}
        value={dog.base}
        onChange={startAgain}
        face
      />
      <div className="wander-sliders">
        {BODY.map(([part, title, low, high]) => (
          <Slider
            key={part}
            {...{ title, low, high }}
            value={dog[part]}
            onChange={(value) => set({ [part]: value })}
          />
        ))}
      </div>
      {choices.map(([part, title, list, value]) => (
        <Choice
          key={part}
          name={part}
          {...{ title, list, value }}
          onChange={(id) => set({ [part]: id })}
        />
      ))}
    </div>
  );
}

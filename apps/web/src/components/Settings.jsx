import { HOMES, PLACES } from '@wander-pets/react';
import { MOST_DOGS, linkTo } from '../hooks/useKennel.js';
import { PAPERS } from '../papers.js';
import { CopyButton } from './CopyButton.jsx';
import css from './Settings.module.css';

const LOOKS = {
  auto: ['Auto', 'Filmed, or pixel art if this computer is slow or busy.'],
  film: ['Filmed', 'Painted hair by hair and played as short films.'],
  pixel: ['Pixel art', 'The same dog in small pixels. The lightest of them.'],
  drawn: ['Drawn', 'Drawn on a canvas while it moves. This was an earlier version.'],
  live: ['Live 3D', 'Drag to look around the dog. It wants a good graphics card.'],
};

function Choice({ title, name, options, value, onChange }) {
  return (
    <div className={css.row}>
      <h3 id={`${name}-title`}>{title}</h3>
      <div role="radiogroup" aria-labelledby={`${name}-title`}>
        {options.map(([id, text]) => (
          <label key={id}>
            <input type="radio" name={name} checked={id === value} onChange={() => onChange(id)} />
            <span>{text}</span>
          </label>
        ))}
      </div>
    </div>
  );
}

export function Settings({ kennel, look, setLook, isHome, setIsHome, onMake, onChange }) {
  const { dog, own, faces, chosen, hasRoom, choose } = kennel;
  const isOwn = typeof dog !== 'string';
  const place = isOwn ? dog.place : HOMES[dog];
  const full = `There is room for ${MOST_DOGS} dogs of your own. Remove one before you make another.`;
  return (
    <div className={css.settings}>
      <Choice
        title="Look"
        name="look"
        options={Object.entries(LOOKS).map(([id, [text]]) => [id, text])}
        value={look}
        onChange={setLook}
      />
      <p>{LOOKS[look][1]}</p>
      <Choice
        title="Background"
        name="background"
        options={[
          [false, 'Paper'],
          [true, PLACES[place]],
        ]}
        value={isHome}
        onChange={setIsHome}
      />
      <div className={css.row}>
        <h3>Your dogs</h3>
        <div>
          {own.map(({ id, name, place: at }) => (
            <label key={id} className={css.own}>
              <input type="radio" name="dog" checked={id === chosen} onChange={() => choose(id)} />
              <span>
                {faces[id] && <img src={faces[id]} alt="" style={{ background: PAPERS[at][1] }} />}
                {name}
              </span>
            </label>
          ))}
          {hasRoom && (
            <button type="button" className="main" onClick={onMake}>
              New dog
            </button>
          )}
        </div>
      </div>
      {isOwn ? (
        <p className={css.links}>
          <button type="button" onClick={onChange}>
            Change {dog.name}
          </button>
          <CopyButton key={dog.id} text={linkTo(dog)}>
            Copy a link to {dog.name}
          </CopyButton>
          {!hasRoom && <span>{full}</span>}
        </p>
      ) : (
        <p>
          {hasRoom
            ? 'Make one that looks like yours, from the ears to the collar. It takes your computer about four minutes to paint all of its tricks.'
            : full}
        </p>
      )}
    </div>
  );
}

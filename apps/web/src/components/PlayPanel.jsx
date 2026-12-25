import { DOGS, HOMES, PLACES, TRICKS } from '@wander-pets/react';
import { linkTo } from '../hooks/useKennel.js';
import { CopyButton } from './CopyButton.jsx';
import { Kennel } from './Kennel.jsx';
import { PaintCard } from './PaintCard.jsx';
import css from './PlayPanel.module.css';

const LOOKS = {
  auto: ['Automatic', 'Filmed, or pixel art when this computer is weak or busy.'],
  film: ['Filmed', 'The most lifelike. Short films, painted hair by hair.'],
  pixel: ['Pixel art', 'The same dog in small pixels, and the lightest of all.'],
  drawn: ['Drawn', 'Drawn while it moves, in an earlier style.'],
  live: ['Live 3D', 'Drag to look around. Needs a good graphics card.'],
};

export function PlayPanel(props) {
  const { kennel, look, setLook, painting, onPaint, trick, onTrick, onMake, onChange } = props;
  const { dog } = kennel;
  const isOwn = typeof dog !== 'string';
  const isLearning = !!painting && painting.state !== 'done';
  return (
    <div className={css.panel}>
      <header>
        <h2>{isOwn ? dog.name : DOGS[dog]}</h2>
        <p>{PLACES[isOwn ? dog.place : HOMES[dog]]}</p>
      </header>

      <Kennel {...{ kennel, onMake }} />
      {isOwn && (
        <div className={css.row}>
          <button type="button" onClick={onChange}>
            Change {dog.name}
          </button>
          <CopyButton key={dog.id} text={linkTo(dog)}>
            Copy a link to {dog.name}
          </CopyButton>
        </div>
      )}

      {isLearning && <PaintCard name={dog.name} {...{ painting, onPaint }} />}

      <section>
        <h3>Ask for a trick</h3>
        <div className={css.row}>
          {TRICKS.map(([name, title]) => (
            <button
              key={name}
              type="button"
              className={name === trick ? css.now : undefined}
              disabled={isLearning && !painting.knows.includes(name)}
              onClick={() => onTrick(name)}
            >
              {title}
            </button>
          ))}
        </div>
      </section>

      <fieldset className={css.looks}>
        <legend>Look</legend>
        <div className={css.row}>
          {Object.entries(LOOKS).map(([id, [title]]) => (
            <label key={id}>
              <input
                type="radio"
                name="look"
                value={id}
                checked={id === look}
                onChange={() => setLook(id)}
              />
              <span>{title}</span>
            </label>
          ))}
        </div>
        <p>{LOOKS[look][1]}</p>
      </fieldset>
    </div>
  );
}

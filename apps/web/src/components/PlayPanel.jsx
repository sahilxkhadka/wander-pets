import { TRICKS } from '@wander-pets/react';
import { DogPicker, Icon, LookPicker, TrickButton } from '@wander-pets/ui';
import { MOST_DOGS, linkTo } from '../hooks/useKennel.js';
import { CopyButton } from './CopyButton.jsx';
import { PaintCard } from './PaintCard.jsx';
import { Slider } from './Slider.jsx';
import css from './PlayPanel.module.css';

export function PlayPanel(props) {
  const { kennel, look, setLook, painting, onPaint, trick, onTrick, onMake, onChange } = props;
  const { dog, own, faces, chosen, hasRoom, choose } = kennel;
  const isOwn = typeof dog !== 'string';
  const isLearning = !!painting && painting.state !== 'done';
  return (
    <div className={css.panel}>
      <section aria-label="Dogs">
        <DogPicker
          {...{ own, faces, chosen }}
          onChoose={choose}
          onMake={hasRoom ? onMake : undefined}
        />
        {!hasRoom && (
          <p className="aside">
            There is room for {MOST_DOGS} dogs of your own. Remove one before you bring another.
          </p>
        )}
        {isOwn && (
          <div className={css.row}>
            <button type="button" onClick={onChange}>
              <Icon name="brush" />
              Change {dog.name}
            </button>
            <CopyButton key={dog.id} text={linkTo(dog)}>
              Copy a link to {dog.name}
            </CopyButton>
          </div>
        )}
        {isLearning && <PaintCard name={dog.name} {...{ painting, onPaint }} />}
      </section>

      <section>
        <h2>Ask for a trick</h2>
        <Slider label="Tricks">
          {TRICKS.map(([name, title]) => (
            <TrickButton
              key={name}
              dog={dog}
              trick={name}
              title={title}
              isOn={name === trick}
              disabled={isLearning && !painting.knows.includes(name)}
              onClick={() => onTrick(name)}
            />
          ))}
        </Slider>
      </section>

      <LookPicker title="Choose a look" value={look} onChange={setLook} />
    </div>
  );
}

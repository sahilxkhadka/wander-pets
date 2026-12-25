import { Icon } from '@wander-pets/ui';
import css from './Intro.module.css';

/** The headline, and what this is. The marked words can be tapped, and the dog does what they say. */
export function Intro({ name, onTrick }) {
  const word = (trick, text) => (
    <button type="button" className={css.word} data-trick={trick} onClick={() => onTrick(trick)}>
      {text}
    </button>
  );
  return (
    <>
      <header className={css.head} id="top">
        <h1>
          Five dogs that <span>{word('sit', 'sit')},</span> {word('spin', 'spin')} and{' '}
          {word('roll', 'roll over')} on your page
        </h1>
        <p className="aside">Tap a marked word, and {name} does it.</p>
      </header>
      <div className={css.lead}>
        <p>
          They live in a React component, in Chrome and in VS Code. When nobody is there they hold
          still, so they cost your computer next to nothing.
        </p>
        <div>
          <a className="button main" href="#use">
            Put one on your page
            <Icon name="down" />
          </a>
          <a className="button" href="#extensions">
            Chrome and VS Code
          </a>
        </div>
      </div>
    </>
  );
}

import css from './Intro.module.css';

/** The headline, and what this is. The underlined words can be clicked, and the dog does what they say. */
export function Intro({ name, onTrick }) {
  const word = (trick, text) => (
    <button type="button" className={css.word} onClick={() => onTrick(trick)}>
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
      </header>
      <div className={css.lead}>
        <p>
          Painted hair by hair, for React, Chrome and VS Code. Click an underlined word and {name}{' '}
          does it.
        </p>
        <div>
          <a className="button main" href="#react">
            Use it in React
          </a>
          <a className="button" href="#extensions">
            Chrome and VS Code
          </a>
        </div>
      </div>
    </>
  );
}

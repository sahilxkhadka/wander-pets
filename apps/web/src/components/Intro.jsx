import { CopyButton } from './CopyButton.jsx';
import css from './Intro.module.css';

const INSTALL = 'npm install @wander-pets/react @wander-pets/assets';

export function Intro() {
  return (
    <section className={css.intro} id="top">
      <h1>A good dog for your React app</h1>
      <div>
        <p>
          Five lifelike dogs that wag, sit, spin and nap on your page. They hold still when nobody
          is there, so they cost next to nothing. Open source, and at home in Chrome and VS Code
          too.
        </p>
        <p className={css.install}>
          <code>{INSTALL}</code>
          <CopyButton text={INSTALL} label="Copy the command" />
        </p>
      </div>
    </section>
  );
}

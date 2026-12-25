import { Icon, Logo } from '@wander-pets/ui';
import group from '@wander-pets/ui/group.webp';
import { REPO } from '../links.js';
import css from './Footer.module.css';

// The hills behind the last lines: one uneven line, as wide as the window.
const RIDGE =
  'M0 60 70 26l44 20 58-38 66 44 40-16 74 30 62-46 50 24 46-14 82 34 60-40 48 22 70-36 54 38 42-18 72 32 62-44 52 26 48-20 78 34 72-42 50 28V80H0z';

export function Footer() {
  return (
    <footer className={css.footer}>
      <figure>
        <img
          src={group}
          alt="Rusty, Bodhi, Tiger, Toffee and Shadow together on a beach"
          width="1600"
          height="900"
          loading="lazy"
        />
        <figcaption className="aside">
          Rusty, Bodhi, Tiger, Toffee and Shadow on their day off
        </figcaption>
      </figure>
      <div className={css.ground}>
        <svg viewBox="0 0 1300 80" preserveAspectRatio="none" aria-hidden="true">
          <path d={RIDGE} />
        </svg>
        <div>
          <Logo gap="#16231b" />
          <p>
            Open source under the MIT License. No account, no cookies, no tracking: what you make
            stays in your browser.
          </p>
          <p>
            <a className="button main" href={`${REPO}/blob/main/CONTRIBUTING.md`}>
              Teach them something new
              <Icon name="plus" />
            </a>
            <a href={REPO}>GitHub</a>
            <a href={`${import.meta.env.BASE_URL}licences.txt`}>Licences and thanks</a>
          </p>
        </div>
      </div>
    </footer>
  );
}

import { Logo } from '@wander-pets/ui';
import group from '@wander-pets/ui/group.webp';
import { CONTRIBUTING, REPO } from '../links.js';
import css from './Footer.module.css';

export function Footer() {
  return (
    <footer className={css.footer}>
      <img
        src={group}
        alt="Rusty, Bodhi, Tiger, Toffee and Shadow together on a beach"
        width="1600"
        height="900"
        loading="lazy"
      />
      <div className={css.ground}>
        <div>
          <Logo />
          <p>
            Free and open source, under the MIT License. This page sets no cookies and counts
            nobody. The dogs you make stay in your browser.
          </p>
          <p>
            <a href={REPO}>Source code</a>
            <a href={CONTRIBUTING}>Add a dog or a trick</a>
            <a href={`${import.meta.env.BASE_URL}licences.txt`}>Licences</a>
          </p>
        </div>
      </div>
    </footer>
  );
}

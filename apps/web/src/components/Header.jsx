import { Logo } from '@wander-pets/ui';
import { REPO } from '../links.js';
import css from './Header.module.css';

export function Header() {
  return (
    <header className={css.header}>
      <a className={css.name} href="#top">
        <Logo />
      </a>
      <nav aria-label="On this page">
        <a className={css.wide} href="#use">
          Use it
        </a>
        <a className={css.wide} href="#extensions">
          Extensions
        </a>
        <a className="button" href={REPO}>
          GitHub
        </a>
      </nav>
    </header>
  );
}

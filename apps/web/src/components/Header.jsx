import { REPO } from '../links.js';
import { Icon } from './Icon.jsx';
import css from './Header.module.css';

export function Header() {
  return (
    <header className={css.header}>
      <a className={css.name} href="#top">
        <Icon name="paw" filled />
        Wander Pets
      </a>
      <nav aria-label="On this page">
        <a className={css.wide} href="#yard">
          Play
        </a>
        <a className={css.wide} href="#use">
          Use it
        </a>
        <a className={css.wide} href="#extensions">
          Extensions
        </a>
        <a href={REPO}>GitHub</a>
      </nav>
    </header>
  );
}

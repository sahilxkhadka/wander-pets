import { Logo } from '@wander-pets/ui/logo';
import { REPO } from '../links.js';
import css from './Header.module.css';

export function Header() {
  return (
    <header className={css.header}>
      <Logo className={css.logo} />
      <nav aria-label="On this page">
        <a className={css.wide} href="#react">
          React
        </a>
        <a className={css.wide} href="#chrome">
          Chrome
        </a>
        <a className={css.wide} href="#vscode">
          VS Code
        </a>
        <a href={REPO}>GitHub</a>
      </nav>
    </header>
  );
}

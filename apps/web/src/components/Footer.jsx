import group from '../images/group.webp';
import { REPO } from '../links.js';
import css from './Footer.module.css';

export function Footer() {
  return (
    <footer className={css.footer}>
      <img
        src={group}
        alt="Rusty, Bodhi, Tiger, Shadow and Toffee together on a beach"
        width="1600"
        height="1000"
        loading="lazy"
      />
      <div>
        <h2>They are all good dogs</h2>
        <p>
          Everything here is open source under the MIT License. No account, no cookies, no tracking:
          what you make stays in your browser.
        </p>
        <p>
          <a href={`${REPO}/blob/main/CONTRIBUTING.md`}>Teach them something new</a>
          <a href={`${import.meta.env.BASE_URL}licences.txt`}>Licences and thanks</a>
        </p>
      </div>
    </footer>
  );
}

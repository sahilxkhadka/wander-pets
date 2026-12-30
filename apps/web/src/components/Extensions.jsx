import chrome from '../images/chrome.webp';
import vscode from '../images/vscode.webp';
import { CHROME, OPEN_VSX, OUT, VSCODE } from '../links.js';
import { AddToChrome } from './AddToChrome.jsx';
import css from './Extensions.module.css';

const LIST = [
  {
    id: 'chrome',
    title: 'A break timer in Chrome',
    text: 'The dog lives in the side panel, with a focus timer, a to-do list and reminders to drink and to stand up. While the timer runs it lies down. When the time is up it stretches, and so should you.',
    image: chrome,
    alt: 'Three side panels: Rusty waves above the focus timer, Bodhi bows above a to-do list, and by night Shadow gives a high five above the photos of all dogs.',
    store: OUT.chrome,
    get: 'Get it for Chrome',
    docs: CHROME,
    ByHand: AddToChrome,
  },
  {
    title: 'A lookout in VS Code',
    text: 'A small pixel dog that follows Claude Code in the terminal. It acts out what Claude is doing, says so when Claude needs an answer from you, and finds the change that broke your tests.',
    image: vscode,
    alt: 'Four pixel scenes: Bodhi cooks, Shadow moonwalks, Rusty floats among planets and Toffee herds sheep.',
    store: OUT.vscode,
    get: 'Get it for VS Code',
    docs: VSCODE,
    byHand: 'Install it from a file',
    other: { text: 'For Cursor, Windsurf and others', href: OPEN_VSX },
  },
];

export function Extensions() {
  return (
    <section className={css.extensions} id="extensions">
      <h2>The same dogs in Chrome and VS Code</h2>
      {LIST.map(({ id, title, text, image, alt, store, get, docs, byHand, ByHand, other }) => (
        <article key={title} id={id}>
          <img src={image} alt={alt} width="1500" height="1067" loading="lazy" />
          <h3>{title}</h3>
          <p>{text}</p>
          {ByHand && !store ? (
            <ByHand docs={docs} />
          ) : (
            <div>
              <a className="button" href={store ?? docs}>
                {store ? get : byHand}
              </a>
              <a href={other?.href ?? docs}>{other?.text ?? 'Read more'}</a>
            </div>
          )}
        </article>
      ))}
    </section>
  );
}

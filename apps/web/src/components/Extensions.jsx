import chrome from '../images/chrome.webp';
import vscode from '../images/vscode.webp';
import { CHROME, RELEASES, VSCODE } from '../links.js';
import css from './Extensions.module.css';

const LIST = [
  {
    title: 'In Chrome',
    text: 'A dog in the side panel that rests while you focus and gets you up for breaks. With a timer, a to-do list, reminders and guided stretches.',
    image: chrome,
    alt: 'Two side panels: Bodhi bows above a to-do list, and Shadow as pixel art with a Santa hat above the list of dogs.',
    size: [1000, 720],
    docs: CHROME,
  },
  {
    title: 'In VS Code',
    text: 'A pixel dog that acts out what your coding agent is doing, calls you when it needs you, and finds the change that broke your tests.',
    image: vscode,
    alt: 'Four pixel scenes: Bodhi cooks, Shadow moonwalks, Rusty floats among planets and Toffee herds sheep.',
    size: [1000, 720],
    docs: VSCODE,
  },
];

export function Extensions() {
  return (
    <section className={css.extensions} id="extensions">
      <h2>The same dogs, where you work</h2>
      {LIST.map(({ title, text, image, alt, size: [width, height], docs }) => (
        <article key={title}>
          <img src={image} alt={alt} width={width} height={height} loading="lazy" />
          <h3>{title}</h3>
          <p>{text}</p>
          <p>
            <a href={RELEASES}>Download</a>
            <a href={docs}>Read more</a>
          </p>
        </article>
      ))}
    </section>
  );
}

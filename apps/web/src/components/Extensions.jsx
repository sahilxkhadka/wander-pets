import chrome from '../images/chrome.webp';
import vscode from '../images/vscode.webp';
import { CHROME, OUT, VSCODE } from '../links.js';
import css from './Extensions.module.css';

export function Extensions() {
  return (
    <>
      <section className="part" id="chrome">
        <h2>In Chrome</h2>
        <div>
          <p>
            The dog lives in the side panel, with a focus timer, a to-do list and reminders to drink
            and to stand up. While the timer runs it lies down. When the time is up it gets up and
            stretches, and so should you.
          </p>
          <p>It cannot see the pages you visit, and it never goes to the internet.</p>
          <img
            className={css.chrome}
            src={chrome}
            alt="Three side panels: Rusty waves above the focus timer, Bodhi bows above a to-do list, and by night Shadow gives a high five above the photos of all dogs."
            width="1500"
            height="1073"
            loading="lazy"
          />
          {OUT.chrome ? (
            <p>
              <a href={OUT.chrome}>Chrome Web Store</a>
            </p>
          ) : (
            <p>
              It is not in the Chrome Web Store yet.{' '}
              <a href={CHROME}>How to load it into Chrome by hand</a>
            </p>
          )}
        </div>
      </section>
      <section className="part" id="vscode">
        <h2>In VS Code</h2>
        <div>
          <p>
            A small pixel dog below your files that follows Claude Code in the terminal. When Claude
            is “Simmering…”, the dog cooks. When Claude needs an answer from you, the dog says so in
            the status bar.
          </p>
          <p>
            When a test fails, Ctrl+Alt+J takes you to the line. If you do not know which change
            broke it, the dog tries them one after the other in a copy of your project.
          </p>
          <img
            src={vscode}
            alt="Four pixel scenes: Bodhi cooks, Shadow moonwalks, Rusty floats among planets and Toffee herds sheep."
            width="1000"
            height="720"
            loading="lazy"
          />
          {OUT.vscode ? (
            <p>
              <a href={OUT.vscode}>Visual Studio Marketplace</a>
            </p>
          ) : (
            <p>
              It is not in the Marketplace yet. <a href={VSCODE}>How to install it from a file</a>
            </p>
          )}
        </div>
      </section>
    </>
  );
}

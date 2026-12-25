import { DOGS } from '@wander-pets/react';
import { OUT, REACT_DOCS } from '../links.js';
import { CopyButton } from './CopyButton.jsx';
import css from './InReact.module.css';

const INSTALL = 'npm install @wander-pets/react @wander-pets/assets';

const sample = (dog, look) => `import { useRef } from 'react';
import { WanderPet } from '@wander-pets/react';
import '@wander-pets/react/style.css';

export function Porch() {
  const dog = useRef(null);
  return (
    <>
      <WanderPet
        ref={dog}
        dog="${dog}"${look === 'auto' ? '' : `\n        look="${look}"`}
        cutout
        style={{ height: 320 }}
      />
      <button onClick={() => dog.current.play('wave')}>Wave</button>
    </>
  );
}`;

const COST = [
  ['You are at the page', '8 %', '3 %'],
  ['Nobody is there', '1 %', 'under 1 %'],
  ['One trick after the other', '26 %', '12 %'],
  ['Asleep', '1 %', '1 %'],
];

export function InReact({ dog, look }) {
  const id = typeof dog === 'string' ? dog : dog.base;
  const code = sample(id, look);
  return (
    <section className="part" id="react">
      <h2>In React</h2>
      <div>
        <p>
          Give it a dog and a height. With <code>cutout</code> the dog stands on your own page, like
          the ones above. Without it you also get the place where it lives.
        </p>
        <div className={css.code}>
          <pre tabIndex={0} aria-label="Example">
            <code>{code}</code>
          </pre>
          <CopyButton text={code} label="Copy the example" />
        </div>
        {OUT.npm ? (
          <div className={css.code}>
            <pre tabIndex={0} aria-label="Command">
              <code>{INSTALL}</code>
            </pre>
            <CopyButton text={INSTALL} label="Copy the command" />
          </div>
        ) : (
          <p>The packages are not on npm yet. For now you build them from the repository.</p>
        )}
        <p>
          The films and pictures of all five dogs are 72 MB, but you only copy the dogs that you use
          to your site: <code>npx wander-pets-assets public/wander-pets --dogs {id}</code>. A film
          is loaded when {DOGS[id]} needs it, and most are smaller than a photo.
        </p>
        <table className={css.cost}>
          <caption>
            What it costs, in percent of one processor core, without a graphics card
          </caption>
          <thead>
            <tr>
              <td />
              <th scope="col">Filmed</th>
              <th scope="col">Pixel art</th>
            </tr>
          </thead>
          <tbody>
            {COST.map(([when, film, pixel]) => (
              <tr key={when}>
                <th scope="row">{when}</th>
                <td>{film}</td>
                <td>{pixel}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          <a href={REACT_DOCS}>All props and methods</a>
        </p>
      </div>
    </section>
  );
}

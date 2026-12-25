import { DOGS } from '@wander-pets/react';
import { HOW_THEY_ARE_MADE, OUT, REACT_DOCS } from '../links.js';
import { CopyButton } from './CopyButton.jsx';
import css from './UseIt.module.css';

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
        style={{ height: 320 }}
      />
      <button onClick={() => dog.current.play('wave')}>
        Wave
      </button>
    </>
  );
}`;

// just enough to tell words, texts and tags apart
const PARTS =
  /('[^']*'|"[^"]*")|\b(import|from|export|function|const|return)\b|(<\/?[A-Za-z]*|\/?>)/g;

function Code({ text }) {
  const out = [];
  let last = 0;
  for (const found of text.matchAll(PARTS)) {
    const [part, quoted, word] = found;
    out.push(text.slice(last, found.index));
    const kind = quoted ? css.text : word ? css.word : css.tag;
    out.push(
      <span key={found.index} className={kind}>
        {part}
      </span>,
    );
    last = found.index + part.length;
  }
  out.push(text.slice(last));
  return (
    <pre tabIndex={0} aria-label="Example">
      <code>{out}</code>
    </pre>
  );
}

const COST = [
  ['You are at the page', '8 %', '3 %'],
  ['Nobody is there', '1 %', 'under 1 %'],
  ['One trick after the other', '26 %', '12 %'],
  ['Asleep', '1 %', '1 %'],
];

export function UseIt({ dog, look }) {
  const id = typeof dog === 'string' ? dog : dog.base;
  const code = sample(id, look);
  return (
    <section className={css.use} id="react">
      <div className={css.words}>
        <h2>One component for React</h2>
        <p>
          Give it a dog, a look and a height, and ask for tricks. A film is loaded when {DOGS[id]}{' '}
          needs it, and most are smaller than a photo.
        </p>
        {OUT.npm ? (
          <p className={css.install}>
            <code>{INSTALL}</code>
            <CopyButton text={INSTALL} label="Copy the command" />
          </p>
        ) : (
          <p>The packages are not on npm yet. For now you build them from the repository.</p>
        )}
        <table>
          <caption>Percent of one processor core, without a graphics card</caption>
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
        <p className={css.links}>
          <a href={REACT_DOCS}>All props and methods</a>
          <a href={HOW_THEY_ARE_MADE}>How the dogs are made</a>
        </p>
      </div>
      <div className={css.code}>
        <header>
          Porch.jsx
          <CopyButton text={code}>Copy</CopyButton>
        </header>
        <Code text={code} />
      </div>
    </section>
  );
}

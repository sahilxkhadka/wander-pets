import { HOW_THEY_ARE_MADE, REACT_DOCS } from '../links.js';
import { CopyButton } from './CopyButton.jsx';
import css from './UseIt.module.css';

const INSTALL = 'npm install @wander-pets/react @wander-pets/assets';

const sample = (dog, look) => {
  const props = [`dog="${dog}"`];
  if (look !== 'auto') props.push(`look="${look}"`);
  return `import { useRef } from 'react';
import { WanderPet } from '@wander-pets/react';
import '@wander-pets/react/style.css';

export function Buddy() {
  const dog = useRef(null);
  return (
    <>
      <WanderPet ref={dog} ${props.join(' ')} style={{ height: 320 }} />
      <button onClick={() => dog.current.play('wave')}>
        Wave!
      </button>
    </>
  );
}`;
};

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
  ['Somebody is at the page', '8 %', '3 %'],
  ['Nobody is', '1 %', 'under 1 %'],
  ['One trick after the other', '26 %', '12 %'],
  ['Asleep', '1 %', '1 %'],
];

export function UseIt({ dog, look }) {
  const code = sample(typeof dog === 'string' ? dog : dog.base, look);
  return (
    <section className={css.use} id="use">
      <div className={css.words}>
        <h2>One component, and the dog moves in</h2>
        <p>
          Give it a size, a dog and a look, and ask for tricks. The example is always the dog you
          chose above. A look loads only its own code, and a dog fetches a film when it needs it.
        </p>
        <p className={css.install}>
          <code>{INSTALL}</code>
          <CopyButton text={INSTALL} label="Copy the command" />
        </p>
        <table>
          <caption>
            Processor time in percent of one core, in a box of 380 by 372 points, without a graphics
            card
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
        <p className={css.links}>
          <a href={REACT_DOCS}>Everything it can do</a>
          <a href={HOW_THEY_ARE_MADE}>How the dogs are made</a>
        </p>
      </div>
      <div className={css.code}>
        <header>
          Buddy.jsx
          <CopyButton text={code}>Copy</CopyButton>
        </header>
        <Code text={code} />
      </div>
    </section>
  );
}

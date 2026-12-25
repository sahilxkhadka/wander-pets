import { useEffect, useRef, useState } from 'react';
import { DogEditor, assetUrl, fromCode, startFrom, toCode } from '@wander-pets/react';
import { Picture } from './Picture.jsx';
import { portrait } from './easel.js';

const vscode = acquireVsCodeApi();
const send = (message) => vscode.postMessage(message);
const newDog = () => ({ ...startFrom('bodhi'), name: '', id: null });

/** What the extension knows about the dogs: which there are, which one lives in the side bar, and how far the painter is. */
function useKennel() {
  const [kennel, setKennel] = useState({ dogs: [], lives: null, painting: null, most: 12 });
  useEffect(() => {
    const hear = ({ data }) => data.dogs && setKennel(data);
    window.addEventListener('message', hear);
    send({ ready: true });
    return () => window.removeEventListener('message', hear);
  }, []);
  return kennel;
}

/** Paints the faces of the dogs that have none yet, one after the other, when there is nothing else to paint. */
function useFaces(dogs) {
  const tried = useRef(new Set());
  useEffect(() => {
    for (const dog of dogs) {
      const code = toCode(dog);
      if (dog.face || tried.current.has(code)) continue;
      tried.current.add(code);
      portrait(dog).then(
        (face) => send({ face, of: dog.id }),
        () => {}, // the face of the dog it was made from stays
      );
    }
  }, [dogs]);
}

/** The dog somebody is working on. It is still there when they come back to the page. */
function useDraft() {
  const [draft, setDraft] = useState(() => vscode.getState()?.draft ?? newDog());
  useEffect(() => {
    vscode.setState({ draft });
  }, [draft]);
  return [draft, setDraft];
}

function Dogs({ dogs, lives, draft, onOpen, onNew }) {
  if (!dogs.length) return null;
  return (
    <section className="dogs" aria-label="Your dogs">
      <h2>Your dogs</h2>
      {dogs.map((dog) => (
        <button
          key={dog.id}
          type="button"
          aria-pressed={dog.id === draft.id}
          onClick={() => onOpen(dog)}
        >
          <img src={dog.face ?? assetUrl(`img/${dog.base}-face.webp`)} alt="" />
          {dog.name}
          {dog.id === lives && <small>lives in the side bar</small>}
        </button>
      ))}
      <button type="button" className="quiet" onClick={onNew}>
        New dog
      </button>
    </section>
  );
}

function Share({ draft, onDog }) {
  const [isOpen, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [isWrong, setWrong] = useState(false);
  const [isCopied, setCopied] = useState(false);
  useEffect(() => {
    if (!isCopied) return undefined;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [isCopied]);
  const copy = () => {
    send({ copy: toCode(draft) });
    setCopied(true);
  };
  const take = (event) => {
    event.preventDefault();
    const dog = fromCode(text);
    setWrong(!dog);
    if (!dog) return;
    onDog(dog);
    setText('');
    setOpen(false);
  };
  return (
    <div className="share">
      <button type="button" className="quiet" onClick={copy}>
        {isCopied ? 'Copied' : 'Copy its share code'}
      </button>
      <button
        type="button"
        className="quiet"
        aria-expanded={isOpen}
        onClick={() => setOpen(!isOpen)}
      >
        Use a share code
      </button>
      {isOpen && (
        <form onSubmit={take}>
          <input
            type="text"
            value={text}
            autoFocus
            spellCheck={false}
            aria-label="Share code"
            aria-invalid={isWrong}
            placeholder="wanderpets1:… or a link with a dog in it"
            onChange={(event) => {
              setText(event.target.value);
              setWrong(false);
            }}
          />
          <button>Show the dog</button>
          {isWrong && <p role="alert">There is no dog in this text.</p>}
        </form>
      )}
    </div>
  );
}

/** What happens with the dog now, in one or two lines. */
function News({ draft, saved, lives, painting }) {
  if (!saved) return null;
  const mine = painting?.id === draft.id;
  const text = () => {
    if (mine && painting.failed) return `${draft.name} could not be painted.`;
    if (mine) {
      return `${draft.name} is learning all tricks: ${Math.floor(painting.share * 100)}%. This happens once, in the background, and takes a few minutes. You can close this page.`;
    }
    if (lives) return `${draft.name} lives in your side bar now.`;
    return null;
  };
  return (
    <div className="news" role="status">
      {mine && !painting.failed && <progress max={1} value={painting.share} />}
      <p>{text()}</p>
    </div>
  );
}

/** Make a dog, look at it, and let it move into the side bar. */
export function Maker() {
  const { dogs, lives, painting, most } = useKennel();
  const [draft, setDraft] = useDraft();
  useFaces(dogs);
  const name = useRef(null);
  const saved = dogs.find((dog) => dog.id === draft.id);
  const isChanged = !saved || toCode(saved) !== toCode(draft);
  const livesHere = !!saved && saved.id === lives;

  // A new dog gets its id from the extension: from then on this page shows the saved one.
  const wasSaved = useRef(null);
  useEffect(() => {
    if (!wasSaved.current) return;
    const dog = dogs.find((d) => toCode(d) === wasSaved.current);
    if (!dog) return;
    wasSaved.current = null;
    setDraft(dog);
  }, [dogs, setDraft]);

  const save = (event) => {
    event.preventDefault();
    if (!draft.name.trim()) {
      name.current.focus();
      return;
    }
    const dog = { ...draft, name: draft.name.trim() };
    wasSaved.current = toCode(dog);
    send({ save: dog });
  };

  return (
    <>
      <div className="show">
        <h1>{saved ? `Change ${saved.name}` : 'Make your own dog'}</h1>
        <Picture dog={draft} />
        <form className="name" onSubmit={save}>
          <label>
            <span>Name</span>
            <input
              ref={name}
              type="text"
              value={draft.name}
              maxLength={24}
              autoComplete="off"
              placeholder="What is your dog called?"
              onChange={(event) => setDraft({ ...draft, name: event.target.value })}
            />
          </label>
          <button disabled={!isChanged && livesHere}>
            {livesHere ? 'Save' : `Let ${draft.name.trim() || 'it'} move in`}
          </button>
        </form>
        <News draft={draft} saved={saved} lives={livesHere} painting={painting} />
        <Share draft={draft} onDog={(dog) => setDraft({ ...dog, id: null })} />
        <Dogs {...{ dogs, lives, draft }} onOpen={setDraft} onNew={() => setDraft(newDog())} />
        {saved && (
          <button type="button" className="quiet" onClick={() => send({ remove: saved.id })}>
            Remove {saved.name}
          </button>
        )}
        {!saved && dogs.length >= most && (
          <p className="hint">You have {most} dogs. Remove one to make room for another.</p>
        )}
      </div>
      <DogEditor value={draft} onChange={setDraft} places={false} />
    </>
  );
}

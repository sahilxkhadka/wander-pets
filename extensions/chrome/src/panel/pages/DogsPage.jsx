import { useRef, useState } from 'react';
import { clean, fromCode, toCode } from '@wander-pets/react';
import { DogPicker, Icon } from '@wander-pets/ui';
import { MOST_DOGS } from '../../rules.js';
import { Look } from '../parts/Look.jsx';
import { PaintCard } from '../parts/PaintCard.jsx';
import { Page } from '../parts/Page.jsx';
import { newDogId } from '../new-dog-id.js';
import { send } from '../store.js';
import { toast } from '../toast.js';
import css from './DogsPage.module.css';

async function share(dog) {
  try {
    await navigator.clipboard.writeText(toCode(dog));
    toast(`Copied. A friend can paste it under Dogs to get ${dog.name}.`, 5);
  } catch {
    toast('Copying did not work here.');
  }
}

/** Brings the dog somebody else has made. */
function CodeForm({ hasRoom, onDone }) {
  const [code, setCode] = useState('');
  const bring = async (event) => {
    event.preventDefault();
    const dog = clean(fromCode(code));
    if (!dog) return toast('That is not a dog code.');
    if (!hasRoom) return toast('Twelve dogs is the most. Remove one first.');
    await send({ do: 'own.save', dog: { ...dog, id: newDogId() } });
    toast(`${dog.name} is here.`);
    onDone();
  };
  return (
    <form className={css.code} onSubmit={bring}>
      <input
        type="text"
        value={code}
        placeholder="Paste a dog code"
        aria-label="Dog code"
        autoComplete="off"
        spellCheck={false}
        autoFocus
        onChange={(event) => setCode(event.target.value)}
      />
      <button className="main">Add</button>
    </form>
  );
}

export function DogsPage({ state, faces, painting, onEdit }) {
  const { own, settings } = state;
  const [hasForm, setForm] = useState(false);
  const paste = useRef(null);
  const mine = own.find((dog) => dog.id === state.dog);
  return (
    <Page tab="dogs" className={css.dogs}>
      <DogPicker
        own={own}
        faces={faces}
        chosen={state.dog}
        onChoose={(id) => send({ do: 'dog', id })}
      />
      {mine && (
        <div className="row">
          <button type="button" onClick={() => onEdit(mine)}>
            <Icon name="brush" />
            Change {mine.name}
          </button>
          <button type="button" onClick={() => share(mine)}>
            <Icon name="copy" />
            Copy dog code
          </button>
        </div>
      )}
      {mine && painting && <PaintCard name={mine.name} painting={painting} />}
      <div className="row">
        <button type="button" className="main" onClick={() => onEdit(null)}>
          Make your own dog
          <Icon name="plus" />
        </button>
        <button ref={paste} type="button" aria-expanded={hasForm} onClick={() => setForm(!hasForm)}>
          Add from a code
        </button>
      </div>
      {hasForm && (
        <CodeForm
          hasRoom={own.length < MOST_DOGS}
          onDone={() => {
            setForm(false);
            paste.current.focus();
          }}
        />
      )}
      <Look settings={settings} />
    </Page>
  );
}

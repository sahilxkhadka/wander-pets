import { useRef } from 'react';
import { DogEditor } from '@wander-pets/react';
import { PAPERS } from '../papers.js';
import css from './EditorPanel.module.css';

export function EditorPanel({ draft, onChange, onSave, onRemove, onCancel }) {
  const name = useRef(null);
  const save = (event) => {
    event.preventDefault();
    if (draft.name.trim()) onSave();
    else name.current.focus();
  };
  return (
    <form className={css.panel} onSubmit={save} aria-label="Make your own dog">
      <header>
        <h2>{draft.id ? `Change ${draft.name || 'your dog'}` : 'Your own dog'}</h2>
        <div>
          <button type="button" onClick={onCancel}>
            Cancel
          </button>
          <button className="main">Save</button>
        </div>
      </header>
      <label className={css.name}>
        <b>Name</b>
        <input
          ref={name}
          type="text"
          value={draft.name}
          maxLength={24}
          required
          autoComplete="off"
          onChange={(event) => onChange({ ...draft, name: event.target.value })}
        />
      </label>
      <DogEditor
        value={draft}
        // a dog to start from would bring its own paper
        onChange={(dog) => onChange({ ...dog, place: draft.place })}
        places={false}
      />
      <fieldset className={css.papers}>
        <legend>Paper</legend>
        {Object.entries(PAPERS).map(([place, [title, colour]]) => (
          <input
            key={place}
            type="radio"
            name="paper"
            aria-label={title}
            title={title}
            style={{ background: colour }}
            checked={draft.place === place}
            onChange={() => onChange({ ...draft, place })}
          />
        ))}
      </fieldset>
      {draft.id && (
        <button type="button" className={css.remove} onClick={onRemove}>
          Remove {draft.name || 'this dog'}
        </button>
      )}
    </form>
  );
}

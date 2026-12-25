import { useRef } from 'react';
import { DogEditor } from '@wander-pets/react';
import { Icon } from '@wander-pets/ui';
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
        <h2>{draft.id ? `Change ${draft.name || 'your dog'}` : 'Make your own dog'}</h2>
        <div>
          <button type="button" onClick={onCancel}>
            Cancel
          </button>
          <button className="main">
            Save
            <Icon name="check" />
          </button>
        </div>
      </header>
      <label className={css.name}>
        <span>Name</span>
        <input
          ref={name}
          type="text"
          value={draft.name}
          maxLength={24}
          required
          autoComplete="off"
          placeholder="What is your dog called?"
          onChange={(event) => onChange({ ...draft, name: event.target.value })}
        />
      </label>
      <DogEditor value={draft} onChange={onChange} />
      {draft.id && (
        <button type="button" className={`quiet danger ${css.remove}`} onClick={onRemove}>
          Remove {draft.name || 'this dog'}
        </button>
      )}
    </form>
  );
}

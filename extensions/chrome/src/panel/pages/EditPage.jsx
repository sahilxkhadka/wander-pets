import { useRef } from 'react';
import { DogEditor, clean } from '@wander-pets/react';
import { Icon } from '@wander-pets/ui';
import { useSure } from '../hooks/useSure.js';
import { newDogId } from '../new-dog-id.js';
import { RoundButton } from '../parts/RoundButton.jsx';
import { Page } from '../parts/Page.jsx';
import { keepFace, send } from '../store.js';
import { toast } from '../toast.js';
import css from './EditPage.module.css';

/** Make a dog, or change one. The dog in the scene shows every choice at once. */
export function EditPage({ draft, onChange, onSaved, onBack }) {
  const name = useRef(null);

  const save = async (event) => {
    event.preventDefault();
    if (!draft.name.trim()) {
      name.current.focus();
      toast('Give your dog a name first.');
      return;
    }
    const dog = { ...clean(draft), id: draft.id ?? newDogId() };
    await keepFace(dog.id, null); // the old portrait
    if (await send({ do: 'own.save', dog })) onSaved(dog);
  };

  const [isAsking, remove] = useSure(async () => {
    if (await send({ do: 'own.remove', id: draft.id })) onBack();
  });

  return (
    <Page as="form" label="Make your own dog" onSubmit={save}>
      <div className={css.head}>
        <RoundButton icon="back" label="Back without saving" onClick={onBack} />
        <h2>{draft.id ? `Change ${draft.name || 'your dog'}` : 'Make your own dog'}</h2>
        <button className="main">
          Save
          <Icon name="check" />
        </button>
      </div>
      <label className={css.name}>
        <span>Name</span>
        <input
          ref={name}
          type="text"
          value={draft.name}
          maxLength={24}
          autoComplete="off"
          placeholder="What is your dog called?"
          onChange={(event) => onChange({ ...draft, name: event.target.value })}
        />
      </label>
      <DogEditor value={draft} onChange={onChange} />
      {draft.id && (
        <button type="button" className={`quiet danger ${css.remove}`} onClick={remove}>
          {isAsking ? 'Press again to remove for good' : 'Remove this dog'}
        </button>
      )}
    </Page>
  );
}

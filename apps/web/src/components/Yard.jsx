import { useEffect, useRef, useState } from 'react';
import { startFrom } from '@wander-pets/react';
import { EditorPanel } from './EditorPanel.jsx';
import { PlayPanel } from './PlayPanel.jsx';
import { Stage } from './Stage.jsx';
import { useStored } from '../hooks/useStored.js';
import css from './Yard.module.css';

/** Where you play with the dogs: the stage, and beside it either the tricks or the editor for a dog of your own. */
export function Yard({ kennel, look, setLook, draft, setDraft }) {
  const yard = useRef(null);
  const stage = useRef(null);
  const [trick, setTrick] = useState(null);
  const [painting, setPainting] = useState(null); // how far a home-made dog is
  const [paint, setPaint] = useStored('wander-pets-paint', (stored) =>
    stored === 'later' ? 'later' : 'auto',
  );

  // The editor and the tricks are not equally long: begin at the top of either.
  const isEditing = !!draft;
  useEffect(() => {
    if (yard.current.getBoundingClientRect().top < 0) yard.current.scrollIntoView();
  }, [isEditing]);

  const makeOne = () => {
    const { dog } = kennel;
    setDraft({ ...startFrom(typeof dog === 'string' ? dog : dog.base), name: '' });
  };

  // A dog that has just been made has its portrait taken.
  const isHere = async (dog) => {
    if (draft || !dog.id || kennel.faces[dog.id]) return;
    kennel.keepFace(dog.id, await stage.current.portrait());
  };

  return (
    <section ref={yard} className={css.yard} id="yard" aria-label="Play with the dogs">
      <div className={css.stage}>
        <Stage
          ref={stage}
          dog={draft ?? kennel.dog}
          {...{ look, paint }}
          draft={!!draft}
          onTrick={setTrick}
          onPainting={setPainting}
          onReady={isHere}
        />
      </div>
      {draft ? (
        <EditorPanel
          draft={draft}
          onChange={setDraft}
          onSave={() => {
            if (kennel.save(draft)) setDraft(null);
          }}
          onRemove={() => {
            kennel.remove(draft.id);
            setDraft(null);
          }}
          onCancel={() => setDraft(null)}
        />
      ) : (
        <PlayPanel
          {...{ kennel, look, setLook, painting, trick }}
          onPaint={(goesOn) => setPaint(goesOn ? 'auto' : 'later')}
          onTrick={(name) => stage.current.play(name)}
          onMake={makeOne}
          onChange={() => setDraft({ ...kennel.dog })}
        />
      )}
    </section>
  );
}

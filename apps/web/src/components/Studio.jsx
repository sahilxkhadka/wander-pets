import { useEffect, useRef, useState } from 'react';
import { startFrom } from '@wander-pets/react';
import { EditorPanel } from './EditorPanel.jsx';
import { Header } from './Header.jsx';
import { Painting } from './Painting.jsx';
import { Settings } from './Settings.jsx';
import { Stage } from './Stage.jsx';
import { Tricks } from './Tricks.jsx';
import { Waiting } from './Waiting.jsx';
import { useStored } from '../hooks/useStored.js';
import css from './Studio.module.css';

/** Where you play with the dogs: one stands in front, the others wait. Below are the tricks, or the editor beside it. */
export function Studio({ kennel, look, setLook, draft, setDraft }) {
  const studio = useRef(null);
  const stage = useRef(null);
  const [trick, setTrick] = useState(null);
  const [painting, setPainting] = useState(null); // how far a home-made dog is
  const [paint, setPaint] = useStored('wander-pets-paint', (stored) =>
    stored === 'later' ? 'later' : 'auto',
  );
  const [isHome, setIsHome] = useStored('wander-pets-home', (stored) => stored === true);
  const { dog, chosen, choose } = kennel;
  const isEditing = !!draft;
  const isLearning = !!painting && painting.state !== 'done';

  // The editor and the tricks are not equally long: begin at the top of either.
  useEffect(() => {
    if (studio.current.getBoundingClientRect().top < 0) studio.current.scrollIntoView();
  }, [isEditing]);

  const makeOne = () =>
    setDraft({ ...startFrom(typeof dog === 'string' ? dog : dog.base), name: '' });

  // A dog that has just been made has its portrait taken.
  const isHere = async (who) => {
    if (draft || !who.id || kennel.faces[who.id]) return;
    kennel.keepFace(who.id, await stage.current.portrait());
  };

  return (
    <section
      ref={studio}
      className={isEditing ? css.editing : undefined}
      aria-label="Play with the dogs"
    >
      <Stage
        ref={stage}
        className={css.stage}
        dog={draft ?? dog}
        {...{ look, paint, isHome }}
        draft={isEditing}
        onTrick={setTrick}
        onPainting={setPainting}
        onReady={isHere}
      >
        {!isEditing && (
          <>
            <Header />
            <h1 className={css.title}>
              <span>Five dogs for your web page, your browser and your code editor.</span>
            </h1>
            <Waiting {...{ chosen, isHome }} onChoose={choose} />
          </>
        )}
      </Stage>
      {isEditing ? (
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
        <>
          <Tricks
            dog={dog}
            trick={trick}
            knows={isLearning ? painting.knows : null}
            onTrick={(name) => stage.current.play(name)}
          >
            {isLearning && (
              <Painting
                name={dog.name}
                painting={painting}
                onPaint={(goesOn) => setPaint(goesOn ? 'auto' : 'later')}
              />
            )}
          </Tricks>
          <Settings
            {...{ kennel, look, setLook, isHome, setIsHome }}
            onMake={makeOne}
            onChange={() => setDraft({ ...dog })}
          />
        </>
      )}
    </section>
  );
}

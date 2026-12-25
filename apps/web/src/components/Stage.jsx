import { useImperativeHandle, useRef, useState } from 'react';
import { CUES, DOGS, WanderPet } from '@wander-pets/react';
import { useFlash } from '../hooks/useFlash.js';
import { Icon } from './Icon.jsx';
import css from './Stage.module.css';

const nameOf = (dog) => (typeof dog === 'string' ? DOGS[dog] : dog.name || 'Your dog');

const INSTEAD = {
  live: 'Live 3D does not work here, so this is a lighter dog.',
  film: 'The film does not play here, so this is a lighter dog.',
  pixel: 'Pixel art does not work here, so this is another look.',
  drawn: 'Drawing does not work here, so this dog is live.',
  paint: 'Your dog cannot be painted here, so it is drawn.',
  slow: 'This computer is busy, so your dog is pixel art for now.',
};

function savePhoto(blob, name) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `${name.replace(/[^\p{L}\p{N} -]/gu, '') || 'dog'}.png`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

/** The dog in its place, what the trainer calls out, and a camera. */
export function Stage({ ref, dog, onReady, onPainting, ...rest }) {
  const handle = useRef(null);
  const [busy, setBusy] = useState(null);
  const [here, setHere] = useState(false);
  const [cue, callOut] = useFlash(1500);
  const [note, tell] = useFlash(6000);
  const name = nameOf(dog);

  useImperativeHandle(
    ref,
    () => ({
      play(trick) {
        if (handle.current.play(trick)) callOut(CUES[trick]);
      },
      portrait: () => handle.current.portrait(),
    }),
    [callOut],
  );

  return (
    <WanderPet
      ref={handle}
      className={css.stage}
      {...rest}
      dog={dog}
      label={`${name}. Click to pet.`}
      test={window.wanderPetsTest}
      onBusy={setBusy}
      onPainting={(news) => {
        if (news?.state === 'done') tell(`${name} knows every trick now.`);
        onPainting(news);
      }}
      onReady={(...args) => {
        setHere(true);
        onReady(...args);
      }}
      onFallback={(why) => tell(INSTEAD[why])}
      onError={(why) =>
        tell(
          why === 'dog'
            ? 'That dog did not come. Try again.'
            : 'This browser cannot show the dog moving.',
        )
      }
    >
      {cue && (
        <p key={cue.turn} className={css.cue} aria-live="polite">
          {cue.text}
        </p>
      )}
      {busy && (
        <p className={css.busy} role="status">
          <i />
          {busy}
        </p>
      )}
      {note && (
        <p className={css.note} role="status">
          {note.text}
        </p>
      )}
      {here && (
        <button
          type="button"
          className={css.camera}
          title="Save a photo"
          aria-label={`Save a photo of ${name}`}
          onClick={async () => savePhoto(await handle.current.photo(), name)}
        >
          <Icon name="camera" />
        </button>
      )}
    </WanderPet>
  );
}

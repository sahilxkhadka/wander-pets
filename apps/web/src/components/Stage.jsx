import { useImperativeHandle, useRef, useState } from 'react';
import { DOGS, HOMES, PLACES, WanderPet } from '@wander-pets/react';
import { useFlash } from '../hooks/useFlash.js';
import { PAPERS } from '../papers.js';
import css from './Stage.module.css';

const COATS = {
  shadow: 'Black and tan, long coat',
  bodhi: 'Tan and white, curled tail',
  rusty: 'Red-brown, white blaze',
  tiger: 'Brindle, short coat',
  toffee: 'Fawn, brown nose',
};
const INSTEAD = {
  live: 'Live 3D does not work here, so this is a lighter dog.',
  film: 'The film does not play here, so this is a lighter dog.',
  pixel: 'Pixel art does not work here, so this is another look.',
  drawn: 'Drawing does not work here, so this dog is live.',
  paint: 'Your dog cannot be painted here, so it is drawn.',
  slow: 'This computer is busy, so your dog is pixel art for now.',
};

/** The see-through picture of a dog, on paper of this colour. */
async function onPaper(blob, colour) {
  const picture = await createImageBitmap(blob);
  const canvas = new OffscreenCanvas(picture.width, picture.height);
  const g = canvas.getContext('2d');
  g.fillStyle = colour;
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.drawImage(picture, 0, 0);
  return canvas.convertToBlob();
}

function save(blob, name) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `${name.replace(/[^\p{L}\p{N} -]/gu, '') || 'dog'}.png`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

/**
 * The dog in front, on paper or, with isHome, in the place where it lives. What stands on the stage besides it goes inside.
 */
export function Stage({
  ref,
  dog,
  isHome,
  draft,
  onReady,
  onPainting,
  className,
  children,
  ...rest
}) {
  const handle = useRef(null);
  const [busy, setBusy] = useState(null);
  const [here, setHere] = useState(false);
  const [note, tell] = useFlash(6000);
  const isOwn = typeof dog !== 'string';
  const name = isOwn ? dog.name || 'Your dog' : DOGS[dog];
  const place = isOwn ? dog.place : HOMES[dog];
  const cutout = !isHome || draft;

  useImperativeHandle(
    ref,
    () => ({
      play: (trick) => handle.current.play(trick),
      portrait: () => handle.current.portrait(),
    }),
    [],
  );

  const takePhoto = async () => {
    const photo = await handle.current.photo();
    save(cutout ? await onPaper(photo, PAPERS[place][1]) : photo, name);
  };

  return (
    <div className={`${css.stage} ${cutout ? '' : css.home} ${className}`}>
      <WanderPet
        ref={handle}
        className={css.pet}
        {...rest}
        {...{ dog, draft, cutout }}
        label={`${name}. Click to pet.`}
        aria-busy={!!busy}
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
      />
      {children}
      {!draft && (
        <footer className={css.caption}>
          <div>
            <h2>{name}</h2>
            <p>
              {isOwn ? `Yours, made from ${DOGS[dog.base]}` : COATS[dog]}
              {!cutout && `. ${PLACES[place]}`}
            </p>
          </div>
          <p className={css.note} role="status">
            {busy ?? note?.text}
          </p>
          <button type="button" disabled={!here} onClick={takePhoto}>
            Save a photo
          </button>
        </footer>
      )}
    </div>
  );
}

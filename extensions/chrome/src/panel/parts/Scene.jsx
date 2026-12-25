import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { CUES, DOGS, WanderPet, HOMES, PLACES, assetUrl } from '@wander-pets/react';
import { dogOf } from '../../words.js';
import { keepFace } from '../store.js';
import { toast } from '../toast.js';
import { RoundButton } from './RoundButton.jsx';
import { Tricks } from './Tricks.jsx';
import css from './Scene.module.css';

const INSTEAD = {
  live: 'Live 3D does not work on this computer, so here is a lighter dog.',
  film: 'The film does not play here, so here is a lighter dog.',
  pixel: 'The pixel dog does not work here, so here is another one.',
  drawn: 'Drawing does not work here, so this dog is live.',
  paint: 'Your dog cannot be painted on this computer, so it is drawn.',
  slow: 'This computer is busy, so your dog is pixel art for now. You can choose under Dogs.',
};

/** What the dog does, or null if there is nothing to say about it. */
function whatItDoes({ phase, running }, painting) {
  if (phase === 'focus') return running ? 'Resting while you focus' : 'Waiting for you';
  if (phase === 'rest') return 'Up for a stretch';
  if (painting?.state === 'on') return `Being painted: ${Math.floor(painting.share * 100)}%`;
  return null;
}

function save(photo, name) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(photo);
  link.download = `${name.replace(/[^\p{L}\p{N} -]/gu, '') || 'dog'}.png`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

/** A panel that stands in a tab of its own needs no button to open one. */
function useIsInTab() {
  const [isInTab, setInTab] = useState(false);
  useEffect(() => {
    chrome.tabs.getCurrent().then(
      (tab) => setInTab(!!tab),
      () => {},
    );
  }, []);
  return isInTab;
}

/** The dog in its place, with its name, the tricks, and what the trainer calls out. */
export function Scene({ ref, state, faces, draft, painting, onPainting, onSettings, ...rest }) {
  const { settings, timer } = state;
  const handle = useRef(null);
  const greeted = useRef(null); // the id of a dog that has just been saved
  const latest = useRef(null); // a trick that was asked for before the dog was there
  const [look, setLook] = useState(null); // how the dog is shown, once it is there
  const [works, setWorks] = useState(true); // false when this computer cannot show a moving dog at all
  const [busy, setBusy] = useState(null);
  const [trick, setTrick] = useState(null);
  const [cue, setCue] = useState(null);
  const isInTab = useIsInTab();

  const dog = draft ?? dogOf(state);
  const isOwn = typeof dog === 'object';
  const name = isOwn ? dog.name || 'Your new dog' : DOGS[dog];
  const place = isOwn ? dog.place : HOMES[dog];
  const face = isOwn ? faces[dog.id] : assetUrl(`img/${dog}-face.webp`);

  const callOut = (text, seconds = 1.5) =>
    setCue((old) => ({ text, seconds, turn: (old?.turn ?? 0) + 1 }));

  const play = (which, text = CUES[which], seconds) => {
    if (!handle.current.play(which) && !look) {
      latest.current = { which, at: performance.now() };
    } else if (text) {
      callOut(text, seconds); // also when this dog has not learned it yet
    }
  };

  useImperativeHandle(ref, () => ({
    trick: play,
    callOut,
    breathe: (full) => handle.current.breathe(full),
    /** The next time this dog appears it is somebody new. */
    greet({ id }) {
      greeted.current = id;
    },
  }));

  const takePortrait = async ({ id }) => {
    try {
      await keepFace(id, await handle.current.portrait());
    } catch (error) {
      console.warn('Wander Pets: no portrait', error);
    }
  };

  const isHere = (who, inLook) => {
    setLook(inLook);
    if (latest.current) {
      const { which, at } = latest.current;
      latest.current = null;
      if (performance.now() - at < 12_000) setTimeout(() => handle.current?.play(which));
    }
    if (draft || !who.id) return;
    if (greeted.current === who.id) callOut(`Hello, ${who.name}!`, 2.4);
    greeted.current = null;
    if (!faces[who.id]) void takePortrait(who);
  };

  const isPainted = (news) => {
    onPainting(news?.state === 'done' ? null : news);
    if (news?.state === 'done') toast(`${name} is painted, and knows every trick now.`, 5);
  };

  const takePhoto = async () => {
    const photo = await handle.current.photo();
    if (!photo) return toast('The photo did not work.');
    save(photo, name);
    toast('Photo saved to your downloads.');
  };

  return (
    <WanderPet
      ref={handle}
      className={css.scene}
      {...rest}
      dog={dog}
      look={settings.kind}
      quality={settings.quality}
      paint={settings.paint ? 'auto' : 'later'}
      draft={!!draft}
      label={`${name}, moving. ${look === 'live' ? 'Drag to look around, click' : 'Click'} to pet.`}
      test={window.wanderPetsTest}
      onBusy={setBusy}
      onReady={isHere}
      onTrick={setTrick}
      onPainting={isPainted}
      onFallback={(why) => toast(INSTEAD[why], 6)}
      onError={(why) => {
        if (why === 'dog') return toast('That dog did not come. Try again.');
        setWorks(false);
        toast('This computer cannot show the dog moving. Everything else works.', 6);
      }}
    >
      {!look && face && <img className={css.portrait} src={face} alt="" />}
      <header className={css.header}>
        <div>
          <h1>{name}</h1>
          <p>{draft ? 'Changes show up here' : (whatItDoes(timer, painting) ?? PLACES[place])}</p>
        </div>
        {works && <RoundButton icon="camera" label="Save a photo" onClick={takePhoto} />}
        {!isInTab && (
          <RoundButton
            icon="wide"
            label="Open in a tab"
            onClick={() => chrome.tabs.create({ url: chrome.runtime.getURL('panel.html') })}
          />
        )}
        <RoundButton icon="settings" label="Settings" onClick={onSettings} />
      </header>
      <p className={css.cue} aria-live="polite">
        {cue && (
          <span
            key={cue.turn}
            style={{ animationDuration: `${cue.seconds}s` }}
            onAnimationEnd={() => setCue(null)}
          >
            {cue.text}
          </span>
        )}
      </p>
      {busy && (
        <p className={css.busy} role="status">
          <i />
          {busy}
        </p>
      )}
      {works && !draft && (
        <Tricks
          dog={dog}
          treats={state.treats}
          now={trick}
          knows={painting?.knows}
          onTrick={play}
        />
      )}
    </WanderPet>
  );
}

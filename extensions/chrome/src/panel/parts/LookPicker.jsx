import { send } from '../store.js';
import { Choice } from './Choice.jsx';
import css from './LookPicker.module.css';

const KINDS = {
  auto: 'Automatic',
  film: 'Filmed',
  pixel: 'Pixel art',
  drawn: 'Drawn',
  live: 'Live 3D',
};
const ABOUT_KIND = {
  auto: 'Filmed, or pixel art when this computer is weak or busy.',
  film: 'The most lifelike, down to single hairs. Plays short films and holds still in between.',
  pixel:
    'The same dog in small pixels. The lightest of all, with hats on holidays and headphones while a sound plays.',
  drawn: 'Drawn while it moves, in an earlier style.',
  live: 'Real 3D in the earlier style, and you can drag to look around it. Needs a good graphics card.',
};
const QUALITIES = { auto: 'Automatic', light: 'Light', full: 'Full' };
const ABOUT_QUALITY = {
  auto: 'Draws less by itself when the computer is busy.',
  light: 'Less fur and fewer pictures per second. Best on a laptop battery.',
  full: 'The most fur. For computers with a good graphics card.',
};

/** How the dog is shown. The same choice stands with the dogs and in the settings. */
export function LookPicker({ settings }) {
  const { kind, quality } = settings;
  const set = (change) => send({ do: 'settings', set: change });
  return (
    <div className={css.look}>
      <Choice
        title="Your dog is"
        name="kind"
        options={KINDS}
        value={kind}
        onChange={(id) => set({ kind: id })}
      />
      <p className="note">{ABOUT_KIND[kind]}</p>
      {kind === 'live' && (
        <>
          <Choice
            title="Fur"
            name="quality"
            options={QUALITIES}
            value={quality}
            onChange={(id) => set({ quality: id })}
          />
          <p className="note">{ABOUT_QUALITY[quality]}</p>
        </>
      )}
    </div>
  );
}

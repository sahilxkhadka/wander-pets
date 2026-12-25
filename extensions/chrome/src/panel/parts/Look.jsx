import { LookPicker } from '@wander-pets/ui';
import { send } from '../store.js';
import { Choice } from './Choice.jsx';
import css from './Look.module.css';

const QUALITIES = { auto: 'Automatic', light: 'Light', full: 'Full' };
const ABOUT_QUALITY = {
  auto: 'Draws less by itself when the computer is busy.',
  light: 'Less fur and fewer pictures per second. Best on a laptop battery.',
  full: 'The most fur. For computers with a good graphics card.',
};

/** How the dog is shown. The same choice stands with the dogs and in the settings. */
export function Look({ settings }) {
  const { kind, quality } = settings;
  const set = (change) => send({ do: 'settings', set: change });
  return (
    <div className={css.look}>
      <LookPicker title="Look" value={kind} onChange={(id) => set({ kind: id })} />
      {kind === 'live' && (
        <>
          <Choice
            title="Fur"
            name="quality"
            options={QUALITIES}
            value={quality}
            onChange={(id) => set({ quality: id })}
          />
          <p className="aside">{ABOUT_QUALITY[quality]}</p>
        </>
      )}
    </div>
  );
}

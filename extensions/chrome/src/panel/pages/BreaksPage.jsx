import { useState } from 'react';
import { TrickPicture } from '@wander-pets/react';
import { Icon } from '@wander-pets/ui';
import { GUIDES } from '../../guides.js';
import { REMINDERS, dayKey, dayOf } from '../../rules.js';
import { SOUNDS } from '../../sounds.js';
import { dogOf, nameOf, plural } from '../../words.js';
import { useToday } from '../hooks/useToday.js';
import { RoundButton } from '../parts/RoundButton.jsx';
import { Page } from '../parts/Page.jsx';
import { Switch } from '../parts/Switch.jsx';
import { send } from '../store.js';
import css from './BreaksPage.module.css';

const inMinutes = (minutes) => (minutes % 60 ? `${minutes} min` : `${minutes / 60} h`);

// what the dog does while you rest
const POSES = { stretch: 'bow', breathe: 'down', eyes: 'sit' };

function Row({ title, sub, picture, children }) {
  return (
    <li>
      {picture && <span className={css.picture}>{picture}</span>}
      <p>
        <b>{title}</b>
        <small>{sub}</small>
      </p>
      {children}
    </li>
  );
}

function Reminder({ what, title, sub, reminder }) {
  const change = (action) => send({ do: 'remind', what, ...action });
  return (
    <Row title={title} sub={sub}>
      <select
        value={reminder.every}
        aria-label={`${title}: how often`}
        onChange={(event) => change({ every: Number(event.target.value) })}
      >
        {REMINDERS[what].map((minutes) => (
          <option key={minutes} value={minutes}>
            {inMinutes(minutes)}
          </option>
        ))}
      </select>
      <Switch
        checked={reminder.on}
        aria-label={`Remind me: ${title}`}
        onChange={(on) => change({ on })}
      />
    </Row>
  );
}

/** The sound follows the hand on the slider, and is remembered when it lets go. */
function Volume({ volume, onTry }) {
  const [trying, setTrying] = useState(null);
  const move = (event) => {
    const { valueAsNumber } = event.target;
    setTrying(valueAsNumber);
    onTry(valueAsNumber);
  };
  const letGo = async () => {
    if (trying === null) return;
    await send({ do: 'settings', set: { volume: trying } });
    setTrying(null);
  };
  return (
    <label className={css.volume}>
      <span>Volume</span>
      <input
        type="range"
        value={trying ?? volume}
        onChange={move}
        onPointerUp={letGo}
        onKeyUp={letGo}
        onBlur={letGo}
      />
    </label>
  );
}

export function BreaksPage({ state, scene, sounds, onGuide }) {
  const { settings, remind, timer } = state;
  const today = dayOf(state, dayKey(useToday()));
  const waits = settings.hold ? 'Waits for the break' : 'At any time';

  const drink = async () => {
    await send({ do: 'did', what: 'water' });
    if (timer.phase !== 'focus') scene.current.trick('drink', 'Cheers!');
  };

  return (
    <Page tab="breaks">
      <ul className={css.list}>
        {Object.entries(GUIDES).map(([kind, { title, sub }]) => {
          const times = today[kind];
          const often = times === 1 ? ', once today' : `, ${times} times today`;
          return (
            <Row
              key={kind}
              title={kind === 'stretch' ? `Stretch with ${nameOf(state)}` : title}
              sub={times ? sub + often : sub}
              picture={<TrickPicture dog={dogOf(state)} trick={POSES[kind]} />}
            >
              <button type="button" aria-label={`Start: ${title}`} onClick={() => onGuide(kind)}>
                Start
              </button>
            </Row>
          );
        })}
        <Row
          title="Drink some water"
          sub={today.water ? `${plural(today.water, 'glass', 'glasses')} today` : 'None yet today'}
          picture={<Icon name="drop" />}
        >
          {today.water > 0 && (
            <RoundButton label="One glass less" onClick={() => send({ do: 'undo.water' })}>
              −
            </RoundButton>
          )}
          <button type="button" onClick={drink}>
            I had some
          </button>
        </Row>
      </ul>

      <h2>Reminders</h2>
      <ul className={css.list}>
        <Reminder
          what="eyes"
          title="Rest your eyes"
          sub="Also while you focus"
          reminder={remind.eyes}
        />
        <Reminder what="water" title="Drink water" sub={waits} reminder={remind.water} />
        <Reminder what="stand" title="Stand up" sub={waits} reminder={remind.stand} />
      </ul>

      <h2>Background sound</h2>
      <div className="chips" role="group" aria-label="Background sound">
        {SOUNDS.map(([id, name]) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === sounds.playing}
            onClick={() => sounds.toggle(id)}
          >
            {name}
          </button>
        ))}
      </div>
      <Volume volume={settings.volume} onTry={sounds.tryVolume} />
    </Page>
  );
}

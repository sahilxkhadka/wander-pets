import { useEffect, useState } from 'react';
import { forget } from '@wander-pets/react';
import { LIMITS } from '../../rules.js';
import { useSure } from '../hooks/useSure.js';
import { Choice } from '../parts/Choice.jsx';
import { RoundButton } from '../parts/RoundButton.jsx';
import { Look } from '../parts/Look.jsx';
import { Page } from '../parts/Page.jsx';
import { Switch } from '../parts/Switch.jsx';
import { send } from '../store.js';
import { toast } from '../toast.js';
import css from './SettingsPage.module.css';

const PAUSE = 800; // milliseconds after the last key until a number counts

const set = (key, value) => send({ do: 'settings', set: { [key]: value } });

function NumberField({ name, unit, id, value }) {
  const [text, setText] = useState(null); // what is being typed
  const [min, max] = LIMITS[id];
  useEffect(() => {
    if (text === null) return;
    const timer = setTimeout(async () => {
      if (text) await set(id, Number(text));
      setText(null);
    }, PAUSE);
    return () => clearTimeout(timer);
  }, [text, id]);
  return (
    <label className={css.setting}>
      <span>
        {name}
        <small>{unit}</small>
      </span>
      <input
        type="number"
        inputMode="numeric"
        {...{ min, max }}
        value={text ?? value}
        onChange={(event) => setText(event.target.value)}
      />
    </label>
  );
}

function SwitchField({ name, sub, checked, onChange }) {
  return (
    <label className={css.setting}>
      <span>
        {name}
        {sub && <small>{sub}</small>}
      </span>
      <Switch checked={checked} onChange={onChange} />
    </label>
  );
}

const KEYS = [
  ['_execute_action', 'opens this panel'],
  ['start-pause', 'starts and pauses the timer'],
];

function Keys() {
  const [commands, setCommands] = useState([]);
  useEffect(() => {
    void chrome.commands.getAll().then(setCommands);
  }, []);
  return (
    <ul className={css.keys}>
      {KEYS.map(([id, what]) => {
        const key = commands.find((command) => command.name === id)?.shortcut;
        return (
          <li key={id} className={css.key}>
            {key ? (
              <>
                <kbd>{key}</kbd> {what}
              </>
            ) : (
              `No key ${what}`
            )}
          </li>
        );
      })}
      <li>
        <button
          type="button"
          className="quiet"
          onClick={() => chrome.tabs.create({ url: 'chrome://extensions/shortcuts' })}
        >
          Change the keys
        </button>
      </li>
    </ul>
  );
}

export function SettingsPage({ state, onBack }) {
  const { settings } = state;
  const [isAsking, erase] = useSure(async () => {
    await forget();
    if (await send({ do: 'erase' })) toast('Deleted. You start fresh.');
  });
  return (
    <Page label="Settings">
      <div className={css.head}>
        <RoundButton icon="back" label="Back" onClick={onBack} />
        <h2>Settings</h2>
      </div>
      <div className={css.fields}>
        <NumberField id="focus" name="Focus" unit="minutes" value={settings.focus} />
        <NumberField id="rest" name="Break" unit="minutes" value={settings.rest} />
        <NumberField id="long" name="Long break" unit="minutes" value={settings.long} />
        <NumberField id="every" name="Long break after" unit="rounds" value={settings.every} />
        <SwitchField
          name="Start breaks by themselves"
          checked={settings.autoRest}
          onChange={(on) => set('autoRest', on)}
        />
        <SwitchField
          name="Start the next round by itself"
          checked={settings.autoFocus}
          onChange={(on) => set('autoFocus', on)}
        />
        <SwitchField
          name="Do not disturb while I focus"
          sub="Water and stand-up reminders wait for the break"
          checked={settings.hold}
          onChange={(on) => set('hold', on)}
        />
        <SwitchField
          name="Sound with notifications"
          checked={settings.chime}
          onChange={(on) => set('chime', on)}
        />
      </div>
      <div className="row">
        <button type="button" onClick={() => chrome.runtime.sendMessage({ do: 'test' })}>
          Show a test notification
        </button>
      </div>

      <h2>Your dog</h2>
      <Look settings={settings} />

      <Choice
        title="Light or dark"
        name="scheme"
        options={{ system: 'System', light: 'Light', dark: 'Dark' }}
        value={settings.scheme}
        onChange={(scheme) => set('scheme', scheme)}
      />

      <h2>Keyboard</h2>
      <Keys />

      <h2>Your data</h2>
      <p className="aside">Everything stays in this browser. Nothing is sent anywhere.</p>
      <div className="row">
        <button type="button" className="quiet danger" onClick={erase}>
          {isAsking ? 'Press again to delete everything' : 'Delete all my data'}
        </button>
      </div>
    </Page>
  );
}

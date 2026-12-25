import { Icon } from '@wander-pets/ui';
import { LIMITS, dayKey, dayOf, lengthOf, streak } from '../../rules.js';
import { clock, plural, spell } from '../../words.js';
import { useTimeLeft } from '../hooks/useTimeLeft.js';
import { useToday } from '../hooks/useToday.js';
import { Page } from '../parts/Page.jsx';
import { RoundButton } from '../parts/RoundButton.jsx';
import { send } from '../store.js';
import css from './FocusPage.module.css';

function nameOfPhase({ phase, next, running, long }) {
  if (phase === 'idle') return next === 'rest' ? 'Time for a break' : 'Ready when you are';
  if (!running) return 'Paused';
  if (phase === 'focus') return 'Focus';
  return long ? 'Long break' : 'Break';
}

function sumOfToday(state, today) {
  const { focus, done } = dayOf(state, dayKey(today));
  const days = streak(state, today);
  if (focus) {
    const inARow = days > 1 ? `, ${days} days in a row` : '';
    return `Today ${spell(focus)} in ${plural(done, 'round')}${inARow}`;
  }
  if (days) return `${plural(days, 'day')} in a row. One round keeps it going.`;
  return 'Every finished round earns a treat.';
}

function Time({ state }) {
  const text = clock(useTimeLeft(state) * 1000);
  return (
    <time className={text.length > 5 ? css.long : undefined} role="timer">
      {text}
    </time>
  );
}

/** How long a round is can be changed in steps of five minutes, before it starts. */
function Dial({ state }) {
  const { settings, timer } = state;
  const { focus } = settings;
  const canChange = timer.phase === 'idle' && timer.next === 'focus';
  const setLength = (minutes) => send({ do: 'settings', set: { focus: minutes } });
  return (
    <div className={css.dial}>
      {canChange && (
        <RoundButton
          label="5 minutes less"
          disabled={focus <= 5}
          onClick={() => setLength(Math.max(5, (Math.ceil(focus / 5) - 1) * 5))}
        >
          −
        </RoundButton>
      )}
      <Time state={state} />
      {canChange && (
        <RoundButton
          label="5 minutes more"
          disabled={focus >= LIMITS.focus[1]}
          onClick={() => setLength((Math.floor(focus / 5) + 1) * 5)}
        >
          +
        </RoundButton>
      )}
    </div>
  );
}

/** One treat for each round until the long break. */
function Rounds({ state }) {
  const { phase, next, round } = state.timer;
  const { every } = state.settings;
  const isBreak = phase === 'rest' || next === 'rest';
  const full = round % every || (round && isBreak ? every : 0);
  const look = (i) => {
    if (i < full) return css.full;
    return i === full && phase === 'focus' ? css.now : undefined;
  };
  return (
    <p
      className={css.rounds}
      role="img"
      aria-label={`${full} of ${every} rounds until the long break`}
    >
      {Array.from({ length: every }, (_, i) => (
        <span key={i} className={look(i)}>
          <Icon name="bone" />
        </span>
      ))}
    </p>
  );
}

function Controls({ state }) {
  const { phase, next, running, task, long } = state.timer;
  const more = ['+5 min', { do: 'more', min: 5 }];
  const goOn = running ? ['Pause', { do: 'pause' }, 'pause'] : ['Go on', { do: 'resume' }, 'play'];
  let main = goOn;
  let others = [more, [phase === 'focus' ? 'End' : 'Skip the break', { do: 'stop' }]];
  if (phase === 'idle' && next === 'rest') {
    main = [
      `Break for ${lengthOf(state, 'rest', long)} min`,
      { do: 'start', phase: 'rest' },
      'play',
    ];
    others = [
      ['5 more minutes', { do: 'again', phase: 'focus' }],
      ['Skip', { do: 'stop' }],
    ];
  } else if (phase === 'idle') {
    main = ['Start focus', { do: 'start', phase: 'focus', task }, 'play'];
    others = [];
  }
  return (
    <div className={`row ${css.controls}`}>
      <button type="button" className="main" onClick={() => send(main[1])}>
        {main[0]}
        <Icon name={main[2]} />
      </button>
      {others.map(([text, action]) => (
        <button key={text} type="button" onClick={() => send(action)}>
          {text}
        </button>
      ))}
    </div>
  );
}

export function FocusPage({ state }) {
  const { timer } = state;
  const tasks = state.tasks.filter((task) => !task.done);
  const isKnown = tasks.some((task) => task.id === timer.task);
  return (
    <Page tab="focus" className={css.focus}>
      <p className={css.phase}>{nameOfPhase(timer)}</p>
      <Dial state={state} />
      <Rounds state={state} />
      <Controls state={state} />
      {tasks.length > 0 && timer.phase !== 'rest' && (
        <label className={css.task}>
          <span>Working on</span>
          <select
            value={isKnown ? timer.task : ''}
            onChange={(event) => send({ do: 'task.focus', id: event.target.value })}
          >
            <option value="">anything</option>
            {tasks.map((task) => (
              <option key={task.id} value={task.id}>
                {task.text}
              </option>
            ))}
          </select>
        </label>
      )}
      <p className="aside">{sumOfToday(state, useToday())}</p>
    </Page>
  );
}

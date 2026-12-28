import { describe, expect, it } from 'vitest';
import {
  MINUTE,
  MOST_DOGS,
  alarmsOf,
  badgeOf,
  dayKey,
  dayOf,
  fresh,
  lastDays,
  step,
  streak,
  timeLeft,
  upgrade,
} from '../src/rules.js';

const START = new Date(2026, 11, 23, 9, 0).getTime();
const TODAY = dayKey(START);
const at = (minutes) => START + minutes * MINUTE;

/** Apply [action, minutes since the start] one after the other. Gives the last state and what the last one had to say. */
function play(state, ...actions) {
  let say = [];
  for (const [action, minute = 0] of actions) {
    ({ state, say } = step(state, action, at(minute), 'Rex'));
  }
  return { state, say, today: dayOf(state, TODAY) };
}
const withSettings = (settings) => ({
  ...fresh(),
  settings: { ...fresh().settings, ...settings },
});

describe('a focus round', () => {
  it('counts, earns a treat and starts the break', () => {
    const running = play(fresh(), [{ do: 'start' }]).state;
    expect(timeLeft(running, at(5))).toBe(20 * MINUTE);
    expect(alarmsOf(running, START).timer).toBe(at(25));

    const ended = play(running, [{ do: 'due' }, 25]);
    expect(ended.today).toMatchObject({ focus: 25, done: 1 });
    expect(ended.state.treats).toBe(4);
    expect(ended.state.timer.phase).toBe('rest');
    expect(ended.say[0]).toMatchObject({
      event: 'rest',
      message: expect.stringContaining('Rex'),
    });

    const rested = play(ended.state, [{ do: 'due' }, 30]);
    expect(rested.state.timer.phase).toBe('idle');
    expect(rested.say[0].event).toBe('ready');
  });

  it('cannot end early, or twice', () => {
    const early = play(fresh(), [{ do: 'start' }], [{ do: 'due' }, 10]);
    expect(early.state.timer.phase).toBe('focus');

    const twice = play(early.state, [{ do: 'due' }, 25], [{ do: 'due' }, 25.001]);
    expect(twice.today.done).toBe(1);
    expect(twice.state.timer.phase).toBe('rest');
  });

  it('keeps its time during a pause', () => {
    const { state } = play(fresh(), [{ do: 'start' }], [{ do: 'pause' }, 10]);
    expect(timeLeft(state, at(60))).toBe(15 * MINUTE);
    expect(alarmsOf(state, START)).not.toHaveProperty('timer');
    expect(badgeOf(state, START).text).toBe('II');
    expect(play(state, [{ do: 'resume' }, 60]).state.timer.endAt).toBe(at(75));
  });

  it('can get more minutes', () => {
    const { state } = play(fresh(), [{ do: 'start' }], [{ do: 'more', min: 5 }, 1]);
    expect(state.timer.endAt).toBe(at(30));
    expect(play(state, [{ do: 'due' }, 30]).today.focus).toBe(30);
  });

  it('keeps its minutes but does not count when it is given up', () => {
    const { state, today } = play(fresh(), [{ do: 'start' }], [{ do: 'stop' }, 12.6]);
    expect(today).toMatchObject({ focus: 12, done: 0 });
    expect(state.timer.phase).toBe('idle');
  });

  it('does not start a break hours later, when the computer slept through the end', () => {
    const { state, say, today } = play(fresh(), [{ do: 'start' }], [{ do: 'due' }, 5 * 60]);
    expect(state.timer.phase).toBe('idle');
    expect(say).toEqual([]);
    expect(today.focus).toBe(25);
  });
});

describe('breaks', () => {
  it('are long after every fourth round', () => {
    let state = fresh();
    let minute = 0;
    for (let round = 1; round <= 8; round++) {
      const isLong = round % 4 === 0;
      state = play(state, [{ do: 'start', phase: 'focus' }, minute]).state;
      state = play(state, [{ do: 'due' }, (minute += 25)]).state;
      expect(state.timer.long).toBe(isLong);
      expect(state.timer.total).toBe((isLong ? 15 : 5) * MINUTE);
      state = play(state, [{ do: 'due' }, (minute += isLong ? 15 : 5)]).state;
      expect(state.timer.next).toBe('focus');
    }
  });

  it('wait for a click when they do not start by themselves, and five more minutes are one round', () => {
    const ended = play(withSettings({ autoRest: false }), [{ do: 'start' }], [{ do: 'due' }, 25]);
    expect(ended.state.timer).toMatchObject({ phase: 'idle', next: 'rest' });
    expect(badgeOf(ended.state, START).text).toBe('!');

    const again = play(ended.state, [{ do: 'again', phase: 'focus' }, 25]);
    expect(again.state.timer.endAt).toBe(at(30));

    const { state, today } = play(again.state, [{ do: 'due' }, 30], [{ do: 'start' }, 30]);
    expect(state.timer).toMatchObject({ phase: 'rest', total: 5 * MINUTE, round: 1 });
    expect(today).toMatchObject({ focus: 30, done: 1 });
    expect(state.treats).toBe(4);
  });
});

describe('tasks', () => {
  it('earn one treat each, however often they are ticked off', () => {
    const toggle = [{ do: 'task.toggle', id: 'a' }];
    const add = [{ do: 'task.add', text: '  Write   report ', id: 'a' }];
    const { state, today } = play(fresh(), add, toggle, toggle, toggle);
    expect(state.tasks[0].text).toBe('Write report');
    expect(state.treats).toBe(4);
    expect(today.tasks).toBe(1);
    expect(play(state, [{ do: 'task.clear' }]).state.tasks).toEqual([]);
  });

  it('need some words', () => {
    expect(play(fresh(), [{ do: 'task.add', text: '   ' }]).state.tasks).toEqual([]);
  });

  it('can be what a round is for, until they are done', () => {
    const add = [{ do: 'task.add', text: 'Write', id: 'a' }];
    const { state } = play(fresh(), add, [{ do: 'start', task: 'a' }]);
    expect(state.timer.task).toBe('a');
    expect(play(state, [{ do: 'task.toggle', id: 'a' }]).state.timer.task).toBeNull();
    expect(play(state, [{ do: 'task.focus', id: 'gone' }]).state.timer.task).toBeNull();
  });
});

describe('reminders', () => {
  const water = { do: 'remind', what: 'water', on: true };

  it('about water wait for the break, those about the eyes do not', () => {
    const { state } = play(
      withSettings({ focus: 50 }),
      [{ ...water, every: 30 }],
      [{ do: 'remind', what: 'eyes', on: true, every: 20 }],
      [{ do: 'start' }],
    );
    const eyes = play(state, [{ do: 'nudge', what: 'eyes' }, 20]);
    expect(eyes.say[0].event).toBe('eyes');

    const held = play(eyes.state, [{ do: 'nudge', what: 'water' }, 30]);
    expect(held.say).toEqual([]);
    expect(held.state.held.water).toBe(true);

    const ended = play(held.state, [{ do: 'due' }, 50]);
    expect(ended.say[0].message).toMatch(/water/);
    expect(ended.state.held).toEqual({});
    expect(ended.state.remind.water.at).toBe(at(80));
  });

  it('leave an empty chair alone', () => {
    const { state } = play(fresh(), [water]);
    const away = play(state, [{ do: 'nudge', what: 'water', away: true }, 60]);
    expect(away.say).toEqual([]);
    expect(away.state.remind.water.at).toBe(at(120));

    expect(play(state, [{ do: 'nudge', what: 'water' }, 500]).say).toEqual([]);
    expect(play(state, [{ do: 'nudge', what: 'water' }, 60]).say).toHaveLength(1);
  });

  it('start again when what they are about has been done', () => {
    const { state } = play(fresh(), [water], [{ do: 'did', what: 'water' }, 45]);
    expect(state.remind.water.at).toBe(at(105));
  });
});

describe('days', () => {
  it('in a row are counted, with or without today', () => {
    const state = fresh();
    const days = lastDays(START, 6);
    for (const day of days.slice(1, 5)) state.log[day] = { done: 1, focus: 25 };
    expect(streak(state, START)).toBe(4);
    state.log[days[5]] = { done: 2 };
    expect(streak(state, START)).toBe(5);
    delete state.log[days[4]];
    expect(streak(state, START)).toBe(1);
    expect(streak(fresh(), START)).toBe(0);
  });

  it('are not lost when the clocks change', () => {
    const days = lastDays(new Date(2026, 2, 31, 0, 30).getTime(), 7);
    expect(new Set(days).size).toBe(7);
  });
});

describe('the dogs', () => {
  const dog = (n) => ({ id: `own-dog${n}`, name: `Dog ${n}` });

  it('somebody makes are kept, changed and given away', () => {
    const { state } = play(fresh(), [{ do: 'own.save', dog: dog(1) }]);
    expect(state.dog).toBe('own-dog1');
    const renamed = play(state, [{ do: 'own.save', dog: { ...dog(1), name: 'Pepper' } }]).state;
    expect(renamed.own).toEqual([{ id: 'own-dog1', name: 'Pepper' }]);
    const gone = play(renamed, [{ do: 'own.remove', id: 'own-dog1' }]).state;
    expect(gone).toMatchObject({ own: [], dog: 'shadow' });
  });

  it('are twelve at most', () => {
    const saves = Array.from({ length: MOST_DOGS + 3 }, (_, n) => [
      { do: 'own.save', dog: dog(n) },
    ]);
    expect(play(fresh(), ...saves).state.own).toHaveLength(MOST_DOGS);
  });

  it('get no treat when there is none', () => {
    const { state, today } = play(fresh(), ...Array.from({ length: 6 }, () => [{ do: 'treat' }]));
    expect(state.treats).toBe(0);
    expect(today.treats).toBe(3);
  });
});

describe('what is saved', () => {
  it('stays inside its limits', () => {
    const set = {
      focus: 9999,
      rest: -4,
      every: 'x',
      quality: 'evil',
      scheme: 'pink',
      autoRest: 0,
      nonsense: 1,
    };
    const { settings } = play(fresh(), [{ do: 'settings', set }]).state;
    expect(settings).toMatchObject({
      focus: 180,
      rest: 1,
      every: 4,
      quality: 'auto',
      scheme: 'system',
    });
    expect(settings.autoRest).toBe(false);
    expect(settings).not.toHaveProperty('nonsense');
  });

  it('opens when it is old, broken or not there', () => {
    expect(upgrade(undefined)).toEqual(fresh());
    expect(upgrade('x')).toEqual(fresh());
    const old = { settings: { focus: 50 }, treats: 7, remind: { eyes: { on: true } } };
    const state = upgrade(old);
    expect(state.settings).toMatchObject({ focus: 50, rest: 5 });
    expect(state.treats).toBe(7);
    expect(state.remind.eyes).toMatchObject({ on: true, every: 20 });
  });

  it('is never changed in place', () => {
    const state = fresh();
    const before = structuredClone(state);
    step(state, { do: 'start' }, START);
    step(state, { do: 'task.add', text: 'x' }, START);
    expect(state).toEqual(before);
  });

  it('does not change for something unknown', () => {
    expect(play(fresh(), [{ do: 'constructor' }], [{ do: 'fly' }]).state).toEqual(fresh());
  });
});

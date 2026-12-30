// What there is to win. Each badge is won once, and comes with a bone.
import type { Day } from './diary';

/** all: the sum of all days. best: the longest streak. most: the most lines by hand in a day. met: how many scenes were
 * seen. hour: the hour of the day. */
export interface Facts {
  all: Day;
  best: number;
  most: number;
  met: number;
  hour: number;
}
export interface Badge {
  id: string;
  name: string;
  how: string;
  is(f: Facts): boolean;
}
const streak = (n: number, name: string): Badge => ({
  id: `streak-${n}`,
  name,
  how: `A streak of ${n} days`,
  is: (f) => f.best >= n,
});
const number = (n: number) => n.toLocaleString('en');

export const BADGES: Badge[] = [
  { id: 'first', name: 'First walk', how: 'The first day in the diary', is: (f) => f.best >= 1 },
  streak(3, 'Learns the way'),
  streak(7, 'Knows every tree'),
  streak(30, 'Walks by heart'),
  streak(100, 'Old friends'),
  { id: 'day-100', name: 'Long walk', how: '100 lines by hand in a day', is: (f) => f.most >= 100 },
  {
    id: 'me-1000',
    name: 'Own path',
    how: `${number(1000)} lines by hand`,
    is: (f) => f.all.me >= 1000,
  },
  {
    id: 'ai-1000',
    name: 'Walks two',
    how: `${number(1000)} lines by Claude`,
    is: (f) => f.all.ai >= 1000,
  },
  {
    id: 'ai-25000',
    name: 'Leads the pack',
    how: `${number(25_000)} lines by Claude`,
    is: (f) => f.all.ai >= 25_000,
  },
  {
    id: 'turns-50',
    name: 'Good listener',
    how: 'Kept an agent company 50 times',
    is: (f) => f.all.turns >= 50,
  },
  {
    id: 'hours-10',
    name: 'Patient dog',
    how: 'Ten hours beside an agent',
    is: (f) => f.all.ms >= 36e6,
  },
  {
    id: 'fixed-1',
    name: 'Found the bone',
    how: 'Something broke and works again',
    is: (f) => f.all.fixed >= 1,
  },
  {
    id: 'fixed-25',
    name: 'Bloodhound',
    how: '25 broken things work again',
    is: (f) => f.all.fixed >= 25,
  },
  { id: 'met-10', name: 'Curious nose', how: 'Saw 10 of the scenes', is: (f) => f.met >= 10 },
  { id: 'met-30', name: 'Well travelled', how: 'Saw 30 of the scenes', is: (f) => f.met >= 30 },
  {
    id: 'night',
    name: 'Night walk',
    how: 'At work between midnight and four',
    is: (f) => f.hour < 4,
  },
  {
    id: 'early',
    name: 'Up with the birds',
    how: 'At work between five and seven',
    is: (f) => f.hour >= 5 && f.hour < 7,
  },
];

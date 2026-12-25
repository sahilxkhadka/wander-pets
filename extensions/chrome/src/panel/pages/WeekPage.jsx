import { useLayoutEffect, useRef, useState } from 'react';
import { dayOf, lastDays, streak } from '../../rules.js';
import { plural, spell } from '../../words.js';
import { useToday } from '../hooks/useToday.js';
import { Page } from '../parts/Page.jsx';
import css from './WeekPage.module.css';

const TALLEST = 112; // points
const shortDay = new Intl.DateTimeFormat(undefined, { weekday: 'short' });
const longDay = new Intl.DateTimeFormat(undefined, {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

function dateOf(key) {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}

/** 45m, or 1:30 */
const brief = (minutes) =>
  minutes >= 60
    ? `${Math.floor(minutes / 60)}:${String(Math.round(minutes % 60)).padStart(2, '0')}`
    : `${Math.round(minutes)}m`;

/** What stands over the bar somebody points at. It stays inside the chart. */
function Tip({ day, chart, anchor }) {
  const tip = useRef(null);
  useLayoutEffect(() => {
    const half = tip.current.offsetWidth / 2;
    const middle = anchor.offsetLeft + anchor.offsetWidth / 2;
    const most = chart.current.clientWidth - half;
    tip.current.style.left = `${Math.min(most, Math.max(half, middle))}px`;
  }, [chart, anchor, day]);
  return (
    <p ref={tip} className={css.tip} role="status">
      <b>{spell(day.focus)}</b>
      {day.name}, {plural(day.done, 'round')}
    </p>
  );
}

function Chart({ days }) {
  const chart = useRef(null);
  const [pointed, setPointed] = useState(null); // { day, anchor }
  const best = Math.max(...days.map((day) => day.focus));
  const scale = TALLEST / Math.max(60, best);
  return (
    <figure ref={chart} className={css.chart}>
      <ol aria-label="Focus time per day">
        {days.map((day) => {
          const show = (event) => setPointed({ day, anchor: event.currentTarget });
          const hide = () => setPointed(null);
          return (
            <li
              key={day.key}
              tabIndex={0}
              aria-label={`${day.name}: ${spell(day.focus)}, ${plural(day.done, 'round')}`}
              onPointerEnter={show}
              onFocus={show}
              onPointerLeave={hide}
              onBlur={hide}
            >
              {day.focus > 0 && (day.focus === best || day.isToday) && <b>{brief(day.focus)}</b>}
              <i style={{ height: day.focus ? Math.max(3, day.focus * scale) : 0 }} />
              <span>{shortDay.format(day.date)}</span>
            </li>
          );
        })}
      </ol>
      {pointed && <Tip {...pointed} chart={chart} />}
    </figure>
  );
}

function Count({ n, one, many }) {
  return (
    <div>
      <dt>{n === 1 ? one : many}</dt>
      <dd>{n}</dd>
    </div>
  );
}

export function WeekPage({ state }) {
  const now = useToday();
  const days = lastDays(now, 7).map((key, i) => {
    const date = dateOf(key);
    const isToday = i === 6;
    return {
      ...dayOf(state, key),
      key,
      date,
      isToday,
      name: isToday ? 'Today' : longDay.format(date),
    };
  });
  const sum = (what) => days.reduce((total, day) => total + day[what], 0);
  return (
    <Page tab="week">
      <div className={css.sum}>
        <p>
          <strong>{spell(sum('focus'))}</strong>
          <span>of focus in the last 7 days</span>
        </p>
        <p>
          <strong>{plural(streak(state, now), 'day')}</strong>
          <span>in a row</span>
        </p>
      </div>
      {sum('focus') > 0 ? (
        <Chart days={days} />
      ) : (
        <p className="aside">Finish a focus round and it shows up here.</p>
      )}
      <dl className={css.counts}>
        <Count n={sum('done')} one="focus round" many="focus rounds" />
        <Count n={sum('tasks')} one="task done" many="tasks done" />
        <Count
          n={sum('stretch') + sum('breathe') + sum('eyes')}
          one="guided break"
          many="guided breaks"
        />
        <Count n={sum('water')} one="glass of water" many="glasses of water" />
        <Count n={sum('treats')} one="treat given" many="treats given" />
      </dl>
    </Page>
  );
}

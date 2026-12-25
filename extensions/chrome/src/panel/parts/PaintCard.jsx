import { plural } from '../../words.js';
import { send } from '../store.js';
import css from './PaintCard.module.css';

function timeLeft(minutes) {
  if (minutes === null) return '';
  if (minutes < 1) return 'Less than a minute left. ';
  return `About ${plural(Math.ceil(minutes), 'minute')} left. `;
}

/** How far a home-made dog is with its fur. */
export function PaintCard({ name, painting: { state, share, minutes } }) {
  const percent = Math.floor(share * 100);
  const isPaused = state === 'paused';
  const [title, note] = {
    on: [
      `Painting ${name}: ${percent}%`,
      `${timeLeft(minutes)}Your computer paints ${name} hair by hair, only this once and while the panel is open. Every trick that is ready is shown to you.`,
    ],
    waiting: [
      `${name} is ${percent}% painted`,
      'Another window is painting a dog. This one goes on after that.',
    ],
    paused: [`${name} is ${percent}% painted`, 'It goes on from there, whenever you like.'],
  }[state];
  return (
    <div className={css.card}>
      <b>{title}</b>
      <progress max={1} value={share} aria-label={`${name}, painted so far`} />
      <p className="aside">{note}</p>
      <button type="button" onClick={() => send({ do: 'settings', set: { paint: isPaused } })}>
        {isPaused ? 'Go on painting' : 'Stop for now'}
      </button>
    </div>
  );
}

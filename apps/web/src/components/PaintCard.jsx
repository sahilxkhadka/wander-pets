import css from './PaintCard.module.css';

function timeLeft(minutes) {
  if (minutes === null) return '';
  if (minutes < 1) return 'Less than a minute left. ';
  const whole = Math.ceil(minutes);
  return `About ${whole} ${whole === 1 ? 'minute' : 'minutes'} left. `;
}

/** How far a home-made dog is with its fur. onPaint(true) goes on with it, onPaint(false) stops it. */
export function PaintCard({ name, painting: { state, share, minutes }, onPaint }) {
  const percent = Math.floor(share * 100);
  const [title, note] = {
    on: [
      `Painting ${name}: ${percent}%`,
      `${timeLeft(minutes)}Your computer paints ${name} hair by hair, only this once. Every trick that is ready is shown to you.`,
    ],
    waiting: [
      `${name} is ${percent}% painted`,
      'Another window is painting a dog. This one goes on after that.',
    ],
    paused: [
      `${name} is ${percent}% painted`,
      'Your computer can go on from there, whenever you like.',
    ],
  }[state];
  return (
    <section className={css.card}>
      <h3>{title}</h3>
      <progress max={1} value={share} aria-label={`${name}, painted so far`} />
      <p className="aside">{note}</p>
      <button type="button" onClick={() => onPaint(state === 'paused')}>
        {state === 'paused' ? 'Go on painting' : 'Stop for now'}
      </button>
    </section>
  );
}

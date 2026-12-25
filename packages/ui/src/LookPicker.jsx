import looks from './images/looks.webp';
import css from './LookPicker.module.css';

const LOOKS = {
  auto: ['Auto', 'Filmed, or pixel art when this computer is weak or busy.'],
  film: [
    'Filmed',
    'The most lifelike, down to single hairs. Plays short films and holds still in between.',
  ],
  pixel: ['Pixel art', 'The same dog in small pixels. The lightest of all, with hats on holidays.'],
  drawn: ['Drawn', 'Drawn while it moves, in an earlier style.'],
  live: ['Live 3D', 'Real 3D: drag to look around it. Needs a good graphics card.'],
};
const NAMES = Object.keys(LOOKS);

/** How the dog is shown, each way with a picture of it. */
export function LookPicker({ title, value, onChange }) {
  return (
    <fieldset className={css.looks} style={{ '--sheet': `url("${looks}")` }}>
      <legend>{title}</legend>
      <div>
        {NAMES.map((id, n) => (
          <label key={id}>
            <input
              type="radio"
              name="look"
              value={id}
              checked={id === value}
              onChange={() => onChange(id)}
            />
            <span>
              <i style={{ backgroundPosition: `${(n / (NAMES.length - 1)) * 100}% 0` }} />
              <b>{LOOKS[id][0]}</b>
            </span>
          </label>
        ))}
      </div>
      <p className="aside">{LOOKS[value][1]}</p>
    </fieldset>
  );
}

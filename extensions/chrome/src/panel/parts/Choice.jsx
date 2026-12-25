import css from './Choice.module.css';

/** One out of a few. options: name for the code, name for people. */
export function Choice({ title, name, options, value, onChange }) {
  return (
    <fieldset className={css.choice}>
      <legend>{title}</legend>
      <div className="chips">
        {Object.entries(options).map(([id, text]) => (
          <label key={id}>
            <input
              type="radio"
              name={name}
              value={id}
              checked={id === value}
              onChange={() => onChange(id)}
            />
            <span>{text}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

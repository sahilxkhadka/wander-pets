import css from './Switch.module.css';

export function Switch({ checked, onChange, ...rest }) {
  return (
    <span className={css.switch}>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        {...rest}
      />
      <i />
    </span>
  );
}

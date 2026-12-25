import { Icon } from '@wander-pets/ui';

/** A round button that only shows an icon, or a sign like + as its child. */
export function RoundButton({ icon, label, title = label, className = '', children, ...rest }) {
  return (
    <button
      type="button"
      className={`round ${className}`.trim()}
      title={icon && title}
      aria-label={label}
      {...rest}
    >
      {icon ? <Icon name={icon} /> : children}
    </button>
  );
}

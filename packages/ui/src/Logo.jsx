import { HEAD, EAR, LETTERS, LOGO_BOX } from './mark.js';

/** The mark and the name. --logo-ear gives the ear and the tongue a colour of their own. */
export function Logo(props) {
  return (
    <svg
      viewBox={LOGO_BOX.join(' ')}
      role="img"
      aria-label="Wander Pets"
      fill="currentColor"
      {...props}
    >
      <path d={HEAD} />
      <path d={EAR} fill="var(--logo-ear, currentColor)" />
      <path d={LETTERS} />
    </svg>
  );
}

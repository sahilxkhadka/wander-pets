import { BODY, EAR, LETTERS, LOGO_BOX } from './mark.js';

/** The name, with the mark as its first letter. --logo-ear gives the ear a colour of its own. */
export function Logo(props) {
  return (
    <svg
      viewBox={LOGO_BOX.join(' ')}
      role="img"
      aria-label="Wander Pets"
      fill="currentColor"
      {...props}
    >
      <path d={BODY} />
      <path d={EAR} fill="var(--logo-ear, currentColor)" />
      <path d={LETTERS} />
    </svg>
  );
}

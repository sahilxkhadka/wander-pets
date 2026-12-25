import { Icon } from '@wander-pets/ui';
import { useFlash } from '../hooks/useFlash.js';

/** Copies a text. What it is called stays for screen readers, and the sign says when it has worked. */
export function CopyButton({ text, label = 'Copy', children, className }) {
  const [flash, show] = useFlash(2000);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      show('Copied');
    } catch {
      show('Copying did not work here');
    }
  };
  return (
    <button
      type="button"
      className={className}
      onClick={copy}
      aria-label={children ? undefined : label}
    >
      <Icon name={flash?.text === 'Copied' ? 'check' : 'copy'} />
      {children && <span>{flash?.text ?? children}</span>}
      <span className="unseen" role="status">
        {flash?.text}
      </span>
    </button>
  );
}

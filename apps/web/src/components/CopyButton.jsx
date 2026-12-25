import { useFlash } from '../hooks/useFlash.js';

/** Copies a text. label: what it is called for screen readers, if the words on it do not say enough. */
export function CopyButton({ text, label, children = 'Copy' }) {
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
    <button type="button" onClick={copy} aria-label={label}>
      {flash?.text ?? children}
      <span className="unseen" role="status">
        {flash?.text}
      </span>
    </button>
  );
}

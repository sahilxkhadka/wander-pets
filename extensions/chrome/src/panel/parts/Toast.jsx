import { useToast } from '../toast.js';
import css from './Toast.module.css';

export function Toast() {
  const text = useToast();
  return (
    <p className={css.toast} role="status">
      {text}
    </p>
  );
}

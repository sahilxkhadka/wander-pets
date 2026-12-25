import { TrickPicture } from '@wander-pets/react';
import css from './TrickButton.module.css';

/** Asks the dog for a trick, and shows what it will look like. isOn: the dog is doing it now. */
export function TrickButton({ dog, trick, title, isOn, className = '', ...rest }) {
  return (
    <button
      type="button"
      className={`${css.trick} ${isOn ? css.on : ''} ${className}`.replace(/ +/g, ' ').trim()}
      {...rest}
    >
      <TrickPicture dog={dog} trick={trick} />
      {title}
    </button>
  );
}

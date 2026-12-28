import { useEffect, useRef, useState } from 'react';
import { Icon } from '@wander-pets/ui';
import { useDrag } from '../hooks/useDrag.js';
import css from './Slider.module.css';

const smoothly = () =>
  matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';

/**
 * Buttons in one row that slides sideways: under a finger, with a touchpad, by dragging it with the mouse, or with the arrows
 * at its ends. An arrow is only there while there is more on its side.
 */
export function Slider({ label, children }) {
  const row = useRef(null);
  const stop = useDrag(row);
  const [ends, setEnds] = useState({ first: true, last: true }); // which of them can be seen

  useEffect(() => {
    const { firstElementChild: first, lastElementChild: last } = row.current;
    const watch = new IntersectionObserver(
      (news) => {
        const seen = news.map(({ target, intersectionRatio: share }) => [
          target === first ? 'first' : 'last',
          share > 0.95,
        ]);
        setEnds((before) => ({ ...before, ...Object.fromEntries(seen) }));
      },
      { root: row.current, threshold: 0.95 },
    );
    watch.observe(first);
    watch.observe(last);
    return () => watch.disconnect();
  }, []);

  const slide = (left) => {
    stop();
    row.current.scrollBy({ left, behavior: smoothly() });
  };

  /** On by as many as can be seen, less one: that one shows where you were. */
  const turn = (way) => {
    const { children: all, clientWidth } = row.current;
    const step = all[1].offsetLeft - all[0].offsetLeft;
    slide(way * step * Math.max(1, Math.floor(clientWidth / step) - 1));
  };

  /** One that is cut off at an end comes in when it is chosen, and a part of the next one with it. */
  const comeIn = ({ target }) => {
    const button = target.closest('button');
    if (!button || !row.current) return; // it may have gone since
    const [box, { left, right, width }] = [row.current, button.getBoundingClientRect()];
    const sides = box.getBoundingClientRect();
    const room = width / 2;
    if (left - room < sides.left) slide(left - room - sides.left);
    else if (right + room > sides.right) slide(right + room - sides.right);
  };

  /** Chrome leaves one that is cut off where it is. With the mouse it must not move away before it is clicked. */
  const onFocus = ({ target }) => {
    if (target.matches(':focus-visible')) requestAnimationFrame(() => comeIn({ target }));
  };

  const arrow = (way, name, isThere) => (
    <div className={`${css.end} ${way < 0 ? css.before : css.after}`} data-there={isThere}>
      {/* The keyboard does not need it: the row follows the button that has the focus. */}
      <button
        type="button"
        className="round"
        tabIndex={-1}
        aria-label={name}
        onClick={() => turn(way)}
      >
        <Icon name="back" />
      </button>
    </div>
  );

  return (
    <div className={css.slider}>
      <div
        ref={row}
        className={css.row}
        role="group"
        aria-label={label}
        onClick={comeIn}
        onFocus={onFocus}
      >
        {children}
      </div>
      {arrow(-1, `${label} before these`, !ends.first)}
      {arrow(1, `More ${label.toLowerCase()}`, !ends.last)}
    </div>
  );
}

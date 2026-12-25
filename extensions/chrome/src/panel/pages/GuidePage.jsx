import { useEffect, useEffectEvent, useState } from 'react';
import { breathAt } from '@wander-pets/engine';
import { GUIDES, lengthOfGuide, stepAt } from '../../guides.js';
import { nameOf } from '../../words.js';
import { Page } from '../parts/Page.jsx';
import css from './GuidePage.module.css';

const BEAT = 100; // milliseconds

/** A guided break: one step after the other, and the dog does them too. */
export function GuidePage({ state, scene, kind, onStop, onDone }) {
  const guide = GUIDES[kind];
  const length = lengthOfGuide(guide);
  const [seconds, setSeconds] = useState(0);

  const beat = useEffectEvent((t) => {
    if (t >= length) onDone();
    else setSeconds(t);
  });
  useEffect(() => {
    const start = performance.now();
    const timer = setInterval(() => {
      const t = (performance.now() - start) / 1000;
      if (t >= length) clearInterval(timer); // it is over once, however long the page takes to change
      beat(t);
    }, BEAT);
    return () => clearInterval(timer);
  }, [length]);

  const { index, step, into } = stepAt(guide, seconds);
  useEffect(() => {
    if (step.dog) scene.current.trick(step.dog, null);
  }, [scene, step]);

  const breath = guide.breath && breathAt(guide.breath, seconds);
  const full = breath?.full;
  useEffect(() => {
    if (full !== undefined) scene.current.breathe(full);
  }, [scene, full]);
  useEffect(() => {
    const { breathe } = scene.current;
    return () => breathe(null);
  }, [scene]);

  let title = step.title;
  if (breath) title = breath.going ? 'Breathe in' : 'Breathe out';
  const size = breath ? 0.4 + breath.full * 0.6 : 1 - into / step.sec;

  return (
    <Page label="Guided break" className={css.guide}>
      <p className={css.count}>
        {guide.steps.length > 1
          ? `${index + 1} of ${guide.steps.length}`
          : `${Math.ceil(length - seconds)} seconds`}
      </p>
      <div className={css.ring} aria-hidden="true">
        <i style={{ transform: `scale(${size})` }} />
      </div>
      <h2 aria-live="polite">{title}</h2>
      <p>{step.text.replace('The dog', nameOf(state))}</p>
      <button type="button" autoFocus onClick={onStop}>
        Stop
      </button>
    </Page>
  );
}

import { useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import { DOGS, DogStage } from '@wander-pets/engine';
import { useVisitor } from './useVisitor.js';

const REST = 120; // milliseconds: a dog that is being changed is made anew once the hand on a slider rests this long

/**
 * A dog that fills its box. Give the box a size with className or style.
 *
 *     <WanderPet dog="rusty" look="pixel" style={{ height: 320 }} />
 *
 * What it takes is described in types/index.d.ts and in the readme.
 */
export function WanderPet({
  ref,
  dog = 'shadow',
  place,
  look = 'auto',
  quality = 'auto',
  paint = 'auto',
  mood = 'free',
  headphones = false,
  draft = false,
  cutout = false,
  label,
  onBusy,
  onReady,
  onTrick,
  onPainting,
  onFallback,
  onError,
  test,
  className = '',
  children,
  ...rest
}) {
  const box = useRef(null);
  const stage = useRef(null);
  const calls = useRef({});

  // One of the five in another place is a home-made dog that looks just like it. The key keeps an object that is made anew
  // on every render, but says the same, from calling the dog again.
  const key = JSON.stringify(
    place && typeof dog === 'string' ? { base: dog, name: DOGS[dog], place } : dog,
  );
  const shown = useMemo(() => JSON.parse(key), [key]);

  // The stage lives longer than one render, so it looks up whom to call when it calls.
  useEffect(() => {
    calls.current = { onBusy, onReady, onTrick, onPainting, onFallback, onError };
  });

  // This effect comes first, so that the stage is there when the next ones have something to tell it.
  useEffect(() => {
    const made = new DogStage(box.current, {
      look,
      quality,
      paint,
      cutout,
      test,
      on: {
        busy: (text) => calls.current.onBusy?.(text),
        ready: (which, inLook) => calls.current.onReady?.(which, inLook),
        trick: (name, over) => calls.current.onTrick?.(name, over),
        painting: (news) => calls.current.onPainting?.(news),
        instead: (why) => calls.current.onFallback?.(why),
        fail: (why) => calls.current.onError?.(why),
      },
    });
    stage.current = made;
    return () => {
      stage.current = null;
      made.remove();
    };
    // look, quality and paint are followed by the next effect, and test is only read once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cutout]);

  useEffect(() => {
    const now = stage.current;
    if (now.look !== look) now.choose(look);
    if (now.quality !== quality) now.setQuality(quality);
    now.paint = paint;
    if (!draft) return void now.show(shown);
    const timer = setTimeout(() => now.show(shown, { draft, rough: 1.6 }), REST);
    return () => clearTimeout(timer);
  }, [shown, look, quality, paint, draft, cutout]);

  useEffect(() => stage.current.feel(mood), [mood, cutout]);
  useEffect(() => stage.current.hears(headphones), [headphones, cutout]);
  useVisitor(() => stage.current?.there());

  useImperativeHandle(
    ref,
    () => ({
      play: (trick) => stage.current?.play(trick) ?? false,
      photo: () => stage.current.photo(),
      portrait: () => stage.current.portrait(),
      breathe: (full) => {
        if (stage.current) stage.current.breath = full;
      },
      wake: () => stage.current?.there(),
    }),
    [],
  );

  const name = shown.name ?? DOGS[shown];
  return (
    <div {...rest} className={`wander-pets ${className}`.trim()}>
      <div ref={box} role="img" aria-label={label ?? (name ? `${name}, a dog` : 'A dog')} />
      {children}
    </div>
  );
}

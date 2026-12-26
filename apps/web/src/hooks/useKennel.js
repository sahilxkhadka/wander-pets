import { useCallback, useEffect, useEffectEvent, useMemo } from 'react';
import { DOGS, clean, fromCode, keepOnly, toCode } from '@wander-pets/react';
import { useStored } from './useStored.js';

export const MOST_DOGS = 12;
const newId = () => `own-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const checkKennel = (stored) => {
  const own = Array.isArray(stored?.own) ? stored.own.map(clean).filter((dog) => dog?.id) : [];
  const isKnown =
    Object.hasOwn(DOGS, stored?.chosen) || own.some((dog) => dog.id === stored?.chosen);
  return { own, chosen: isKnown ? stored.chosen : 'shadow' };
};

const checkFaces = (stored) =>
  Object.fromEntries(
    Object.entries(stored ?? {}).filter(([, face]) => String(face).startsWith('data:image/')),
  );

/** The dogs to choose from: the five, and those somebody has made. They stay in this browser. */
export function useKennel() {
  const [{ own, chosen }, setKennel] = useStored('wander-pets', checkKennel);
  const [faces, setFaces] = useStored('wander-pets-faces', checkFaces); // of the home-made dogs
  const dog = useMemo(() => own.find((d) => d.id === chosen) ?? chosen, [own, chosen]);

  const choose = useCallback((id) => setKennel((old) => ({ ...old, chosen: id })), [setKennel]);

  /** Keeps a dog, new or changed, and brings it. False if there is no room for one more. */
  const save = useCallback(
    (made) => {
      const saved = { ...clean(made), id: made.id ?? newId() };
      const others = own.filter((d) => d.id !== saved.id);
      if (others.length >= MOST_DOGS) return false;
      const at = own.findIndex((d) => d.id === saved.id);
      if (at < 0) others.push(saved);
      else others.splice(at, 0, saved); // where it was before
      setKennel({ own: others, chosen: saved.id });
      setFaces(({ [saved.id]: _, ...rest }) => rest); // it may look different now
      return true;
    },
    [own, setKennel, setFaces],
  );

  const remove = useCallback(
    (id) => setKennel((old) => ({ own: old.own.filter((d) => d.id !== id), chosen: 'shadow' })),
    [setKennel],
  );

  const keepFace = useCallback(
    (id, face) => setFaces((old) => ({ ...old, [id]: face })),
    [setFaces],
  );

  // What was painted of a dog goes with it.
  useEffect(() => {
    void keepOnly(own);
    const isHere = ([id]) => own.some((d) => d.id === id);
    setFaces((old) => Object.fromEntries(Object.entries(old).filter(isHere)));
  }, [own, setFaces]);

  // A link with a dog in it brings that dog along.
  const welcome = useEffectEvent(() => {
    const code = new URLSearchParams(location.hash.slice(1)).get('dog');
    const guest = code && fromCode(code);
    if (!guest) return;
    history.replaceState(null, '', location.pathname + location.search);
    const isHere = own.find((d) => toCode(d) === toCode(guest));
    if (isHere) choose(isHere.id);
    else save(guest);
  });
  useEffect(() => {
    welcome();
    const onLink = () => welcome();
    window.addEventListener('hashchange', onLink);
    return () => window.removeEventListener('hashchange', onLink);
  }, []);

  const hasRoom = own.length < MOST_DOGS;
  return { own, faces, chosen, dog, hasRoom, choose, save, remove, keepFace };
}

/** The address that brings this dog to somebody else. */
export const linkTo = (dog) =>
  `${location.origin}${location.pathname}#${new URLSearchParams({ dog: toCode(dog) })}`;

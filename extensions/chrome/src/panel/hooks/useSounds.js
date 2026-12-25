import { useEffect, useState } from 'react';
import { Sounds } from '../../sounds.js';

/** The background sounds. They play for as long as the panel is open. */
export function useSounds(volume) {
  const [sounds] = useState(() => new Sounds());
  const [playing, setPlaying] = useState(null);

  useEffect(() => sounds.setVolume(volume / 100), [sounds, volume]);
  useEffect(() => () => sounds.play(null), [sounds]);

  return {
    playing,
    /** Press again to stop. */
    toggle(name) {
      const next = name === playing ? null : name;
      sounds.play(next);
      setPlaying(next);
    },
    /** While a hand is still on the slider. */
    tryVolume: (value) => sounds.setVolume(value / 100),
  };
}

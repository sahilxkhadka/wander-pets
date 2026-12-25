import { useEffect, useRef, useState } from 'react';
import { draw, paint } from './easel.js';

const REST = 600; // milliseconds: when nothing has changed for so long, the dog is painted once more, hair by hair
const VIEWS = {
  Standing: { clip: 'stand', window: [-0.29, 0.29, 0.66, 0.45] },
  Sitting: { clip: 'sit', at: 0.4, window: [-0.31, 0.29, 0.66, 0.45] },
  Face: { face: 66 / 45 },
};

/** The dog as it will look. It follows every change: quickly at first, and finely once nothing changes for a moment. */
export function Picture({ dog }) {
  const canvas = useRef(null);
  const [view, setView] = useState('Standing');
  const [state, setState] = useState('busy');
  const { id: _, name: __, place: ___, face: ____, ...look } = dog;
  const key = JSON.stringify(look);

  useEffect(() => {
    let isOver = false;
    const { window, ...wish } = VIEWS[view];
    const points = view === 'Face' ? 1600 : 1000;
    const show = async (how) => {
      try {
        const picture = await paint({ dog: JSON.parse(key), ...wish, ...how });
        if (!picture || isOver) return;
        draw(canvas.current, picture, window);
        setState('there');
      } catch (error) {
        console.error('Wander Pets:', error);
        if (!isOver) setState('failed');
      }
    };
    let timer;
    void show({ points: points / 2, quick: true }).then(() => {
      if (!isOver) timer = setTimeout(show, REST, { points });
    });
    return () => {
      isOver = true;
      clearTimeout(timer);
    };
  }, [key, view]);

  return (
    <figure className="picture" data-view={view} data-state={state}>
      <canvas
        ref={canvas}
        role="img"
        aria-label={`${dog.name || 'Your dog'}: ${view.toLowerCase()}`}
      />
      {state !== 'there' && (
        <p>
          {state === 'busy' ? 'The painter is getting ready…' : 'The dog cannot be painted here.'}
        </p>
      )}
      <figcaption className="wander-chips" role="radiogroup" aria-label="View">
        {Object.keys(VIEWS).map((name) => (
          <label key={name}>
            <input
              type="radio"
              name="view"
              checked={name === view}
              onChange={() => setView(name)}
            />
            <span>{name}</span>
          </label>
        ))}
      </figcaption>
    </figure>
  );
}

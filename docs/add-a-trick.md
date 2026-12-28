# Add a trick

A trick is a short script for the actor in [`moves/motion.js`](../packages/engine/src/moves/motion.js). You write it once, and all looks get it: Live 3D and Drawn at once, films and pixels when they have been painted. The example is a nod.

## 1. Write the script

In [`packages/engine/src/moves/tricks.js`](../packages/engine/src/moves/tricks.js), as another entry of `TRICKS`:

```js
*nod(d) {
  watch(d); // it looks at you
  yield* to(d, 'sit'); // from whatever it does now
  for (let i = 0; i < 2; i++) {
    d.go({ hp: -0.35 }, 0.22); // the nose goes down within 0.22 seconds
    yield 0.24; // wait
    d.go({ hp: 0.05 }, 0.2);
    yield 0.24;
  }
  d.go({ hp: 0 }, 0.3);
  yield 0.6;
},
```

`d.go(controls, seconds, delay)` moves some of the controls and does not wait. `yield seconds` waits. `yield* to(d, 'sit')` brings the dog into a rest, from wherever it is. There is one control for everything that can move, from `hp` (the nose up and down) to `wag` (how far the tail goes). They are listed with a word on each in `CONTROLS` in [`body/rig.js`](../packages/engine/src/body/rig.js) and in `HABITS` and `FC` in `motion.js`. Paws have a helper: `feet(['FR'], { up: 12 })` lifts the right front one. The other tricks in the file are the best examples.

A trick has to end in the same rest in which it could begin again, with everything back where it was. Begin and end softly: a dog has weight.

## 2. Tell everybody about it

| File                                 | What to add                                                                                                                                             |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/engine/src/dogs/tricks.js` | `['nod', 'Nod']` in `TRICKS` for the button, and what a trainer would call out in `CUES`                                                                |
| `packages/engine/src/clips.js`       | `nod: stay('sit')` in `CLIPS`, because it begins and ends sitting, and in `PICTURES` how many pictures it has: 24 a second, step 3 tells you the number |
| `packages/react/types/index.d.ts`    | `'nod'` in `Trick`                                                                                                                                      |

Now `npm run dev` shows it. Choose Live 3D or Drawn there: the other two still need their pictures.

## 3. Look at it

```sh
npm run paint look rusty nod
```

This paints a few pictures of the clip side by side into `look.png`, in seconds, and says how many pictures it has. That is the number for `PICTURES`. If something needs many tries, look at it in the browser and paint afterwards.

## 4. Paint it

```sh
npm run paint -- films all --clips nod
npm run paint -- cutouts all --clips nod
```

This adds the clip to all five dogs, as a film, in pixels, and as a film without the place. It takes about a minute for all of them on four cores. Home-made dogs learn it by themselves: their painter goes through the same list of clips.

The buttons show the dog in the middle of the trick. Say in `MOMENTS` of [`tools/paint/poses.js`](../tools/paint/poses.js) when and from which side it can be recognised best, then `npm run paint tricks all`.

For VS Code there is one more list, `CLIPS` in [`painter/strips.js`](../packages/engine/src/painter/strips.js), and the scenes that use the clip are in [`extensions/vscode/page/scenes.js`](../extensions/vscode/page/scenes.js). Then `npm run paint -- strips all --clips nod`.

## 5. Try it

`npm test` checks every trick with every dog: does it come to an end, does every bone stay in its place, does the dog stand on the ground? It also checks that all five dogs have the same clips.

If you want, add the trick to `WISH` in [`routine.js`](../packages/engine/src/routine.js). Then the dog also does it when nobody asks.

## Change a trick

Steps 1, 3 and 4 are the same. After that, home-made dogs have to learn the trick once more:

- in the browser: raise `VERSION` in [`shelf.js`](../packages/engine/src/shelf.js) and name the clip in `NEW_CLIPS`, so that only this one is painted again
- in VS Code: raise `PAINTER` in [`kennel.ts`](../extensions/vscode/src/kennel.ts)

A dog that walks finds its steps by itself. When a trick takes tight turns, tell the dog its way and its steps, as `spin` does: `d.path` says where the body will be, so that every paw lands where it is needed, and `d.steps` when each paw lands. A test makes sure that no legs cross. A `leg` in `d.steps` says how each leg swings, folds and carries, moment by moment, and lets its muscles and shoulder blades work; `run` has one, `STRIDE`. `walk` and `run` do it with `ring` and `follow`.

A dog that leaves the ground with its legs, as `roll` and `belly` do, begins with `fold`: from then on its legs go where their joints take them. `unfold` puts the paws back on the ground. `d.brisk` makes its steps quicker, and `d.glued` keeps the hind paws in place while it stands up.

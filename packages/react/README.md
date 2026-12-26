# @wander-pets/react

A lifelike dog for your React app. It wags, sits, spins, naps, and costs almost nothing.

![Rusty waves in the autumn woods, Bodhi spins on a meadow, Shadow tilts its head in the snow, Toffee gives a high five on the beach, and Tiger bows in the living room](https://raw.githubusercontent.com/sahilxkhadka/wander-pets/main/docs/images/dogs.webp)

```sh
npm install @wander-pets/react @wander-pets/assets
```

```jsx
import { useRef } from 'react';
import { WanderPet } from '@wander-pets/react';
import '@wander-pets/react/style.css';

export function Buddy() {
  const dog = useRef(null);
  return (
    <>
      <WanderPet ref={dog} dog="rusty" style={{ height: 320 }} />
      <button onClick={() => dog.current.play('wave')}>Wave!</button>
    </>
  );
}
```

The dog fills its box, so give the box a height. React 19 or newer is needed. Types are included.

## Films and pictures

They are too large for the code itself: a dog has 8 MB of films, and only what it plays is loaded. So they have to be on your server, in the folder `/wander-pets/`.

**With Vite**, a plugin does that:

```js
// vite.config.js
import react from '@vitejs/plugin-react';
import { wanderPets } from '@wander-pets/assets/vite';

export default {
  plugins: [react(), wanderPets({ dogs: ['rusty', 'bodhi'], looks: ['film', 'pixel'] })],
};
```

**With anything else**, such as Next.js, copy them once into the folder for static files:

```sh
npx wander-pets-assets public/wander-pets --dogs rusty,bodhi --looks film,pixel
```

With `cutout`, the dog without its place, add `cutout` to the looks. Then it has films without grass or snow over its paws.

Leave out `dogs` and `looks` and you get everything, which is 72 MB. If the files are somewhere else, say so before the first dog: `configure({ assets: 'https://cdn.example.com/wander-pets/' })`.

On a server that renders pages, the box comes empty and the dog arrives in the browser. The package says `'use client'` by itself.

## `<WanderPet />`

| Prop         |                                                                                                           |
| ------------ | --------------------------------------------------------------------------------------------------------- |
| `dog`        | `shadow`, `bodhi`, `rusty`, `tiger`, `toffee`, or a home-made dog. Default: `shadow`                      |
| `place`      | Where one of the five is, if not at home: `snow`, `meadow`, `woods`, `room`, `beach`                      |
| `look`       | `auto`, `film`, `pixel`, `drawn` or `live`, see below. Default: `auto`                                    |
| `mood`       | `free`: it does as it likes. `rest`: it lies down and sleeps. `breathe`: it lies still and breathes along |
| `headphones` | The pixel dog wears headphones, for when a sound plays                                                    |
| `label`      | What a screen reader says. Default: `Rusty, a dog`                                                        |
| `quality`    | How much fur a dog in live 3D has: `auto`, `light` or `full`                                              |
| `paint`      | Whether a home-made dog is painted now (`auto`), when you say so (`later`), or `never`                    |
| `cutout`     | Without its place: the dog stands on your page, with its shadow                                           |
| `draft`      | The dog is being changed: it stands still and shows every change at once                                  |
| `children`   | Shown over the dog                                                                                        |

`className`, `style` and everything else that a `<div>` takes goes to the box.

| It calls               | When                                                                                                     |
| ---------------------- | -------------------------------------------------------------------------------------------------------- |
| `onReady(dog, look)`   | The dog is there                                                                                         |
| `onTrick(trick, over)` | A trick begins, or, with `null`, the trick `over` has ended                                              |
| `onBusy(text)`         | It is loading: a text for people, or `null` when that is over                                            |
| `onPainting(news)`     | How far a home-made dog is: `{ state, share, minutes, knows }`, or `null` when there is nothing to paint |
| `onFallback(look)`     | This look does not work here, or the computer is too busy for it (`slow`), and a lighter one is shown    |
| `onError(why)`         | `dog`: this one did not come. `all`: no look works on this computer                                      |

With a ref you can ask it for something:

| Method          |                                                                                                    |
| --------------- | -------------------------------------------------------------------------------------------------- |
| `play(trick)`   | A trick. It first gets up or sits down if it has to. False if it does not know this one (yet)      |
| `photo()`       | What you see now, as a PNG                                                                         |
| `portrait()`    | The face of the dog, as a data address                                                             |
| `breathe(full)` | In the mood `breathe`: how full the breath is, from 0 to 1, or `null` to let the dog breathe alone |
| `wake()`        | Tells it that somebody is there. It notices the pointer and the keyboard by itself                 |

The tricks: `wag`, `sit`, `wave`, `spin`, `five`, `down`, `roll`, `dead`, `belly`, `beg`, `bow`, `jump`, `tilt`, `shake`, `walk`, `run`. For a list of buttons there is `TRICKS`, with a name for people beside each: `TRICKS.map(([trick, name]) => …)`.

## Looks

| `look`  |                                                                                                                                                      |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `film`  | Up to 120,000 painted hairs, as short films over a still place                                                                                       |
| `pixel` | The same dog in small pixels. The lightest of all, with a hat on holidays                                                                            |
| `drawn` | Drawn while it moves, in an earlier style                                                                                                            |
| `live`  | Real 3D, and you can drag to look around it. Loads three.js, and wants a good graphics card                                                          |
| `auto`  | `film`, or `pixel` where the computer is weak or busy, or where the browser cannot play the films: they need Chrome or Edge, Firefox, or Safari 16.4 |

## Dogs that people make

A home-made dog is a small object. What it does not say is as with the dog it was made from:

```jsx
<WanderPet
  dog={{ base: 'bodhi', name: 'Pepper', coat: 'grey', ears: 'up' }}
  style={{ height: 320 }}
/>
```

`<DogEditor />` lets people choose everything themselves:

```jsx
import { useState } from 'react';
import { DogEditor, WanderPet, startFrom } from '@wander-pets/react';

function Maker() {
  const [dog, setDog] = useState(() => startFrom('bodhi'));
  return (
    <>
      <WanderPet draft dog={dog} style={{ height: 320 }} />
      <DogEditor value={dog} onChange={setDog} />
    </>
  );
}
```

Take `draft` away when they are done. Then the browser paints the dog, hair by hair: it comes alive after about fifteen seconds and knows all tricks after under four minutes, on one processor core and without a graphics card. It keeps what it has painted, so this happens once. While that goes on, `onPainting` tells how far it is.

- `toCode(dog)` and `fromCode(text)` turn a dog into a short text and back, to pass it on.
- `clean(anything)` gives a proper dog or `null`. Use it for dogs from storage or from others.
- `keepOnly(dogs)` throws away what was painted of all others, `forget()` everything.

The editor is dark on light, or light on dark where your page says `color-scheme: dark`. To give it your own colours, set `--wander-ink`, `--wander-soft`, `--wander-raise`, `--wander-edge`, `--wander-accent`, `--wander-on-accent` and `--wander-deep`, or take those of a [place](#colours).

## Pictures of the tricks

`<TrickPicture />` shows the dog in the middle of a trick, for the button that asks for it:

```jsx
{
  TRICKS.map(([trick, name]) => (
    <button key={trick} onClick={() => dog.current.play(trick)}>
      <TrickPicture dog="rusty" trick={trick} />
      {name}
    </button>
  ));
}
```

It is 76 pixels wide, and as wide as you like with `style={{ width: 60 }}`. A home-made dog with a coat of its own is shown as a shape in that colour.

## Colours

`import '@wander-pets/react/places.css'` gives you the colours of the five places, by day and by night. Set `data-place="woods"` on an element, and use them there and inside of it:

| Colour                                  | For                                               |
| --------------------------------------- | ------------------------------------------------- |
| `--wander-bg`, `--wander-raise`         | The page, and what lies on it                     |
| `--wander-ink`, `--wander-soft`         | Words, and words that matter less                 |
| `--wander-edge`                         | Lines and edges                                   |
| `--wander-strong`, `--wander-on-strong` | The button that matters most, and the words on it |
| `--wander-accent`, `--wander-on-accent` | A lighter colour of the place, and words on it    |
| `--wander-deep`                         | Links, and lines that shall be seen               |
| `--wander-chosen`                       | Words on a ground of `--wander-ink`               |

A page has them by day. It follows the system if its styles say `:root { color-scheme: light dark }`.

## What it costs

A dog plays a short clip, and then holds still. When nobody is there it sleeps, and when it is out of sight nothing runs. With a filmed dog, a computer without a graphics card spends about 8 % of one processor core while somebody is at the page, and 1 % when nobody is. In pixels it is 3 % and less than 1 %. [More numbers](https://github.com/sahilxkhadka/wander-pets/blob/main/docs/staying-light.md).

If the system asks for less motion, the dog only moves when somebody asks it to.

## Content security policy

If your page has one, this is enough for the dogs. Only home-made dogs need `wasm-unsafe-eval`: that is their painter.

```
script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self' data:
```

## Licence

MIT. The bodies of the dogs are based on the dog model of [dm_control](https://github.com/google-deepmind/dm_control) by DeepMind, under the Apache License 2.0: see [THIRD-PARTY.md](https://github.com/sahilxkhadka/wander-pets/blob/main/THIRD-PARTY.md).

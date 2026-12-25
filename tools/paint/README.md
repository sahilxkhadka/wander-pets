# Painting the dogs

Every dog that you see as a film or in pixels was painted here: 70,000 to 120,000 single hairs on a moving body, light and shadow for each of them, and no graphics card. The painter itself is part of [the engine](../../packages/engine/src/painter), because it also paints home-made dogs on people's own computers. This folder holds the commands that paint the five good dogs with it, a little finer.

You only need them to change a dog, to add one, or to paint a new trick.

## Use them

You need Node 22.12 or newer and `npm install` in the root of the repository. The films also take [ffmpeg](https://ffmpeg.org/download.html) with VP9, which most packages of it have.

```sh
npm run paint look bodhi wag,sit    # a few pictures of two clips, in seconds: look.png
npm run paint films bodhi           # the dog for the web page, the React package and Chrome
npm run paint cutouts bodhi         # the same films without its place, for a page of any colour
npm run paint strips bodhi          # the dog for VS Code
```

Instead of `bodhi` you can write several names (`bodhi,tiger`) or `all`. `npm run paint` alone lists everything there is. npm passes options on only after two dashes: `npm run paint -- look bodhi sit --side 90`.

On four processor cores one dog takes about five minutes as films and pixels, and two minutes for VS Code. With `--clips wag,sit` only these clips are painted again, in the colours that the dog has.

| Command   | What it makes                                                                                  |
| --------- | ---------------------------------------------------------------------------------------------- |
| `look`    | A sheet of pictures, to see whether a dog looks right. It is not part of the repository        |
| `films`   | `packages/assets/film` and `packages/assets/pixel`                                             |
| `cutouts` | `packages/assets/cutout`: the films for a dog without its place                                |
| `strips`  | `extensions/vscode/pictures`; the build of the extension packs them. Also puppies: `bodhi-pup` |
| `faces`   | The portraits in `packages/assets/img` and `extensions/chrome/icons`                           |
| `tricks`  | The sixteen tricks as small pictures for buttons: `packages/assets/img/*-tricks.webp`          |
| `places`  | The five places in pixels (`packages/assets/img/*-pixel.webp`), from their still pictures      |
| `group`   | All five dogs on the beach, for Chrome                                                         |
| `page`    | The see-through dogs that wait on the web page, and Shadow with no hair, some and all of it    |

## How a dog is painted

1. **Act.** The dog acts its clips with the skeleton and the tricks of the engine, the same ones that move the Live 3D and the Drawn dog. Only bones move, so this takes a second.
2. **Paint.** For every picture the body is bent, the hairs are laid on it, and light, sky and shadow are worked out for each hair that can be seen.
3. **Shrink.** Films get 640 points where 800 were painted, and 720 without a place. Pixel dogs get 31 colours, and their files are packed so that a page has nothing to work out.

There are two sets of clips, see [`moves/scenes.js`](../../packages/engine/src/painter/moves/scenes.js). In **films** the dog lives in a place and walks about in it, and every clip ends in just the picture that the next rest begins with. In **strips**, for VS Code, it walks on the spot and the ground moves.

What you see comes from these files of [`packages/engine/src/painter`](../../packages/engine/src/painter):

| File                    | What is in it                                                                                                      |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `five.js`               | The five dogs: proportions, head, ears, tail, length and colours of the fur, collar. Also what makes a puppy       |
| `own.js`                | How the choices for a home-made dog become a dog                                                                   |
| `body.js`               | Turns the open model of a dog into the body of each of them                                                        |
| `coat.js`               | Which way the hair lies, and the colour of every hair                                                              |
| `dog.js`                | A dog in one pose: skin, hair, eyes, lids, tongue and collar                                                       |
| `things.js`             | What has no hair: the bowl, the biscuit                                                                            |
| `place.js`              | The five places: light, ground, shadow, and what covers the paws                                                   |
| `moves/`                | How the painted dogs act: the clips, and where their bodies differ from the engine's                               |
| `films.js`, `strips.js` | All pictures of a clip, for the web and for VS Code                                                                |
| `shrink.js`, `small.js` | Small pixels, few colours, and where hats and headphones sit                                                       |
| `fur.c`                 | The hands of the painter, in C. `npm run build:wasm -w packages/engine` makes `fur.wasm` of it                     |
| `../../model/`          | The dog model of [dm_control](https://github.com/google-deepmind/dm_control) (Google DeepMind, Apache License 2.0) |

Painting is always the same: the same dog gives the same picture, hair by hair, on every computer.

## Change a dog, or add one

Change an entry in `five.js`, or copy one, and look at it: `npm run paint -- look <name> stand,sit --side 90`. A picture takes a quarter of a second, so try a lot.

- Put your picture beside a photo of a real dog, taken from the same side, at the same size. In small pixels alone, mistakes look acceptable.
- Begin with the proportions, seen from the side. They matter more than the fur.
- Then the face, seen from the front. It is widest at the cheekbones and narrows to a broad, blunt muzzle with a chin. The nose is about half as wide as the muzzle, an eye no wider than a seventh of the head.
- Eyelids have the colour of the fur and only a thin dark edge. Thick dark rims make a toy.
- Long fur hangs over a collar. A collar that is seen all around looks like plastic.

Please use photos that you took yourself or that are free to use, and only as a guide: never as part of a picture.

[docs/add-a-dog.md](../../docs/add-a-dog.md) lists what else a new dog needs, and [docs/add-a-trick.md](../../docs/add-a-trick.md) tells how a trick gets from an idea to a film.

## Paint over a picture

The strips for VS Code are ordinary PNG files with all pictures of a clip side by side. Open one in any pixel editor, change it with the colours it has, save it, and build the extension.

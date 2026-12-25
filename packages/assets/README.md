# @wander-pets/assets

The films, pixel pictures and places of the five dogs of [Wander Pets](https://github.com/sahilxkhadka/wander-pets), and what is needed to get them onto your server.

**With Vite:**

```js
// vite.config.js
import { wanderPets } from '@wander-pets/assets/vite';

export default {
  plugins: [wanderPets({ dogs: ['rusty'], looks: ['film', 'pixel'] })],
};
```

While you work, the files come straight from this package. The finished page gets them in the folder `wander-pets`. `to` names another one.

**With anything else:**

```sh
npx wander-pets-assets public/wander-pets --dogs rusty --looks film,pixel
```

Without `dogs` and `looks` you get everything, which is 72 MB. One dog as films and pixels has about 9 MB, its films without a place are another 5 MB, and a visitor only loads the clips that the dog plays.

| Folder   | What is in it                                                                                               | For                   |
| -------- | ----------------------------------------------------------------------------------------------------------- | --------------------- |
| `film`   | 29 clips of each dog as WebM (VP9) with a see-through background, and where the dog is in each              | `film`                |
| `cutout` | The same clips for a dog without its place: finer, and with nothing in front of its paws                    | `film`, with `cutout` |
| `pixel`  | The same clips in small pixels, packed                                                                      | `pixel`               |
| `img`    | The five places, in what each look needs of them, the faces of the dogs, and their tricks as small pictures | all looks             |

In a script: `import { copyTo, filesFor } from '@wander-pets/assets'`.

Nothing in here is a photo or was made by an image generator. [How the dogs are made](https://github.com/sahilxkhadka/wander-pets/blob/main/docs/dogs.md), and [the commands that paint them](https://github.com/sahilxkhadka/wander-pets/tree/main/tools/paint).

## Licence

MIT. The bodies of the dogs are based on a model by DeepMind, see `THIRD-PARTY.md`.

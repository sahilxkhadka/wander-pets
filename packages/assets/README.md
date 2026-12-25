# @good-dog/assets

The films, pixel pictures and places of the five dogs of [Good Dog](https://github.com/sahilxkhadka/good-dog), and what is needed to get them onto your server.

**With Vite:**

```js
// vite.config.js
import { goodDog } from '@good-dog/assets/vite';

export default {
  plugins: [goodDog({ dogs: ['rusty'], looks: ['film', 'pixel'] })],
};
```

While you work, the files come straight from this package. The finished page gets them in the folder `good-dog`. `to` names another one.

**With anything else:**

```sh
npx good-dog-assets public/good-dog --dogs rusty --looks film,pixel
```

Without `dogs` and `looks` you get everything, which is 45 MB. One dog with both looks has about 9 MB, and a visitor only loads the clips that the dog plays.

| Folder  | What is in it                                                                                  | For       |
| ------- | ---------------------------------------------------------------------------------------------- | --------- |
| `film`  | 29 clips of each dog as WebM (VP9) with a see-through background, and where the dog is in each | `film`    |
| `pixel` | The same clips in small pixels, packed                                                         | `pixel`   |
| `img`   | The five places, in what each look needs of them, and the faces of the dogs                    | all looks |

In a script: `import { copyTo, filesFor } from '@good-dog/assets'`.

Nothing in here is a photo or was made by an image generator. [How the dogs are made](https://github.com/sahilxkhadka/good-dog/blob/main/docs/dogs.md), and [the commands that paint them](https://github.com/sahilxkhadka/good-dog/tree/main/tools/paint).

## Licence

MIT. The bodies of the dogs are based on a model by DeepMind, see `THIRD-PARTY.md`.

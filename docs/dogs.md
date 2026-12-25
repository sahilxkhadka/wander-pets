# How the dogs are made

None of the dogs is a photo or a video of a real dog, and none was made by an image generator. They are painted by the code in this repository, hair by hair.

## The five

|            | Coat                                    | At home in       |
| ---------- | --------------------------------------- | ---------------- |
| **Shadow** | Black and tan, long and fluffy          | Snowy pines      |
| **Bodhi**  | Tan and white, with a curled tail       | Summer meadow    |
| **Rusty**  | Red-brown with a white blaze            | Autumn woods     |
| **Tiger**  | Brindle, short                          | Living room      |
| **Toffee** | Fawn, with a brown nose and white chest | Beach at sunrise |

They look like street dogs, because they were made after five of them.

## From a skeleton to a film

1. **A body.** It starts from the open dog model of [dm_control](https://github.com/google-deepmind/dm_control). Every dog gets its own proportions, head, ears and tail (`painter/body.js`, `painter/five.js`).
2. **A trick.** A trick is a short script: put the weight back, lift this paw, look up, wait. The actor in `moves/motion.js` turns that into bones, with paws that stay where they stand, a head that follows you, breath, and a tail that has a will of its own.
3. **A coat.** 70,000 to 120,000 hairs grow from the skin, each with its own length, direction, curl and two colours (`painter/coat.js`).
4. **Light.** For every hair that can be seen: how much sky it sees, whether the sun reaches it through the other hairs, how it shines (`painter/light.js`, `painter/fur.c`). One picture takes about a tenth of a second for a dog this size, on an ordinary processor.
5. **The place.** The five places are renders of 3D scenes made for this project. The light of a place falls on the dog, and the shadow of the dog on the place.
6. **A film.** The pictures become a film with a see-through background, or small pixels with 31 colours. A dog has 29 clips.

`npm run paint` does all of this, see [tools/paint](../tools/paint).

## Why films, and not 3D?

The first version was live 3D, and it is still here as the look `live`. A dog with real fur wants a good graphics card the whole time. A film of the same dog costs a phone nothing worth mentioning, and it can have hair that no graphics card could draw live. What gets lost is looking around the dog.

Films of dogs usually look like films: they repeat, and they jump where one ends and the next begins. Here every clip ends in exactly the picture in which the next one begins, and the page decides each time anew what comes next. So the dog has a will of its own.

## What makes a dog look real

We got a lot of this wrong first. In short:

- **Compare with a real dog**, from the same side, in the same pose, at the same size. In small pixels alone, mistakes look acceptable.
- **Proportions come before fur.** Necks are thicker than one thinks, and chests deeper.
- **The face:** widest at the cheekbones, then it narrows to a broad, blunt muzzle with a chin. Eyes are small, no wider than a seventh of the head, and have lids. Thick dark rims around them make a toy.
- **Calm.** A real dog keeps its back still when it wags. Hips that swing too fast look like a machine.
- **A dog looks at you over its nose**, and it sits down where it stands.
- **Shadows are soft**, and there is always one where a paw touches the ground.

## Home-made dogs

The page, Chrome and VS Code let people make their own dog. `painter/own.js` turns the choices into the same kind of description that the five have, and the same painter does the rest, on the computer of the person who made it. A web page needs under four minutes for all clips, and the dog comes alive after about fifteen seconds.

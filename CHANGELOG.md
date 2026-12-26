# Changelog

One version counts for everything in this repository. The [VS Code extension](extensions/vscode/CHANGELOG.md) also has a list of its own.

## Next

- Lighter shadows on the web page: under the photo of the dog, which darkened the buttons below it on a phone, under the code and the pictures of the extensions, and under the small dogs on the buttons.
- On a phone, nothing shows behind the photo of the dog any more while one scrolls: not above it and not round its corners.

## 1.5.1

- A new spin, learned from real dogs. The dog walks forward on a small circle, bent like a C, with its nose in front and its hind paws under it. Its legs do not cross any more: before, they went right through each other. All looks have it, in Chrome, in VS Code and on the web page.
- Dogs that you have made learn the new spin by themselves. In VS Code their pictures are painted anew for it, once, in the background.
- The button for the trick shows the dog while it turns.

## 1.5.0

The dogs have a name of their own now, and everything has a new look.

**For everybody**

- This was "Good Dog", and it is **Wander Pets** now: the packages, both extensions, the web page and the repository. Dog codes from before can still be used.
- A new logo: a W that walks. All icons are made from it.
- The extensions are new ones to Chrome and VS Code because of the name. Remove Good Dog when you install Wander Pets, or you have two dogs. Copy the codes of your own dogs first: they do not move over by themselves.

**The web page and Chrome**

- A new look, in the colours of the place where the dog is, by day and by night.
- The dog is a large photo that moves. The other dogs are portraits beside it, and a ring goes around the one that is there.
- Every trick button shows the dog in the middle of that trick, on its own shadow.
- The panel of Chrome has a line between the dog and the page that grows while the time runs.
- Both need a browser from 2024 or newer (Chrome 123).

**React**

- New: `cutout` shows the dog alone, on whatever your page has behind it. It works with every look and with home-made dogs.
- New: `<TrickPicture />`, the dog in the middle of a trick, for buttons.
- `places.css` has colours for the night, too, and five more: `--wander-edge`, `--wander-deep`, `--wander-on-accent`, and `--wander-strong` with `--wander-on-strong` for a main button. The living room is green now instead of purple.

## 1.4.0

The first open-source version. Everything is in one repository now, written anew in React where there is something to click.

**For everybody**

- A dog that you make gets the same realistic fur as the five: in Chrome, in VS Code and on the web page. It is painted on your own computer, in under four minutes and without a graphics card. It comes alive after about fifteen seconds, and learns the rest while you watch.
- One share code for all three: a dog from Chrome can move to VS Code and to the web page.
- A new web page: five dogs in four looks, all tricks, your own dogs, and links that carry a dog to somebody else.

**React**

- New: `@wander-pets/react` with `<WanderPet />` and `<DogEditor />`, `@wander-pets/assets` with the films and pictures, `@wander-pets/engine` for pages without React.

**Chrome**

- After a jump or a run the picture could go on drifting during the next tricks. Now the camera comes back and stays.
- Reminders show the face of a dog that you made. Before, they showed a paw.

**VS Code**

- New: _Make Your Own Dog_.
- Names of agents that need you are easier to read in light themes.
- With new versions of git the dog could not remember the code of a project before its first commit. Now it can.

**For people who make dogs**

- The painter is written in JavaScript and WebAssembly now and needs nothing but Node: `npm run paint`. It is seven times faster than before.
- Bodhi is painted anew. A white line on its thigh is gone.

## Before

Good Dog for Chrome 1.0 to 1.2 and Good Dog for VS Code 1.0 to 1.3 came before this repository.

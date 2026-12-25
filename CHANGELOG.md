# Changelog

One version counts for everything in this repository. The [VS Code extension](extensions/vscode/CHANGELOG.md) also has a list of its own.

## 1.5.0

The dogs have a name of their own now, and everything has a new look.

**For everybody**

- This was "Good Dog", and it is **Wander Pets** now: the packages, both extensions, the web page and the repository. Dog codes from before can still be used.
- A new logo: a W that walks. All icons are made from it.
- The extensions are new ones to Chrome and VS Code because of the name. Remove Good Dog when you install Wander Pets, or you have two dogs. Copy the codes of your own dogs first: they do not move over by themselves.

**The web page**

- New from the ground up. The dogs stand on plain coloured paper, as in a photo studio, and the others wait behind the one in front. Click one and it comes forward.
- The tricks are words that you click.
- With "Background" you see a dog in the place where it lives.

**Chrome**

- New from the ground up: paper in the colours of the place where the dog is, by day and by night, with new type and new icons.
- Buttons are keys now. They stand above the page and go down when you press them.
- The buttons for tricks show your dog doing the trick.
- You choose a dog by its photo, and a look by a picture of what it does to the dog.
- Chrome 123 or newer is needed.

**React**

- New: `cutout` shows the dog alone, on whatever your page has behind it. It works with every look and with home-made dogs.
- New: `<TrickPicture />`, the dog in the middle of a trick, for buttons.
- `places.css` has colours for the night, too, and three more: `--wander-edge`, `--wander-deep` and `--wander-on-accent`.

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

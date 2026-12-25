# Changelog

One version counts for everything in this repository. The [VS Code extension](extensions/vscode/CHANGELOG.md) also has a list of its own.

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

Wander Pets for Chrome 1.0 to 1.2 and Wander Pets for VS Code 1.0 to 1.3 came before this repository.

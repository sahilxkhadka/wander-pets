# What could come next

These are ideas, not promises. Take one, or bring your own: say so in [an issue](https://github.com/sahilxkhadka/wander-pets/issues), so that nobody does the same.

## Good to begin with

- **A new trick.** Nodding, yawning, chasing its tail, offering the left paw. [The guide](docs/add-a-trick.md) goes through it step by step.
- **More words for VS Code.** Coding agents get new ones all the time. `extensions/vscode/page/scenes.js` says which scene goes with which word.
- **Other output that names a line.** If the VS Code dog does not find the place in what your test program prints, add a piece of that output to `extensions/vscode/test/printed/` and teach `src/nose.ts` to read it.
- **Try it where we could not.** Windows, macOS, Safari, computers with a good graphics card, screen readers. What did you see?
- **Another language** for the page and the extensions. All texts are English now, and they are still written where they are used.

## Larger things

- **More breeds.** Long ears, short legs, a flat face: every one of them asks something new of the bodies. See [add a dog](docs/add-a-dog.md).
- **Two dogs at once** that notice each other.
- **More days to celebrate.** The pixel dogs wear hats at Christmas and New Year. Kukur Tihar in Nepal, the day on which dogs are thanked with a garland and a tika, would suit them even better.
- **Which prompt broke it?** The VS Code dog finds the change that broke a test. It could also say which request to the agent made that change.
- **More agents.** Claude Code is followed closely, Codex and Gemini by what they show. Others are only guessed.
- **Wander Pets for other frameworks.** The engine does not know React. A small wrapper for Vue, Svelte or a custom element would be enough.
- **Home-made dogs that are painted beforehand**, so that a web page can bring its own dog along, and nobody has to paint it again.

## What it will not become

- Something that sends data anywhere, wants an account or shows advertisements.
- Something that nags. The dog may ask for a walk once, not three times.
- Heavy. See [how it stays light](docs/staying-light.md).

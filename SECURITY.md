# Security

**Found a hole?** Please do not open an issue for it. [Report it in private](https://github.com/sahilxkhadka/wander-pets/security/advisories/new): only the maintainers can read that. Say what happens, and how to make it happen. You will hear from us, and we will name you in the release that closes it, if you like.

Only the latest version gets fixes.

## What to look at

Wander Pets talks to nobody: there is no server, no account and no tracking. What could still go wrong is this.

- **Dogs from others.** A dog can come from a code or from a link. `clean()` in [`packages/engine/src/dogs/own.js`](packages/engine/src/dogs/own.js) lets through only what a dog is made of.
- **The Chrome extension** has the permissions `sidePanel`, `storage`, `alarms`, `notifications` and `idle`. It cannot see any web page, and its content security policy lets it talk only to itself.
- **The VS Code extension** runs the command that failed again, in a copy of the project, to find the change that broke it. It asks before it does that for the first time, and it runs nothing in a folder that you have not trusted. It reads what Claude Code writes down in `~/.claude`, but never its keys. What it takes from a terminal or a file is shown as text, never as HTML.

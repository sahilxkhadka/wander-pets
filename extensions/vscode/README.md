# Wander Pets

**Claude Code says "Simmering…", and your dog puts on a chef's hat.** It acts out what your coding agent is doing, calls you when the agent needs you, and when a test breaks, it finds out which change did it.

![Claude Code fixes a bug in the terminal. The dog stirs a pot, watches the test lamp, brings back a ball, and calls when Claude asks for permission.](images/demo.gif)

It is made for people who already have a lot running. Until there is something to do, only 20 KB of it are loaded. There is nothing to set up, and nothing leaves your computer.

## While your agent works

**It acts out the words.** The dog knows more than 300 of the words that Claude Code shows while it works, and has 50 small pixel scenes. It moonwalks, sails, herds sheep, waits for an egg to hatch or meets a goose. Words you have made up yourself get a scene too.

![Fifteen of the scenes, among them Simmering, Moonwalking, Orbiting, Enchanting, Herding and Sailing](images/verbs.png)

**It does not stop.** The dog performs for as long as Claude works. When Claude thinks for long, the dog goes on to other words, so that a turn of ten minutes takes it through some thirty scenes. The panel of Claude Code keeps its words to itself, so there the dog picks its own from the same 187.

**It shows the work.** With glasses on it reads the file that Claude reads. When Claude runs your tests, a lamp beside the dog turns green or red. Below it stands what is going on: _runs npm test_, _reads cart.js_.

**It calls you.** When the agent waits for an answer, the status bar turns yellow and says so, with the question: _Claude needs you: may it change README.md?_ One click takes you to the right terminal.

**It tells you how it went.** _Claude is done: npm test passes, 3 files changed, 4 min._ If nothing was tested, or not since the last change, it says that too. And if Claude is stuck, because the model does not answer for example, the dog tells you why, so that you do not wait for nothing.

**Every agent has its own dog.** With three sessions of Claude Code in a project there are three dogs, as far as the side bar has room for them, and a puppy for every helper that one of them sends out.

**It looks further.** While nobody works in this project, the dog shows what Claude Code does in others on this computer, with the name of the folder. Those never call you here.

**And it has a life of its own.** Between two turns it strolls about, follows its nose and fetches its ball. Click a dog to pet it. Click beside it to throw a ball, and it brings the ball back. At Christmas and New Year it wears a hat.

Claude Code is followed most closely. Codex and Gemini are followed by what they show in the terminal: when they are at work, what they run, when they ask, when they are done. The dog also looks for the same signs in Aider, Amp, Auggie, Copilot, Crush, Cursor, Droid, Goose, opencode and Qwen, but that has not been tested with the programs themselves.

## The diary

The dog keeps a diary of your days. The line below it says how today is going, and a click on it opens the rest.

![The diary: a streak of 33 days, the lines of two weeks by hand and by Claude, half a year in squares, and badges](images/diary.png)

- **A streak** that knows what a weekend is: up to two days off in a row do not end it.
- **Lines written**, by hand and by Claude, for each day. A line counts when it is new in its file. Blank lines do not count, and neither does moving a line in or out. Nothing listens to your typing for that: the dog compares when you save. So by hand means saved in this editor, and what is pasted, completed or written by an agent inside the editor counts too. What git or an agent in the terminal writes to the disk does not count as yours. Claude's lines are those of its editing tools. In a project with git, what its helpers and its shell commands write counts too: the dog asks git a few seconds later how many lines are new, and leaves out the files you have saved meanwhile and what a pull or another branch brings.
- **17 badges**, from the first walk to a streak of 100 days, and an album of the scenes you have seen.
- **Bones**, one for every new day, for every badge, and for everything that broke and works again. _Give a bone_ throws the dog one.

There is one diary for all your projects. It holds only dates, numbers, badges and scenes, no code and no names of files, and stays on your computer, or on the other one if you work over Remote. The setting `wanderPets.diary` turns it off. To begin a new one, delete `diary.json` in the folder `User/globalStorage/wander-pets.wander-pets` of VS Code.

## When something breaks

It does not matter who wrote the changes, you or an agent, and who ran the test. The dog needs a terminal, a command that fails, and git.

**Fetch.** When a test, a build or any other command fails in the terminal, the dog in the status bar has the place already: `cart.test.js:10`. Press `Ctrl+Alt+J` (`Cmd+Alt+J` on a Mac), also from inside the terminal, and you are there, with the message next to the line. Press it again for the next one.

![The line that broke, with the message next to it](images/line.png)

**Remember.** When a test or build passes, whether you or Claude Code ran it, the dog remembers the code. When it fails later, _What changed_ shows only what is different since then, also when you have not committed anything. _Take files back_ brings single files back to when it worked, and can be undone.

**Track it down.** The dog copies your project to a temporary folder and runs the command there, each time with some of your changes, until it knows which one breaks it. Your own files stay as they are. One wrong line among 15 changed files took 8 runs and 7 seconds in our test project. If it is not your changes at all, it tells you that too.

**Where was I?** After a break of 45 minutes the dog offers the last places you were at, what was still failing, and the note you left for yourself.

## Where the dog lives

Open _Wander Pets_ at the bottom of the Explorer. Pull the view higher and the dog grows. The two buttons above it bring another dog, or another look: small or large pixels, dots in the colour of your text, or letters in your editor font. If you keep the view closed, the status bar still calls you and still knows what broke.

![Bodhi, Shadow, Rusty, Tiger and Toffee, and the same dog on a light theme, in large pixels, in dots and in letters](images/dogs.png)

## Make your own dog

Your own dog can live there too. _Make Your Own Dog_ opens a page where you choose its size, legs, build, muzzle and fur, its markings and colours, ears, tail, eyes, nose and collar. The dog beside it is painted hair by hair and follows every change in less than a second.

![A golden dog with upright ears, and beside it everything that can be chosen](images/maker.png)

Then it moves in. All its tricks are painted once, on your computer, by a process that gives way to everything else: that takes three minutes on one processor core, and you can go on working or close VS Code meanwhile. From then on your dog costs no more than one of the five, and its puppies look like it.

A short share code takes a dog to somebody else, to Wander Pets for Chrome, or to the web page.

## It stays out of the way

People already have a lot running in their editor, and an agent on top. The dog sleeps until a command runs or an agent writes something down.

| Measured in VS Code 1.151                                           | Without            | With Wander Pets |
| ------------------------------------------------------------------- | ------------------ | ---------------- |
| Time to start, once VS Code is ready                                |                    | 2 to 6 ms        |
| Memory of the extension host                                        | 41.0 MB            | 40.9 MB          |
| Processor time in 30 seconds of rest                                | 0.26 s             | 0.26 s           |
| Processor time while typing 336 letters                             | 0.99 s             | 0.97 s           |
| Processor time while 32 MB run through the terminal                 | 0.20 s             | 0.20 s           |
| All of VS Code while Claude Code works in its terminal, view closed | 10.4 % of one core | 10.5 %           |

With the view closed the differences are smaller than what changes from one run to the next. Nothing listens to your typing. The drawn dog is loaded only when you open its view. Then it takes about 50 MB of memory. On a computer without a graphics card all of VS Code used about 5 % of one processor core while an agent worked and the dog performed, and 3 % with `wanderPets.motion` set to `calm`.

When nobody works, a dog that finds something to do by itself takes about 4 %. Four minutes after the last sign of you it lies down and sleeps, and costs nothing. While another window is in front it moves only when an agent is at work, at half the pace. When the view is closed there is no dog at all.

## What it knows about your code stays with you

- Nothing goes to the internet. No account, no telemetry, no AI.
- To follow Claude Code, the dog reads what Claude Code itself writes down on your computer in `~/.claude`, and in folders beside it such as `~/.claude-work`: the small files that say whether a session is at work, and the log of the sessions. It changes nothing there and installs no hooks. If you do not want that, turn off `wanderPets.followAgents`.
- To count lines, it asks git what has changed. Only the number is kept.
- It writes nothing into your git repository: no commits, no stash, no branches, no hooks. What it remembers is in VS Code's own storage for the folder. Files that git ignores and new files over 1 MB are left out. When it has grown to 200 MB, the dog starts afresh.
- Tracking runs your own command again, so it asks you the first time for each command. If the command does something outside of the project, such as writing to a database, it does that every time.
- In folders you have not trusted it only follows your agents and takes you to the line. It remembers no code and runs nothing.

## If the dog does nothing

Click the dog in the status bar and choose _What does the dog see?_, or run _Wander Pets: What Does the Dog See?_. It opens a page that says what keeps the dog still and which sessions of Claude Code it has found. The usual reasons:

- **Animations are off in your system.** Then the dog holds still, until you set `wanderPets.motion` yourself.
- **Claude works somewhere else**: in the cloud, in WSL while VS Code has a Windows folder open, or on another computer. The dog sees only what runs where the extension runs.
- **The setting is `calm`.** Then it moves for a few seconds with each piece of news.

If that does not help, put the page into an [issue](https://github.com/sahilxkhadka/wander-pets/issues). It names folders by their last part only, and holds no code.

## Good to know

- It finds the line in what Jest, Vitest, Mocha, node:test, Bun, ESLint, TypeScript, pytest, unittest, mypy, Ruff, Go, Rust, Java, C and C++, C#, Ruby and PHP print, and in most other output that names a file and a line. VS Code tasks and watch modes work too.
- It hears the terminal through VS Code's shell integration, which is on by itself in bash, zsh, fish and PowerShell. The old Windows Command Prompt does not have it.
- Remembering and tracking need git. Fetching and following an agent do not.
- Tested with Claude Code 2.1, Codex 0.180 and Gemini CLI 0.74 in the terminal. The panel of Claude Code runs the same program, which writes the same files. There the dog can know what Claude does, but not which word it shows, so it picks words of its own. This was tested with Claude Code started the way its panel starts it, not with the panel itself.
- While an agent is at work, a click on the dog in the status bar goes to that agent. Otherwise it opens the menu.
- If you have your own list in the setting `terminal.integrated.commandsToSkipShell`, add `wanderPets.fetch` to it, so that the key works inside the terminal.

## Try it

For Cursor, Windsurf, VSCodium and others it is on [Open VSX](https://open-vsx.org/extension/wander-pets/wander-pets).

For VS Code itself it is on the [Marketplace](https://marketplace.visualstudio.com/items?itemName=wander-pets.wander-pets).

For people who work on it. In the [repository](https://github.com/sahilxkhadka/wander-pets), after `npm install`:

```sh
npm run package -w wander-pets
code --install-extension extensions/vscode/wander-pets-vscode-*.vsix
```

Or open the repository in VS Code and press `F5`: a second window opens with the extension in it, and after a change _Developer: Reload Window_ is enough there. A file `wander-pets-vscode-….vsix` of every pull request is on the page of its CI run, under "Artifacts".

## Commands

All of them are in the Command Palette under _Wander Pets_, and most of them in the menu that opens when you click the dog.

| Command                             | What it does                                                             |
| ----------------------------------- | ------------------------------------------------------------------------ |
| Take Me to What Broke               | Opens the line that broke. `Ctrl+Alt+J` or `Cmd+Alt+J`                   |
| What Changed Since It Last Worked   | Compares your code with the last time it worked                          |
| Track Down the Change That Broke It | Tries your changes in a copy until it is found                           |
| Take Files Back to When It Worked   | You choose which ones                                                    |
| Undo Taking Files Back              |                                                                          |
| Remember the Code as It Is Now      | When you have seen for yourself that it works                            |
| Where Was I?                        | The last places you were at                                              |
| Leave a Note for Next Time          | It is shown when you come back                                           |
| Never Mind                          | Forgets what is broken                                                   |
| Go to the Agent That Needs You      | Or to the one that is at work, if nobody is needed                       |
| Show the Diary                      | Streak, lines, badges and scenes. Also a button above the dog            |
| Give the Dog a Bone                 | If there is one left                                                     |
| Another Dog                         | The next of the five, or one that you made. Also a button above the dog  |
| Another Look                        | Small pixels, large pixels, dots or letters. Also a button above the dog |
| What Does the Dog See?              | What keeps it still, and which sessions of Claude Code it has found      |
| Make Your Own Dog                   | Opens the page where you make, change, pass on and remove your dogs      |

## Settings

| Setting                          |                                                                                                                                                                                                                                                                           |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `wanderPets.dog`                 | Which of the five dogs you see, or `own` for the one that you made                                                                                                                                                                                                        |
| `wanderPets.look`                | How it is drawn: `pixels`, `large`, `dots` or `code`                                                                                                                                                                                                                      |
| `wanderPets.name`                | Another name for one of the five                                                                                                                                                                                                                                          |
| `wanderPets.motion`              | `lively`: it performs for as long as an agent works, and finds something to do in between. `calm`: it moves for a few seconds when something new happens. `still`: nothing moves by itself. Until you choose one, the dog holds still if your system asks for less motion |
| `wanderPets.followAgents`        | Turn following Claude Code and other agents off                                                                                                                                                                                                                           |
| `wanderPets.remember`            | Turn remembering off                                                                                                                                                                                                                                                      |
| `wanderPets.showMessageInEditor` | Turn the message next to the line off                                                                                                                                                                                                                                     |
| `wanderPets.diary`               | Turn the diary off                                                                                                                                                                                                                                                        |
| `wanderPets.welcomeBackAfter`    | Minutes until _Where was I?_, 0 for never                                                                                                                                                                                                                                 |

## Thanks

The bodies of the dogs are based on the dog model of [dm_control](https://github.com/google-deepmind/dm_control) by DeepMind, which is under the Apache License 2.0. Three.js moves them, and the page of the dog maker is built with React. See `THIRD-PARTY.md`.

Wander Pets is [open source](https://github.com/sahilxkhadka/wander-pets) under the MIT License. Tricks, scenes and dogs from others are welcome.

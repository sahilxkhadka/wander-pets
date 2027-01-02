# Changelog

## 1.9.2

For everybody whose dog only sat there and looked at them while Claude worked.

- **It goes on in a window in the back.** Until now it held still as soon as another window was in front, even when it could be seen beside that one. Now it goes on at half the pace for as long as an agent works.
- **It says when your system keeps it still.** If animations are turned off in Windows, macOS or Linux, the dog holds still. Now it says so above its picture, and asks once whether it may move all the same.
- **It sees more of Claude Code.** Also sessions in any terminal of the window, whatever folder they are in, in the folder around the open one, with no folder open, in a folder whose name is written with other capitals, and of versions that do not say themselves whether they are at work. It also notices a Claude Code that is used for the first time after VS Code has started, and it knows the folder that `claudeCode.environmentVariables` names.
- **It looks in every folder of Claude Code.** Somebody with two accounts has one for each, such as `~/.claude-work`, and the dog knew only the first. And when Claude Code leaves no file about a session, its log is enough.
- **Claude Code in other projects.** While nobody works in this one, the dog shows what Claude does elsewhere on this computer, with the name of the folder.
- **More of Claude's lines count.** Those that Claude writes with shell commands and through its helpers were missing from the diary. In a project with git they count now, a few seconds later than the others.
- **_What Does the Dog See?_** is a new command, also in the menu of the dog in the status bar. It says what keeps the dog still, which sessions of Claude Code it has found and what they say, in words that you can copy into a bug report.
- When the computer has too much to do, the dog rests for 15 seconds instead of a minute.

## 1.9.0

A dog with more to do, and a diary.

- **It goes on for as long as Claude does.** Until now the dog played one scene for a whole turn and moved less and less, and beside the panel of Claude Code, which does not tell it a word, it soon stood still. Now it performs every few seconds and takes another word about every twenty seconds, from all 187 that Claude Code uses. On battery it goes on at half the pace instead of standing still.
- **A life of its own.** When nobody has a job for it, it strolls about, follows its nose, fetches its ball or asks for a paw. It falls asleep four minutes after the last sign of you, and wakes up when you save a file or come back to the window.
- **A diary.** Your streak, where up to two days off in a row are fine, the lines written by hand and by Claude, how long your agents worked, half a year at a glance, 17 badges, and an album with a picture of every scene you have seen. _Show the Diary_ opens it, and so does a click on the line below the dog. It holds only dates, numbers, badges and scenes, and stays on your computer. `wanderPets.diary` turns it off.
- **Bones.** There is one for every new day, for every badge, and for everything that broke and works again. _Give a bone_ below the dog throws it one.
- If you liked the dog better the way it was, set `wanderPets.motion` to `calm`.

## 1.8.0

- Nothing new in VS Code. The web page and the Chrome extension have a switch between light and dark; in VS Code the dog follows your theme.

## 1.7.0

- A new icon: a dog with its nose to the wind.

## 1.6.1

- Nothing new in VS Code. The dogs of the web page and of the Chrome extension run more naturally.

## 1.6.0

- More natural tricks. The dogs and puppies sit down, lie down and get up step by step, jump off with their hind legs, let their legs go loose when they roll over, and shake themselves from the nose to the tail.
- The pictures of your own dogs are painted anew for it, once, in the background.

## 1.5.1

- A new spin, learned from real dogs: forward on a small circle instead of on the spot, bent like a C, and without crossing its legs. Puppies do it, too.
- The pictures of your own dogs are painted anew for it, once, in the background.

## 1.5.0

A name of its own.

- "Good Dog" is **Wander Pets** now, with a new icon: a W that walks. Commands and settings begin with `wanderPets`.
- To VS Code this is another extension. Remove Good Dog, or you have two dogs in the side bar. Your settings and your own dogs do not move over by themselves, but the codes of your dogs still work.
- The page _Make Your Own Dog_ has new buttons and sliders.

## 1.4.0

Make your own dog.

- A new page, _Make Your Own Dog_: size, legs, build, muzzle and fur, markings and colours, ears, tail, eyes, nose and collar. The dog on it is painted with the same realistic fur as the five and follows every change.
- Your dog moves into the side bar with all tricks, all looks, and puppies that look like it. It is painted once, in the background, at the lowest priority.
- Share codes: a dog can come from Wander Pets for Chrome or from the web page, and go there.
- The code is open source now, together with the Chrome extension and the dogs for React.
- With new versions of git the dog could not remember the code of a project before its first commit. Now it can.
- In light themes the names of agents that need you, or that are stuck, are easier to read.
- In themes with high contrast a message with three buttons fits into the view again.

## 1.3.0

The dogs look much more like real dogs.

- All five dogs and their puppies are drawn anew: bodies with the bones and the proportions of a real dog, faces with eyelids, brows, lips and nostrils, a coat of up to 120,000 single hairs, soft daylight, and pixels half as large as before.
- They move like dogs. They sit down where they stand, walk their front paws forward to lie down, sleep curled up on one hip, and look at you over their noses. Walking, wagging, jumping, spinning and sitting down have twice as many pictures a second.
- A soft shadow where their paws touch the ground.
- What they wear and carry fits them better: glasses that you can see their eyes through, headphones on their ears, and the ball in the mouth instead of beside it.
- A new icon: Rusty, as a painting.
- The larger pixels are still there, as the new look _Large pixels_.
- The package is larger, because of the finer pictures. As before, only the dog that you see is loaded, and only when its view is open.

## 1.2.0

The dog follows Claude Code and other coding agents.

- It acts out the words that Claude Code shows while it works, _Simmering_ or _Moonwalking_, and what Claude does: reading, searching, writing, running tests. 50 small pixel scenes, with hats, tools and weather.
- When an agent needs you, the status bar turns yellow and says what it asks. One click goes to its terminal. When it is done, you see how it went: tests, changed files, time. When it is stuck, you see why.
- Another dog for every further agent, and a puppy for every helper.
- Tests that Claude Code runs count: when they pass, the dog remembers the code, and when one still fails at the end, it has the line that broke.
- Codex and Gemini are followed by what they show in the terminal.
- Click beside the dog to throw a ball. Before, it came to where you clicked.
- A hat at Christmas and New Year.
- New settings: `wanderPets.motion` (calm, lively or still) and `wanderPets.followAgents`.

## 1.1.0

The dogs are pixel art now, in place of the films of 1.0.0.

- They stand in front of your own theme, light, dark or high contrast. Where a dog would get lost against it, it gets an outline.
- Even in the low view that VS Code opens at first, there is the whole dog, the place that broke as a link, and the button to track it down. Pull the view higher and the dog grows.
- The dog walks through the view: it trots in, sniffs from side to side while it tracks, and comes to where you click.
- Small signs beside it: a red exclamation mark while something is broken, a heart when you pet it, _z z_ when it sleeps.
- Two buttons above the dog bring another dog, or another look: pixels, dots, or letters in your editor font.

## 1.0.0

The first version: fetch the line that broke, remember when it last worked, track down the change that broke it, take files back, and find your place again after a break. With five dogs.

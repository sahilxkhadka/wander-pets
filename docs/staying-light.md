# How it stays light

People have a dog open beside their work, the whole day. So what counts is not only how fast it is, but how much it does while nobody looks.

## The rules

1. **Hold still.** Between two moves the dog is a picture, and nothing runs: no video, no timer for every frame, no `requestAnimationFrame`.
2. **Notice when nobody is there.** 25 seconds after the last sign of somebody, the dog only moves now and then: every 22 to 42 seconds. After two and a half minutes it goes to sleep. Then it takes a breath or two every half minute.
   In VS Code a lively dog goes on for longer, because there it is what people look at while they wait: for as long as an agent works, and for four minutes after the last sign of somebody. On battery it does half as much. In a window in the back that can still be seen it goes on at half the pace while an agent works, and otherwise holds still. When the computer has too much to do it rests for 15 seconds. `wanderPets.motion` makes it calm or still for good.
3. **Stop when out of sight.** Scrolled away, in another tab or in a closed panel, it does nothing at all.
4. **Load late.** Every look is a file of its own, and a clip is fetched when the dog wants to play it.
5. **Take the lighter way when it is too much.** With the look `auto`, a weak or busy computer gets pixels instead of films. The looks that are drawn while they move get coarser before they give up.
6. **Respect other work.** Painting a home-made dog in a browser uses half of the cores at most, and never more than three, or two on a phone. In VS Code it uses one, at the lowest priority of all.
7. **Hold still for people who want that.** If the system asks for less motion, nothing moves by itself. In VS Code the dog says so, and the setting `wanderPets.motion` overrules it.

## The numbers

The side panel of Chrome with one dog, in percent of one processor core and in MB of memory, on a computer without a graphics card. With one, less is left for the processor.

|                       | Filmed, processor | Filmed, memory | Pixel art, processor | Pixel art, memory |
| --------------------- | ----------------: | -------------: | -------------------: | ----------------: |
| Panel closed          |               0 % |         410 MB |                0.2 % |            413 MB |
| Somebody is there     |             8.1 % |         454 MB |                3.0 % |            441 MB |
| One trick after other |            25.5 % |         477 MB |               12.1 % |            458 MB |
| Nobody is there       |             0.8 % |         451 MB |                0.1 % |            442 MB |
| Asleep                |             1.4 % |         452 MB |                1.2 % |            446 MB |

This is all of Chrome, so the memory of the dog is the difference to the first row: about 40 MB filmed, 30 MB in pixels. The numbers of the VS Code extension are in [its readme](../extensions/vscode#it-stays-out-of-the-way).

## Measure it yourself

```sh
npm run build -w wander-pets-chrome
npm run measure -- film
npm run measure -- pixel
```

It opens the panel in a browser window of its own and adds up all processes of that browser, for about three minutes. This works on Linux only, and only on a computer that does nothing else. Compare your change with `main` on the same computer: the numbers of another one mean nothing.

## Where it is easy to spoil

- A CSS animation that never ends keeps the browser drawing, however small it is.
- `backdrop-filter`, large blurs and shadows over a video are worked out again for every picture of it.
- Colours from `light-dark()` or variables in a `transition` are mixed anew for everything on the page, picture by picture. The page changes them at once when the dog goes to another place.
- A canvas that is copied to another one waits for the graphics card. The curtain between two looks is a copy of the elements, not of what they show.
- A video that somebody waits for with `requestVideoFrameCallback` must not be emptied: Firefox then draws nothing more on the whole page. `player/video.js` calls everything off first.
- `setInterval` wakes the processor also when there is nothing to do. The routine sets one timer, for the moment when something happens next.
- Moving the camera while a film plays costs as much as the film. It moves only when a dog comes near the edge of the picture.

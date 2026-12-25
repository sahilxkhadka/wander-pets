# The logo of Wander Pets

<p align="center">
  <img src="icon.svg" alt="A dark letter W on a green tile. Its left arm is a tail, its right arm a neck with the head of a dog and a red ear." width="160" />
</p>

The W is the dog: two feet on the ground, the tail up, looking where to wander next.

## Which file

| File                               | For                                                                         |
| ---------------------------------- | --------------------------------------------------------------------------- |
| `logo.svg`, `logo-night.svg`       | The name, on light and on dark. The mark is its first letter                |
| `icon.svg`, `icon-512.png`         | App icons, avatars, everything square from 48 pixels up                     |
| `icon-small.svg`                   | The same under 48 pixels: the mark is larger, with more room beside the ear |
| `mark.svg`                         | The mark alone, on light ground                                             |
| `mark-black.svg`, `mark-white.svg` | Where there is only one colour: a stamp, a sticker, engraving               |
| `logo-black.svg`, `logo-white.svg` | The name in one colour                                                      |

All of them are outlines, so no font is needed.

## Colours

| Name  | Hex       | RGB         | Where                          |
| ----- | --------- | ----------- | ------------------------------ |
| Leaf  | `#93c274` | 147 194 116 | The tile                       |
| Ink   | `#14231a` | 20 35 26    | The mark and the name          |
| Ear   | `#c4673f` | 196 103 63  | The ear, and nothing else      |
| Paper | `#f6f1e6` | 246 241 230 | The mark and the name at night |

On the web page and in the Chrome extension the ear takes the colour of the place where the dog is.

## Handle with care

- Leave as much room around it as the ear is high.
- The name is at least 90 pixels wide, or 24 mm in print. Below that, use the mark alone.
- Keep it whole: no other colours, no outline, no shadow, no mirror image. The dog looks to the right, to where the text goes on.
- The name is set in [League Spartan](https://github.com/theleagueof/league-spartan) (SIL Open Font License), like the headlines of the page.

## Change it

The outlines are four lines in [`packages/ui/src/mark.js`](../packages/ui/src/mark.js). Change them, then run

```sh
npm run brand
```

and every file here, the icons of both extensions and those of the page are made again. Nobody has checked yet whether the mark can be registered as a trademark: do that before you build a business on it.

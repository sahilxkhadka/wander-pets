# The logo of Wander Pets

<p align="center">
  <img src="icon.svg" alt="The head of a pale dog on a dark green tile, looking to the right. Its orange ear, its hair and its tongue blow in the wind." width="160" />
</p>

A dog with its nose to the wind. The ear, the hair and the tongue stream back, so it moves even when it stands still.

## Which file

| File                               | For                                                                   |
| ---------------------------------- | --------------------------------------------------------------------- |
| `logo.svg`, `logo-night.svg`       | The mark and the name, on light and on dark                           |
| `icon.svg`, `icon-512.png`         | App icons, avatars, everything square from 48 pixels up               |
| `icon-small.svg`                   | The same under 48 pixels: the mark is larger, with wider gaps and eye |
| `mark.svg`                         | The mark alone, on light ground                                       |
| `mark-black.svg`, `mark-white.svg` | Where there is only one colour: a stamp, a sticker, engraving         |
| `logo-black.svg`, `logo-white.svg` | The name in one colour                                                |

All of them are outlines, so no font is needed.

## Colours

| Name  | Hex       | RGB         | Where                                   |
| ----- | --------- | ----------- | --------------------------------------- |
| Pine  | `#1d4a3a` | 29 74 58    | The tile                                |
| Ink   | `#14231a` | 20 35 26    | The mark and the name                   |
| Ear   | `#c4673f` | 196 103 63  | Ear and tongue, on light                |
| Amber | `#e0824f` | 224 130 79  | Ear and tongue, on dark                 |
| Paper | `#f6f1e6` | 246 241 230 | The mark on the tile, the name at night |

On the web page and in the Chrome extension the ear and the tongue take the colour of the place where the dog is.

## Handle with care

- Leave as much room around it as the ear is high.
- The name is at least 90 pixels wide, or 24 mm in print. Below that, use the mark alone.
- Keep it whole: no other colours, no outline, no shadow, no mirror image. The dog looks to the right, to where the text goes on.
- The name is set in [League Spartan](https://github.com/theleagueof/league-spartan) (SIL Open Font License), like the headlines of the page.

## Change it

The outlines are in [`packages/ui/src/mark.js`](../packages/ui/src/mark.js). Change them, then run

```sh
npm run brand
```

and every file here, the icons of both extensions and those of the page are made again. Nobody has checked yet whether the mark can be registered as a trademark: do that before you build a business on it.

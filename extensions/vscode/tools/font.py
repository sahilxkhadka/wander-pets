"""Draws the three icons of the status bar and packs them into media/wander-pets.woff, and the dog as media/dog.svg.

VS Code only takes icons of its own from a font. They hardly ever change, so this is not part of the build:

    pip install fonttools skia-pathops
    python extensions/vscode/tools/font.py
"""

import math
from pathlib import Path as File

import pathops
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.svgLib.path import parse_path

MEDIA = File(__file__).resolve().parent.parent / "media"
FIRST = 0xE001  # the character of the first icon, as in package.json
CURVE = 0.5523  # turns four curves into a circle


# ---- shapes, on a square of 16 by 16 with y pointing down
def shape(svg):
    path = pathops.Path()
    parse_path(svg, path.getPen())
    path.simplify(fix_winding=True)
    return path


def oval(x, y, rx, ry=None, turn=0):
    ry = ry or rx
    cos, sin = math.cos(math.radians(turn)), math.sin(math.radians(turn))

    def at(a, b):
        return f"{x + a * rx * cos - b * ry * sin:.3f},{y + a * rx * sin + b * ry * cos:.3f}"

    k = CURVE
    return shape(
        f"M{at(1, 0)} C{at(1, k)} {at(k, 1)} {at(0, 1)} C{at(-k, 1)} {at(-1, k)} {at(-1, 0)} "
        f"C{at(-1, -k)} {at(-k, -1)} {at(0, -1)} C{at(k, -1)} {at(1, -k)} {at(1, 0)} Z"
    )


def add(*shapes):
    out = pathops.Path()
    pathops.union(shapes, out.getPen())
    return out


def cut(path, *holes):
    out = pathops.Path()
    pathops.difference([path], holes, out.getPen())
    return out


def move(path, dx):
    return path.transform(1, 0, 0, 1, dx, 0)


def mirror(path):
    out = path.transform(-1, 0, 0, 1, 16, 0)
    out.simplify(fix_winding=True)  # it runs the other way round now
    return out


# ---- the icons
HEAD = shape(
    "M4.7,5.2 C5,3.3 6.3,2.6 8,2.6 C9.7,2.6 11,3.3 11.3,5.2 C11.6,6.8 11.5,8.2 11.2,9.4 "
    "C11.2,12.2 10,14 8,14 C6,14 4.8,12.2 4.8,9.4 C4.5,8.2 4.4,6.8 4.7,5.2 Z"
)
NOSE = shape("M6.8,9.9 C6.8,9.3 9.2,9.3 9.2,9.9 C9.2,10.6 8.4,11.1 8,11.1 C7.6,11.1 6.8,10.6 6.8,9.9 Z")
FACE = cut(HEAD, oval(6.35, 7.1, 0.72, 0.82), oval(9.65, 7.1, 0.72, 0.82), NOSE)
FLOPPY = shape(
    "M4.3,3 C2.6,2.6 1.1,4.2 .9,6.6 C.7,8.8 1.2,10.6 2.2,10.7 C3.4,10.8 3.7,8.9 3.7,7.4 C3.7,5.8 3.9,4.4 4.3,3 Z"
)
UPRIGHT = shape("M5.4,4.4 C4.9,2.7 3.6,1 2.1,1.1 C.7,1.2 .1,3.3 .5,5.2 C.7,6.3 1.5,6.4 2,5.5 C2.4,4.8 3.4,5.6 4.4,7 Z")
EXCLAMATION = [shape("M14.3,6.6 L16,6.6 L15.7,11 L14.6,11 Z"), oval(15.15, 12.9, 0.95)]
PAD = shape(
    "M8,8 C9.9,8 10.9,9.6 12,10.8 C13.2,12.1 12.5,14.3 10.6,14.3 C9.6,14.3 9,13.8 8,13.8 "
    "C7,13.8 6.4,14.3 5.4,14.3 C3.5,14.3 2.8,12.1 4,10.8 C5.1,9.6 6.1,8 8,8 Z"
)
TOES = [
    oval(3.1, 7.6, 1.5, 2, -22),
    oval(6.1, 4.3, 1.55, 2.25, -8),
    oval(9.9, 4.3, 1.55, 2.25, 8),
    oval(12.9, 7.6, 1.5, 2, 22),
]

ICONS = {
    "wander-pets": add(FACE, FLOPPY, mirror(FLOPPY)),
    "wander-pets-alert": add(move(add(FACE, UPRIGHT, mirror(UPRIGHT)), -1.1), *EXCLAMATION),
    "wander-pets-track": add(*TOES, PAD),
}


# ---- the files
def glyph(path):
    """16 units become 1600, and y points up."""
    pen = TTGlyphPen(None)
    path.draw(TransformPen(Cu2QuPen(pen, 2, reverse_direction=False), (100, 0, 0, -100, 0, 1400)))
    return pen.glyph()


def font(icons):
    glyphs = {".notdef": TTGlyphPen(None).glyph(), **{name: glyph(path) for name, path in icons.items()}}
    out = FontBuilder(1600, isTTF=True)
    out.setupGlyphOrder(list(glyphs))
    out.setupCharacterMap({FIRST + i: name for i, name in enumerate(icons)})
    out.setupGlyf(glyphs)
    out.setupHorizontalMetrics({name: (1600, 0) for name in glyphs})
    out.setupHorizontalHeader(ascent=1400, descent=-200)
    out.setupNameTable({"familyName": "wander-pets", "styleName": "Regular"})
    out.setupOS2(sTypoAscender=1400, sTypoDescender=-200, usWinAscent=1400, usWinDescent=200)
    out.setupPost()
    out.font.flavor = "woff"
    return out


def svg(path):
    pen = SVGPathPen(None, lambda value: f"{value:.2f}".rstrip("0").rstrip("."))
    path.draw(pen)
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 16 16">'
        f'<path fill="currentColor" d="{pen.getCommands()}"/></svg>\n'
    )


if __name__ == "__main__":
    font(ICONS).save(MEDIA / "wander-pets.woff")
    (MEDIA / "dog.svg").write_text(svg(ICONS["wander-pets"]))

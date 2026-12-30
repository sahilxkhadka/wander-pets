// Everything that can be seen around a dog: small pictures made of letters, each letter a colour, a full stop is
// nothing. A picture has one or more frames. scenes.js says what a dog needs, effects.js and stage.js where it goes.
export const INK = {
  // f is the text colour of the theme, u a light and v snow that can be seen on it, e a sheet of paper
  k: '#2a2226',
  w: '#fbf7ef',
  l: '#cfd3d8',
  g: '#8f979f',
  d: '#535c66',
  r: '#e5484d',
  R: '#a3262b',
  o: '#f08c38',
  O: '#b85a17',
  y: '#ffd24a',
  Y: '#c99518',
  n: '#5bb95f',
  N: '#2f7d3b',
  t: '#3fbfb3',
  T: '#1f7f78',
  b: '#4b9ff0',
  B: '#2863b0',
  p: '#a874e8',
  P: '#6b3fb0',
  i: '#ff94b8',
  I: '#c85582',
  c: '#b9824f',
  C: '#744a26',
  s: '#f3dcb4',
  S: '#d9b27a',
};
const art = (s) =>
  s
    .trim()
    .split(/\n\s*\n/)
    .map((f) => f.trim().split(/\s*\n\s*/));

export const ART = {
  pot: art(`
.....kkkkkkkkkk.....
...kknnnNnnnwnnkk...
..knnwnnnnnnnNnnnk..
.kkkkkkkkkkkkkkkkkk.
kggggggggggggggggddk
kkkkkkkkkkkkkkkkkkkk
.kddggdddddddddddkk.
kkddggdddddddddddkkk
k.kdggdddddddddddk.k
.kkdgdddddddddddkkk.
..kddddddddddddddk..
..kddddddddddddddk..
...kddddddddddddk...
....kkddddddddkk....
......kkkkkkkk......

.....kkkkkkkkkk.....
...kknwnnnnNnnnkk...
..knnnnnNnnwnnnnnk..
.kkkkkkkkkkkkkkkkkk.
kggggggggggggggggddk
kkkkkkkkkkkkkkkkkkkk
.kddggdddddddddddkk.
kkddggdddddddddddkkk
k.kdggdddddddddddk.k
.kkdgdddddddddddkkk.
..kddddddddddddddk..
..kddddddddddddddk..
...kddddddddddddk...
....kkddddddddkk....
......kkkkkkkk......`),
  cup: art(`
.kkkkkkkkkkk....
kCCcCCcCCCCCk...
kwCCCCCCCCCwkkk.
kwwwwwwwwwwwlllk
kwlwwwwwwwwwk.lk
kwlwwrrwrrwwk.lk
kwlwrirrrrrwk.lk
kwlwwrrrrrwwlllk
kwlwwwrrrwwwkkk.
kwwwwwwrwwwwk...
.kwwwwwwwwwk....
..kkkkkkkkk.....`),
  laptop: art(`
..kkkkkkkkkkkkkkkk..
..kggggggggggggggk..
..kgggggggggggggdk..
..kggggwgggwggggdk..
..kgggwwwwwwwgggdk..
..kggggwgggwggggdk..
..kgggggggggggggdk..
..kgggggggggggggdk..
..kggddddddddddddk..
.kkkkkkkkkkkkkkkkkk.
klllllllllllllllllgk
.kkkkkkkkkkkkkkkkkk.

..kkkkkkkkkkkkkkkk..
..kggggggggggggggk..
..kgggggggggggggdk..
..kggggygggyggggdk..
..kgggyyyyyyygggdk..
..kggggygggyggggdk..
..kgggggggggggggdk..
..kgggggggggggggdk..
..kggddddddddddddk..
.kkkkkkkkkkkkkkkkkk.
klllllllllllllllllgk
.kkkkkkkkkkkkkkkkkk.`),
  paper: art(`
kkkkkkkkkkkkkkkkkkkkkk
keeeeeeeeeeleeeeeeeeek
kekkekekeeelekkkkkkeek
kekkekekkeeleeeeeeeeek
keeeeeeeeeeleggggggeek
keggggggeeeleeeeeeeeek
keeeeeeeeeeleggeeeeeek
keggekkkkeeleeeekkkkek
keeeekbnkeeleggekoskek
keggeknnkeeleeeekookek
keeeekkkkeeleggekkkkek
keggggggeeeleeeeeeeeek
keeeeeeeeeeleggggggeek
keeeeeeeeeeleeeeeeeeek
kkkkkkkkkkkkkkkkkkkkkk

.....kkkkkkkkkkkkkkkkk
.....keeeeeleeeeeeeeek
....keeeeeelekkkkkkeek
....keeggeeleeeeeeeeek
...keeeeeeeleggggggeek
...kegggeeeleeeeeeeeek
..keeeeeeeeleggeeeeeek
..keggggeeeleeeekkkkek
.keeeeeeeeeleggekoskek
.kegggggeeeleeeekookek
keeeeeeeeeeleggekkkkek
keggggggeeeleeeeeeeeek
keeeeeeeeeeleggggggeek
keeeeeeeeeeleeeeeeeeek
kkkkkkkkkkkkkkkkkkkkkk`),
  flask: art(`
...kkkkk...
....kwk....
....kwk....
....kwk....
...kwwwk...
..kwwwwwk..
..kpppppk..
.kpppwpppk.
.kppppppPk.
kpwpppppPPk
kppppppPPPk
.kkkkkkkkk.

...kkkkk...
....kwk....
....kwk....
....kwk....
...kwwwk...
..kwwwwwk..
..kpwpppk..
.kpppppppk.
.kppppwpPk.
kppppppppPk
kpppwppPPPk
.kkkkkkkkk.`),
  plant: art(`
...........
...........
...........
...........
...........
...........
...........
...........
.....n.....
..kkkkkkk..
..kCCCCCk..
..koooook..
...koook...
...kkkkk...

...........
...........
...........
...........
...........
...........
....nnn....
.....n.....
.....n.....
..kkkkkkk..
..kCCCCCk..
..koooook..
...koook...
...kkkkk...

...........
...........
...........
.....i.....
....iii....
..nn.n.....
...nnn.nn..
.....nnn...
.....n.....
..kkkkkkk..
..kCCCCCk..
..koooook..
...koook...
...kkkkk...

....ii.....
...iiii.ii.
..iiiyyiii.
..iiyyyyii.
...iiyyii..
..n.iiii...
..nn.n..nn.
...nnnnnn..
.....n.....
..kkkkkkk..
..kCCCCCk..
..koooook..
...koook...
...kkkkk...`),
  gears: art(`
......kk...........
...k.kggk.k........
..kgkggggkgk.......
..kgggggggggk......
...kggkkggk........
..kggk..kggk.kkk...
..kggk..kggkkkokkk.
...kggkkggkkoooook.
..kggggggkkkookookk
..kgkggggkkook.kook
...k.kggk.kkookookk
......kk...koooook.
...........kkkokkk.
.............kkk...

.......k...........
..kk.kggk..........
..kggggggkkk.......
...kgggggggk.......
..kggkkkggk........
.kggk..kkggkkk.kk..
.kggk...kggkookook.
..kggkkkggkoooooook
...kggggggkookkkook
..kgggkggkkkok.kok.
..kkk.kgk.kookkkook
.......k..koooooook
..........kkookook.
............kk.kk..`),
  anvil: art(`
...........CC...
..........CC....
........kkC.....
.......kgggk....
........kgggk...
.........kkk....
................
................
kkkkkkkkkkkkkk..
.kgggggggggggdk.
..kkkgggggddkk..
.....kgggdk.....
....kgggggdk....
...kkkkkkkkkk...

................
................
................
.....kkk........
....kgggk.......
....kgggkCCCCC..
....kgggk.......
..y..kkk..y.....
kkkkkkokkkkkkk..
.kgggggggggggdk.
..kkkgggggddkk..
.....kgggdk.....
....kgggggdk....
...kkkkkkkkkk...`),
  egg: art(`
............
....kkkk....
...ksssSk...
..kssssSSk..
..kssossSk..
.kssssssSSk.
.ksossssoSk.
.ksssssssSk.
.kssssossSk.
..ksssssSk..
...kkkkkk...

............
....kkkk....
...ksssSk...
..kssssSSk..
..ksskssSk..
.kskskskSSk.
.ksossksoSk.
.ksssssssSk.
.kssssossSk.
..ksssssSk..
...kkkkkk...

.....yy.....
....kyyk....
...kyyyyk...
..kykyykyk..
..kyyooyyk..
.kkyyooyykk.
.kskkyykkSk.
.ksssksssSk.
.kssssossSk.
..ksssssSk..
...kkkkkk...`),
  noodles: art(`
...........C.C..
..........C.C...
.........C.C....
..kkkkkkkkkkkk..
.kysyrysyysynyk.
kkkkkkkkkkkkkkkk
.krrrrrrrrrrrRk.
.krwrwrwrwrwrRk.
..krrrrrrrrrRk..
...kkRRRRRRkk...
.....kkkkkk.....

............C.C.
.........yyC.C..
.........y.sC...
..kkkkkkkykykk..
.ksyynysyysyrsk.
kkkkkkkkkkkkkkkk
.krrrrrrrrrrrRk.
.krwrwrwrwrwrRk.
..krrrrrrrrrRk..
...kkRRRRRRkk...
.....kkkkkk.....`),
  globe: art(`
....kkkkk....
..kkbbnnbkk..
.kbbbnnnnbBk.
.kbnbbnnbbBk.
kbnnnbbbbbbBk
kbnnnnbbbnbBk
kbbnnbbbnnnBk
.kbnbbbbnnBk.
.kbbbbbbnbBk.
..kkbbbbbkk..
....kkkkk....
.....kCk.....
...kkkkkkk...

....kkkkk....
..kknnbbbkk..
.knnnnbbbbBk.
.kbnnbbbnbBk.
kbbbbbbnnnbBk
kbbbnbbnnnnBk
kbbnnnbbnnbBk
.kbnnbbbnbBk.
.kbnbbbbbbBk.
..kkbbbbbkk..
....kkkkk....
.....kCk.....
...kkkkkkk...

....kkkkk....
..kkbbbbnkk..
.kbbbbbnnnBk.
.kbbnbbbnnBk.
kbbnnnbbbbbBk
kbbnnnnbbbnBk
kbbbnnbbbnnBk
.kbbnbbbbnBk.
.kbbbbbbbbBk.
..kkbbbbbkk..
....kkkkk....
.....kCk.....
...kkkkkkk...`),
  list: art(`
....kkkk....
.kkkkggkkkk.
.kccckkccck.
.kceeeeeeck.
.kcekeggeck.
.kceeeeeeck.
.kcekeggeck.
.kceeeeeeck.
.kcekeggeck.
.kceeeeeeck.
.kccccccCck.
.kkkkkkkkkk.

....kkkk....
.kkkkggkkkk.
.kccckkccck.
.kceeneeeck.
.kcnneggeck.
.kceeeeeeck.
.kcekeggeck.
.kceeeeeeck.
.kcekeggeck.
.kceeeeeeck.
.kccccccCck.
.kkkkkkkkkk.

....kkkk....
.kkkkggkkkk.
.kccckkccck.
.kceeneeeck.
.kcnneggeck.
.kceeneeeck.
.kcnneggeck.
.kceeeeeeck.
.kcekeggeck.
.kceeeeeeck.
.kccccccCck.
.kkkkkkkkkk.

....kkkk....
.kkkkggkkkk.
.kccckkccck.
.kceeneeeck.
.kcnneggeck.
.kceeneeeck.
.kcnneggeck.
.kceeneeeck.
.kcnneggeck.
.kceeeeeeck.
.kccccccCck.
.kkkkkkkkkk.`),
  easel: art(`
.......C.......
kkkkkkkkkkkkkkk
keeeeeeeeeeeeek
keeeeeeeeeeeeek
keeeceeeeeeeeek
keeccceeeeeeeek
keeeeeeeeeeeeek
keeeeeeeeeeeeek
keeeeeeeeeeeeek
kkkkkkkkkkkkkkk
..C....C....C..
..C....C....C..
.C.....C.....C.
.C.....C.....C.

.......C.......
kkkkkkkkkkkkkkk
keeeeeeeeeeeeek
keeeeeeeeeyeeek
keeececeeeeeeek
keecccccccceeek
keeeeccccccceek
keeeeceeeeceeek
keeeeeeeeeeeeek
kkkkkkkkkkkkkkk
..C....C....C..
..C....C....C..
.C.....C.....C.
.C.....C.....C.

.......C.......
kkkkkkkkkkkkkkk
kbbbbbbbbbyybbk
kbbbbbbbbbyybbk
kbbbcbcbbbbbbbk
kbbccccccccbbbk
kbbbbcccccccbbk
knnnncnnnncnnnk
knnnnnnnnnnnnnk
kkkkkkkkkkkkkkk
..C....C....C..
..C....C....C..
.C.....C.....C.
.C.....C.....C.`),
  box: art(`
....kwwwwk......
....kwggwk......
....kwwwwk......
....kwggwk......
....kwwwwk......
kk..........kkk.
kckk......kkcCk.
kcccckkkkccccCk.
.kccccccccccCk..
.kcccccccccCCk..
.kccccccccCCCk..
.kccccccccCCCk..
.kkkkkkkkkkkkk..

................
................
................
................
....kwwwwk......
kk..kwggwk..kkk.
kckkkwwwwkkkcCk.
kcccckkkkccccCk.
.kccccccccccCk..
.kcccccccccCCk..
.kccccccccCCCk..
.kccccccccCCCk..
.kkkkkkkkkkkkk..`),
  lamp: art(`
.kkkkkk.
.kRRRRk.
.kRRRRk.
.kkkkkk.
.kYyyYk.
.kyyyyk.
.kkkkkk.
.kNNNNk.
.kNNNNk.
.kkkkkk.
...kk...
...kk...
...kk...
.kkkkkk.

.kkkkkk.
.kRRRRk.
.kRRRRk.
.kkkkkk.
.kYYYYk.
.kYYYYk.
.kkkkkk.
.kNNNNk.
.kNNNNk.
.kkkkkk.
...kk...
...kk...
...kk...
.kkkkkk.

.kkkkkk.
.kRRRRk.
.kRRRRk.
.kkkkkk.
.kYYYYk.
.kYYYYk.
.kkkkkk.
.knnwnk.
.knnnnk.
.kkkkkk.
...kk...
...kk...
...kk...
.kkkkkk.

.kkkkkk.
.krrwrk.
.krrrrk.
.kkkkkk.
.kYYYYk.
.kYYYYk.
.kkkkkk.
.kNNNNk.
.kNNNNk.
.kkkkkk.
...kk...
...kk...
...kk...
.kkkkkk.`),
  lens: art(`
...kkkkk.....
..kgbbbgk....
.kgbwwbbgk...
.kbwwbbbbk...
.kbwbbbbbk...
.kbbbbbbbk...
.kgbbbbbgk...
..kgbbbgkk...
...kkkkkCCk..
........kCCk.
.........kCCk
..........kk.`),
  sand: art(`
kkkkkkkkk
.CCCCCCC.
.kwwwwwk.
.ksssssk.
..ksssk..
...ksk...
...ksk...
..kwswk..
.kwwswwk.
.kwwwwwk.
.CCCCCCC.
kkkkkkkkk

kkkkkkkkk
.CCCCCCC.
.kwwwwwk.
.kwwwwwk.
..ksssk..
...ksk...
...ksk...
..kwswk..
.kwsssk..
.ksssssk.
.CCCCCCC.
kkkkkkkkk

kkkkkkkkk
.CCCCCCC.
.kwwwwwk.
.kwwwwwk.
..kwwwk..
...kwk...
...ksk...
..ksssk..
.ksssssk.
.ksssssk.
.CCCCCCC.
kkkkkkkkk`),
  bone: art(`
.kk......kk.
kwwk....kwwk
kwwwkkkkwwwk
.kwwwwwwwwk.
kwwwkkkkwwwk
kwwk....kwwk
.kk......kk.

.kk.........
kwwk........
kwwwkkkkk...
.kwwwwwwk...
kwwwkkkkk...
kwwk........
.kk.........

.kk.........
kwwk........
kwwwk.......
.kwwk.......
kwwwk.......
kwwk........
.kk.........`),
  bulb: art(`
...kkkkk...
..kwwwwwk..
.kwwwwwwwk.
.kwwwlwwwk.
.kwwlwlwwk.
..kwlwlwk..
...kwwwk...
...kgggk...
...kdddk...
....kkk....

...kkkkk...
..kyyyyyk..
.kywyyyyyk.
.kywyoyyyk.
.kyyoyoyyk.
..kyoyoyk..
...kyyyk...
...kgggk...
...kdddk...
....kkk....`),
  cloud: art(`
.......kkkkk.........
.....kklllllkkk......
....kllllllllllkk....
..kklllllllllllllk...
.kllllllllllllllllkk.
kllllllllllllllllllgk
kglllllllllllllllgggk
.kggggggggggggggggkk.
..kkkkkkkkkkkkkkkk...`),
  bolt: art(`
...yy.
..yy..
.yyyy.
...yy.
..yy..
.yy...
.y....`),
  thought: art(`
.........kkkkkkkkkkkkkkk.........
.....kkkkeeeeeeeeeeeeeeekkkk.....
...kkeeeeeeeeeeeeeeeeeeeeeeekk...
..keeeeeeeeeeeeeeeeeeeeeeeeeeek..
.keeeeeeeeeeeeeeeeeeeeeeeeeeeeek.
.keeeeeeeeeeeeeeeeeeeeeeeeeeeeek.
keeeeeeeeeeeeeeeeeeeeeeeeeeeeeeek
keeeeeeeeeeeeeeeeeeeeeeeeeeeeeeek
keeeeeeeeeeeeeeeeeeeeeeeeeeeeeeek
keeeeeeeeeeeeeeeeeeeeeeeeeeeeeeek
.keeeeeeeeeeeeeeeeeeeeeeeeeeeeek.
.keeeeeeeeeeeeeeeeeeeeeeeeeeeeek.
..keeeeeeeeeeeeeeeeeeeeeeeeeeek..
...kkeeeeeeeeeeeeeeeeeeeeeeekk...
.....kkkkeeeeeeeeeeeeeeekkkk.....
.........kkkkkkkkkkkkkkk.........`),
  mist: art(`
....lllllll.lll............
.llllllllllllllllll.lll....
llll.lllllllllllllllllll.l.
..lllllllll.llllllllll.....
......llllll.lllllll.......`),
  ask: art(`
..kkkkkkkkk..
.keeeeeeeeek.
keeeeeeeeeeek
keeeeeeeeeeek
keeeeeeeeeeek
keeeeeeeeeeek
keeeeeeeeeeek
keeeeeeeeeeek
keeeeeeeeeeek
.keeeeeeeeek.
..keekkkkkk..
.kekk........
.kk..........`),
  star: art(`
..y..
.yyy.
yywyy
.yyy.
..y..

.....
..y..
.ywy.
..y..
.....`),
  spark: art(`
...u...
...u...
..uuu..
uuuuuuu
..uuu..
...u...
...u...

.......
...u...
...u...
.uuuuu.
...u...
...u...
.......

.......
.......
...u...
..uuu..
...u...
.......
.......`),
  planet: art(`
...kkkk...
..kooook.y
.koOoookyy
.kooooyyyk
kyyyyyooOk
yykooOoook
y.kkoookk.
....kkk...`),
  world: art(`
.kkk.
kbnbk
knnbk
kbbBk
.kkk.`),
  moon: art(`
.ll.
lwgl
lgwl
.ll.`),
  note: art(`
..hhh
..hhh
..h..
..h..
hhh..
hhh..
hhh..`),
  notes: art(`
..hhhhhhh
..hhhhhhh
..h.....h
..h.....h
..h.....h
hhh...hhh
hhh...hhh`),
  heart: art(`
.r.r.
rrrrr
rrrrr
.rrr.
..r..`),
  leaf: art(`
...nn
.nnNn
nnNn.
nNn..
C....`),
  butterfly: art(`
oo.k.k.oo
oOookooOo
.oookooo.
..ookoo..
.oOokoOo.
.oo...oo.

...k.k...
...oko...
..ookoo..
...oko...
..oOkOo..
..o...o..`),
  swirl: art(`
..bbbbb..
.bb...bb.
bb.....bb
b..bbb..b
b.bb.b..b
b.b..bbbb
bb.b..b..
.bb..bb..
..bbbb...

...bbbb..
..bb..bb.
.bb..b.bb
bbbb..b.b
b..b.bb.b
b..bbb..b
bb.....bb
.bb...bb.
..bbbbb..`),
  flake: art(`
..v..
v.v.v
.vvv.
v.v.v
..v..`),
  chef: art(`
...kkkk.kkkk...
.kkwwwwkwwwwkk.
kwwwwwwwwwwwwwk
kwwwwwwwwwwwwwk
kwwwwwwwwwwwwlk
.kwwwwwwwwwwlk.
..kwlwwwlwwlk..
..kwlwwwlwwlk..
..kwwwwwwwwlk..
..kkkkkkkkkkk..`),
  wizard: art(`
.........kkk...
.......kkpppk..
......kpppkkk..
.....kppppk....
.....kpyppk....
....kppppppk...
....kpppppPk...
...kpppypppPk..
...kppppppPPk..
.kkyyyyyyyyyykk
kpppppppppppPPk
.kkkkkkkkkkkkk.`),
  phones: art(`
......kkkkkkkkk......
....kkdddddddddkk....
..kkddkkkkkkkkkddkk..
.kddkk.........kkddk.
.kdk.............kdk.
kkkkk...........kkkkk
krrRk...........kRrrk
krrRk...........kRrrk
krrRk...........kRrrk
.kkkk...........kkkk.`),
  helmet: art(`
.....kkkkk.....
...kkyyyyykk...
..kyywyyyyyYk..
.kyywyywwyyyYk.
.kyyyywwwwyyYk.
kyyyyyywwyyyyYk
kkkkkkkkkkkkkkk`),
  hunter: art(`
.....kkkkkk....
...kkcCcCcCkk..
..kcCcCcCcCcCk.
..kCcCcCcCcCck.
.kkkkkkkkkkkkkk
kcCcCck..kCcCck
.kkkkk....kkkk.`),
  beret: art(`
......k........
....kkkkkkkk...
..kkBbbbbbbbkk.
.kBBbbbbbbbbbbk
.kBBBBbbbbbbBk.
..kkkkkkkkkkk..`),
  party: art(`
.....kyk....
.....kkk....
....krrk....
....kryrk...
...kyyrrk...
...krryyrk..
..krrrryrk..
..kyyrrrryk.
.krryyrrrrk.
.kkkkkkkkkk.`),
  santa: art(`
....kkkkk......
..kkrrrrrkk....
.kwkrrrrrrrk...
kwwwkrrrrrrRk..
kwwwkrrrrrrrRk.
.kkk.krrrrrrRk.
...kkkkkkkkkkkk
..kwwwwwwwwwwlk
..kwwwwwwwwwwlk
...kkkkkkkkkkk.`),
};
Object.assign(ART, {
  ball: art(`
.bbbb.
bbwwbb
bwwbbb
bbbbbB
bbbbBB
.bBBB.`),
  mark: art(`
.rrrr.
rr..rr
....rr
...rr.
..rr..
......
..rr..`),
  boat: art(`
k..........................................k
kk........................................kk
kwkk....................................kkwk
.kwwkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkwwk.
.kwlwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwlwk.
..kwlwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwlwk..
..kwwlwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwlwwk..
...kwwllllllllllllllllllllllllllllllllwwk...
....kwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwk....
.....kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk.....`),
  fish: art(`
..tt..t
.tttttt
tktttt.
.tttttt
..tt..t`),
  sheep: art(`
...wwwwww....
..wwwwwwwwdd.
.wwwwwwwwdddd
.wwwwwwwwdwdd
.wwwwwwwwwddd
..wwwwwwww...
...d.d.d.d...
...d.d.d.d...

...wwwwww....
..wwwwwwwwdd.
.wwwwwwwwdddd
.wwwwwwwwdwdd
.wwwwwwwwwddd
..wwwwwwww...
..d..dd..d...
.d...d....d..`),
  goose: art(`
......www...
.....wkwwoo.
.....wwwoo..
.....ww.....
.....ww.....
w....www....
wwwwwwwww...
.wwwllwww...
.wwllwwww...
..wwwwww....
....o.o.....
....oo.oo...

......www...
.....wkwwooo
.....www....
.....ww.oo..
.....ww.....
w....www....
wwwwwwwww...
.wwwllwww...
.wwllwwww...
..wwwwww....
....o..o....
...oo..oo...`),
  chick: art(`
..yyy...
.ykyyoo.
.yyyy...
yyYyyy..
.yyyyy..
..yyy...
..o.o...`),
  carrot: art(`
..n.n
...n.
..oo.
.ooo.
oo...`),
  tomato: art(`
..n..
.rnr.
rwrrr
rrrrr
.rrr.`),
  onion: art(`
..n..
..n..
.iii.
iwiii
iiiii
.iii.`),
  flame: art(`
..y....y.....y..
.yoy..yoy.y.yoy.
yoroyyoroyoyoroy
orrroorrrorororo

....y....y...y..
.y.yoy..yoy.yoy.
yoyoroyyoroyoroy
ororrroorrrorrro`),
  heap: art(`
......cc......
....ccCccc....
..cccccCcccc..
.ccCccccccCcc.
cccccCcccccccc`),
  bush: art(`
....nnnn....
..nnnnnNnn..
.nnnNnnnnnn.
nnnnnnnNnnnn
.nNnnnnnnNn.
.....CC.....`),
  hydrant: art(`
..kkk..
.krrrk.
krrrrrk
.krwrk.
kkrrrkk
krrwrrk
kkrrrkk
.krrRk.
.krrRk.
kkkkkkk`),
  shroom: art(`
..rrr..
.rwrrr.
rrrrwrr
rwrrrrr
..sss..
..sSs..`),
  bloom: art(`
.i.i.
..y..
.i.i.
..n..
.nn..
..n..`),
  term: art(`
kkkkkkkkkkkkkkkkkk
kgrgygngggggggggdk
kkkkkkkkkkkkkkkkkk
kddddddddddddddddk
kdnddddddddddddddk
kddnddwwwddddddddk
kdnddddddddddddddk
kddddddddddddddddk
kdggggggdddddddddk
kddddddddddddddddk
kdggggddddddddddkk
kkkkkkkkkkkkkkkkkk

kkkkkkkkkkkkkkkkkk
kgrgygngggggggggdk
kkkkkkkkkkkkkkkkkk
kddddddddddddddddk
kdndddddddddddwddk
kddnddwwwwwwddwddk
kdndddddddddddwddk
kddddddddddddddddk
kdggggggggggdddddk
kddddddddddddddddk
kdnnnnnndddddddddk
kkkkkkkkkkkkkkkkkk`),
  jigsaw: art(`
kkkkkkkkkk...
kttttttttk...
kttttttttkkk.
ktttTttttttTk
kttttttttttTk
ktttTttttttTk
kttttttttkkk.
kttttttttk...
kttttttttk...
kkkkkkkkkk...

kkkkkkkkkkkkk
kpppppppppppk
kkkkppppppppk
...kpppPppppk
...kppppppppk
...kpppPppppk
kkkkppppppppk
kpppppppppppk
kpppppppppppk
kkkkkkkkkkkkk`),
  crate: art(`
kkkkkkkkkkkk
kccccccccccC
kcCCCCCCCCcC
kcCccccccCcC
kcCccwwccCcC
kcCccwwccCcC
kcCccccccCcC
kcCCCCCCCCcC
kccccccccccC
kCCCCCCCCCCC`),
});
/** Letters and signs that come out of a laptop. */
/** The signs beside a dog: ! something is broken, love: it likes that, z and Z: it sleeps. */
Object.assign(ART, {
  '!': art(`
!!
!!
!!
!!
!!
..
!!
!!`),
  love: art(`
.q.q.
qqqqq
qqqqq
.qqq.
..q..`),
  z: art(`
zzzz
..z.
.z..
zzzz`),
  Z: art(`
zzzzz
...z.
..z..
.z...
zzzzz`),
});
export const TYPE = art(`
.ff
.f.
f..
.f.
.ff

ff.
.f.
..f
.f.
ff.

..f
.f.
f..
.f.
..f

f..
.f.
..f
.f.
f..

.f.
...
.f.
.f.
f..

...
fff
...
fff
...`);

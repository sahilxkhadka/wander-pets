// fur.c, the hands of the painter, as WebAssembly: this file gives it what it needs and fetches what it has painted.
import { LIGHT, dome } from './light.js';
import { HAIR_SIZE } from './coat.js';

const POINTS = 6; // so many points has a hair
const SKY = dome();
const PUSH = 0.12; // the skin gives way to the hair that lies on it
const AROUND = [0.075, 0.07, 0.065]; // light that has been around the corner

export class Fur {
  /** what: the bytes of fur.wasm, or what WebAssembly.compile() made of them. */
  static async load(what) {
    const wasi = new Proxy({}, { get: () => () => 0 }); // it never asks anything of the system
    const made = await WebAssembly.instantiate(what, { wasi_snapshot_preview1: wasi });
    const { exports } = made.instance ?? made;
    exports._initialize();
    return new Fur(exports);
  }
  constructor(c) {
    this.c = c;
    this.rooms = new Map();
  }
  /** Where the memory is that is kept under this name. It is only ever made larger. */
  room(name, bytes) {
    const old = this.rooms.get(name);
    if (old?.bytes >= bytes) return old.at;
    if (old) this.c.free(old.at);
    const at = this.c.malloc(bytes);
    if (!at) throw Error('There is not enough memory for this dog.');
    this.rooms.set(name, { at, bytes });
    return at;
  }
  floats(at, count) {
    return new Float32Array(this.c.memory.buffer, at, count);
  }
  ints(at, count) {
    return new Int32Array(this.c.memory.buffer, at, count);
  }
  /** Copies numbers to where fur.c finds them. */
  put(name, numbers) {
    const at = this.room(name, numbers.length * 4);
    const Kind = numbers instanceof Int32Array ? Int32Array : Float32Array;
    new Kind(this.c.memory.buffer, at, numbers.length).set(numbers);
    return at;
  }
  /** Memory for the hairs, as whole numbers and as broken ones. */
  hairs(count) {
    this.many = count;
    const at = this.room('hair', count * HAIR_SIZE * 4);
    return [this.ints(at, count * HAIR_SIZE), this.floats(at, count * HAIR_SIZE)];
  }

  /** The way up from the skin at every point. */
  normals(V, F) {
    const out = this.room('N', V.length * 4);
    this.c.upward(V.length / 3, this.put('V', V), F.length / 3, this.put('F', F), out);
    return this.floats(out, V.length).slice();
  }

  /** How much light of the whole sky gets to points with the directions N, past the faces F of a body. */
  ambient(P, N, F, { n, D, S }, { res, mid, half, bias, fade, ground, closed }) {
    const count = P.length / 3;
    const out = this.room('sky', P.length * 4);
    this.c.ambient(
      ...[count, this.put('P', P), this.put('N', N), F.length / 3, this.put('F', F)],
      ...[n, this.put('D', D), this.put('S', S)],
      ...[res, this.put('mid', mid), half, bias, fade, ground, +closed, out],
    );
    return this.floats(out, P.length);
  }

  camera({ o, r, u, f, k, cx, cy, W, H }) {
    const at = this.room('camera', 72);
    this.floats(at, 15).set([...o, ...r, ...u, ...f, k, cx, cy]);
    this.ints(at + 60, 3).set([1, W, H]);
    return at;
  }
  light(E) {
    const at = this.room('light', 108);
    this.floats(at, 19).set([
      ...[...E.sun, ...E.sunc, ...E.rim, ...E.rimc],
      ...[E.expose, E.wrap, E.gloss, E.sheen, E.deep, E.shade, E.skin],
    ]);
    this.ints(at + 76, 1)[0] = E.smap;
    this.floats(at + 80, 6).set([...E.mid, E.half, E.bias, E.fade]);
    return at;
  }

  /**
   * Paints one picture. V, F, N: points and faces of everything, and the way up from it; C: its colour; M: how wet it is,
   * see skin() in fur.c; hull: how thick the fur is there; T: how the hair lies. The hairs are there already.
   * sky: from where light comes, see dome(). Gives the large picture, two numbers for every point: its colour, and how
   * near it is.
   */
  picture(cam, { V, F, N, C, M, T, hull }, light = {}, sky = SKY) {
    const { c, many } = this;
    const E = { ...LIGHT, ...light };
    const outer = new Float32Array(V.length);
    for (let i = 0; i < V.length; i++) outer[i] = V[i] + N[i] * hull[(i / 3) | 0];
    const all = this.ambient(outer, N, F, sky, {
      ...{ res: 200, mid: E.mid, half: E.half, bias: 0.6, fade: 0.5, ground: 0.6, closed: true },
    });
    for (let i = 0; i < V.length; i++) all[i] += AROUND[i % 3];
    const A = this.rooms.get('sky').at;
    const hair = this.rooms.get('hair').at;
    const [f, v, up] = [this.rooms.get('F').at, this.put('V', V), this.rooms.get('N').at];
    const lie = this.put('T', T);
    const [lines, out, near] = [
      this.room('lines', many * POINTS * 12),
      this.room('up', many * 12),
      this.room('near', many * 4),
    ];
    c.lines(many, hair, f, v, up, lie, lines, out, near);
    const faces = F.length / 3;
    const lamp = this.light(E);
    const shade = this.room('shade', E.smap ** 2 * 4);
    c.shadow(many, lines, 2, faces, f, v, lamp, shade); // every second hair is enough
    const size = cam.W * cam.H;
    const paper = this.room('paper', size * 8);
    const eye = this.camera(cam);
    c.wipe(paper, size);
    c.cover(faces, f, v, eye, PUSH, paper);
    c.hair(many, hair, lines, out, near, A, eye, lamp, shade, paper);
    const [colour, wet] = [this.put('C', C), this.put('M', M)];
    c.skin(faces, f, v, up, colour, wet, A, eye, lamp, shade, PUSH, paper);
    return new Uint32Array(c.memory.buffer, paper, size * 2);
  }

  /** How much of the light S from the directions D the faces F keep away from the flat ground, for every point of a
   * picture. ground: how high it is. */
  blocked(V, F, { D, S }, cam, ground) {
    const size = cam.W * cam.H;
    const out = this.room('blocked', size * 4);
    this.c.blocked(
      ...[V.length / 3, this.put('from', V), F.length / 3, this.put('faces', F)],
      ...[D.length / 3, this.put('ways', D), this.put('much', S), ground, this.camera(cam), out],
    );
    return this.floats(out, size);
  }

  /** The last picture for a film, s times smaller: the dog over its shadow, see-through, in bytes. dark: how dark the
   * ground is, tint: in which colour. */
  frame({ W, H }, s, dark, tint) {
    const [w, h] = [Math.floor(W / s), Math.floor(H / s)];
    const small = this.room('small', w * h * 16);
    this.c.smaller(this.rooms.get('paper').at, W, H, s, small);
    const out = this.room('frame', w * h * 4);
    this.c.frame(
      w,
      h,
      small,
      this.put('dark', dark),
      this.put('tint', Float32Array.from(tint)),
      out,
    );
    return new Uint8ClampedArray(this.c.memory.buffer, out, w * h * 4);
  }
}

// The painted dogs move with the skeleton and the tricks of the engine. Their bodies come from another model, though:
// this file says where they differ, and works out how each of them has to sit and lie so that it fits its legs.
import { Actor, DOWN, FEET, NAP, POSES, Rig, SIT, feet, side } from '../../moves/index.js';

const { sin, cos } = Math;
const FRONT = FEET.slice(0, 2);
const HIND = FEET.slice(2);

export class PaintedRig extends Rig {
  tailWidth(i) {
    return (2.6 - i / 5) * this.s + 0.6;
  }
  jawTurn(jaw) {
    return 0.41 - 0.34 * jaw;
  }
}

export class PaintedActor extends Actor {
  constructor(rig, info) {
    super(rig, info);
    this.over = 0.34; // a dog looks at you over its nose
    this.pace = { planted: 0.56, often: 1.55, least: 0.85 };
    this.mill = false; // on a treadmill: the dog stays where it is, the ground moves, and gone says how far
    this.gone = 0;
  }
  update(dt) {
    if (this.mill) {
      const way = this.x;
      this.gone += way;
      this.x = 0;
      for (const foot of this.ft) {
        foot.x -= way;
        if (foot.from) foot.from[0] -= way;
        if (foot.to) foot.to[0] -= way;
      }
    }
    super.update(dt);
  }
}

// How they sit, lie and sleep. What depends on the length of their bones is worked out in fit().
const GROUND = { hx: 0, hz: 0, yw: 0, met: 0, pit: 0, up: 0, free: 0, spl: 0 };
Object.assign(POSES.sit, { px: 0, py: -32.5, pp: 1, sp: -0.02, cp: -0.2, gr: 1, lr: 0.4 });
Object.assign(POSES.down, { py: -33, pp: 0.08, sp: 0, cp: -0.1, gr: 1, gf: 1, lr: 2.2, lf: 0.6 });
SIT.front = { ...GROUND };
SIT.hind = { ...GROUND, hz: 1.2, yw: 0.12, met: 1.46, spl: 0.14 };
SIT.stay = 0.36;
DOWN.front = { ...GROUND, hz: 0.2, met: 1.3 };
DOWN.hind = { ...GROUND, hz: 3.2, yw: 0.14, met: 1.46, spl: 0.5 };
/** Asleep it is curled up on one hip, with its nose at its hind paws and its tail around it. */
NAP.side = side;
NAP.head = (q) => [
  {
    nk: -0.7,
    hp: 0.2,
    pw: q * 0.4,
    sw: -q * 0.5,
    cw: -q * 0.5,
    pr: q * 0.4,
    nw: -q * 0.8,
    hw: -q * 0.5,
    gh: 1,
    look: 0,
    earB: 0.25,
  },
  2.6,
];
NAP.tail = (q, { up, curl }) => [
  { tu: -up - 0.1, tc: -curl * 0.8, ts: q * 1.2, wag: 0.01 },
  3,
  0.3,
];

/**
 * Fits sitting and lying to the bones of a dog. own: what is special about it, the `pose` of its look:
 * sit and down (controls), sitF, sitH, downF and downH (its paws), and, in centimetres for a dog of size 1, seat (how far
 * back it sits), lean (how far its front paws stand in front of its shoulders), tuck and fold (how far its hind paws are
 * under its body when it sits and lies), back (how far back it lies) and reach (how far its front paws lie in front of it).
 */
export function fit(rig, own = {}) {
  const { rest: at, s, legs } = rig;
  const [front, , hind] = legs;
  const { sit, down } = POSES;
  Object.assign(sit, own.sit);
  Object.assign(down, own.down);
  Object.assign(SIT.front, own.sitF);
  Object.assign(SIT.hind, own.sitH);
  Object.assign(DOWN.front, own.downF);
  Object.assign(DOWN.hind, own.downH);
  /** How far joint b is in front of joint a when the bone between them is turned up by the angle q. */
  const ahead = (a, b, q) => (b.x - a.x) * cos(q) - (b.y - a.y) * sin(q);
  const shoulder = (p) =>
    ahead(at.pelvis, at.spine, p.pp) +
    ahead(at.spine, at.chest, p.pp + p.sp) +
    ahead(at.chest, at.fUpR, p.pp + p.sp + p.cp);
  const hip = (p) => at.pelvis.x + p.px * s + ahead(at.pelvis, at.hUpR, p.pp);
  // It sits down where it stands: the front paws step back under the shoulders, the hind paws come forward under the body.
  sit.px = own.seat ?? -2;
  SIT.front.hx = (at.pelvis.x + sit.px * s + shoulder(sit) - at.fUpR.x) / s - (own.lean ?? 1.5);
  SIT.hind.hx = (hip(sit) + hind.l3 + (own.tuck ?? 1) * s - hind.D0.x) / s;
  // It lies down without moving its hips: only the front paws walk forward, until the elbows are under the shoulders.
  down.px = 0;
  down.px = (hip(sit) - hip(down)) / s + (own.back ?? 0);
  DOWN.hind.hx = (hip(down) + hind.l3 + (own.fold ?? 1) * s - hind.D0.x) / s;
  DOWN.front.hx =
    (at.pelvis.x + down.px * s + shoulder(down) + (own.reach ?? 18) * s - front.D0.x) / s;
  Object.assign(sit, feet(FRONT, SIT.front), feet(HIND, SIT.hind));
  Object.assign(down, feet(FRONT, DOWN.front), feet(HIND, DOWN.hind));
}

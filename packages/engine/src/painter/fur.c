// A small painter for furry animals, without a graphics card. It draws skin and hair into a buffer of depth and colour,
// with soft light from a whole sky, a lamp and a second lamp from behind, and with the shade that hair throws on hair.
// It is built as WebAssembly for browsers and Node: npm run build:wasm -w packages/engine
#include <math.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>

// ---- four numbers at once
typedef float F4 __attribute__((vector_size(16)));
typedef int32_t I4 __attribute__((vector_size(16)));
static inline F4 four(float x) { return (F4){x, x, x, x}; }
static inline F4 either(I4 which, F4 a, F4 b) { return (F4)(((I4)a & which) | ((I4)b & ~which)); }
/** What is left of light on its way: e to the power of x, or 1 if x is above 0. Right to one part in ten thousand. */
static inline F4 left(F4 x) {
  x = either(x > four(0), four(0), x) * four(1.44269504f) + four(127);
  x = either(x < four(1), four(1), x);
  const I4 whole = __builtin_convertvector(x, I4);
  const F4 f = x - __builtin_convertvector(whole, F4);
  const F4 part = four(1) + f * (four(.6951786f) + f * (four(.2261720f) + f * four(.0786494f)));
  return (F4)((I4)part + ((whole - 127) << 23));
}
static inline float sum(F4 a) { return a[0] + a[1] + a[2] + a[3]; }

typedef struct {
  float x, y, z;
} V;
static inline V v(float x, float y, float z) {
  V a = {x, y, z};
  return a;
}
static inline V add(V a, V b) { return v(a.x + b.x, a.y + b.y, a.z + b.z); }
static inline V sub(V a, V b) { return v(a.x - b.x, a.y - b.y, a.z - b.z); }
static inline V mul(V a, float k) { return v(a.x * k, a.y * k, a.z * k); }
static inline V mad(V a, V b, float k) { return v(a.x + b.x * k, a.y + b.y * k, a.z + b.z * k); }
static inline V mix(V a, V b, float t) {
  return v(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t);
}
static inline V had(V a, V b) { return v(a.x * b.x, a.y * b.y, a.z * b.z); }
static inline float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline V cross(V a, V b) {
  return v(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
}
static inline V unit(V a) { return mul(a, 1.f / (sqrtf(dot(a, a)) + 1e-12f)); }
static inline float clamp(float x, float a, float b) { return x < a ? a : x > b ? b : x; }
static inline float smooth(float a, float b, float x) {
  x = clamp((x - a) / (b - a), 0, 1);
  return x * x * (3 - 2 * x);
}

typedef struct {
  V o, r, u, f;
  float k, cx, cy;
  int persp, W, H;
} Cam;  // k: points per unit; for a lamp one unit is a centimetre
static inline V see(const Cam* c, V p) {
  V d = sub(p, c->o);
  float z = dot(d, c->f), k = c->persp ? c->k / z : c->k;
  return v(c->cx + dot(d, c->r) * k, c->cy - dot(d, c->u) * k, z);
}

// ---- the buffer: how near, and which colour; the nearest wins, whoever draws first
enum { SKIN = 0xffffffffu };  // instead of a colour: here will be skin, or there is nothing
static inline uint32_t tone(V c) {
  const uint32_t r = (uint32_t)(clamp(c.x, 0, 1) * 2047.f + .5f), g = (uint32_t)(clamp(c.y, 0, 1) * 2047.f + .5f),
                 b = (uint32_t)(clamp(c.z, 0, 1) * 1023.f + .5f);
  const uint32_t all = r << 21 | g << 10 | b;
  return all - (all == SKIN);
}
/** Something this near. what: its colour, or something else that is said about it. */
static inline uint64_t mark(float z, uint32_t what) {
  uint32_t i;
  memcpy(&i, &z, 4);
  return (uint64_t)i << 32 | what;
}
static inline void put(uint64_t* p, uint64_t q) {
  if (q < *p) *p = q;
}

/** The part of a picture that a triangle can reach, or 0 if it has no size. q: one over its area. */
static inline int frame_of(const Cam* c, V a, V b, V d, int* box, float* q) {
  const float area = (b.x - a.x) * (d.y - a.y) - (b.y - a.y) * (d.x - a.x);
  if (fabsf(area) < 1e-9f) return 0;
  *q = 1 / area;
  box[0] = (int)fmaxf(ceilf(fminf(a.x, fminf(b.x, d.x)) - .5f), 0);
  box[1] = (int)fmaxf(ceilf(fminf(a.y, fminf(b.y, d.y)) - .5f), 0);
  box[2] = (int)fminf(floorf(fmaxf(a.x, fmaxf(b.x, d.x)) - .5f), c->W - 1);
  box[3] = (int)fminf(floorf(fmaxf(a.y, fmaxf(b.y, d.y)) - .5f), c->H - 1);
  return 1;
}
/** How near faces are to a lamp. S: their points in its picture; closed: only faces that look at the lamp count, because
 *  they belong to a body without holes. */
static void depth_tris(const Cam* c, float* zb, const V* S, int nf, const int* F, int closed) {
  for (int i = 0; i < nf; i++) {
    const V a = S[F[i * 3]], b = S[F[i * 3 + 1]], d = S[F[i * 3 + 2]];
    if (closed && (b.x - a.x) * (d.y - a.y) > (b.y - a.y) * (d.x - a.x)) continue;
    int box[4];
    float q;
    if (!frame_of(c, a, b, d, box, &q)) continue;
    for (int y = box[1]; y <= box[3]; y++)
      for (int x = box[0]; x <= box[2]; x++) {
        const float X = x + .5f - a.x, Y = y + .5f - a.y, u = (X * (d.y - a.y) - Y * (d.x - a.x)) * q,
                    w = ((b.x - a.x) * Y - (b.y - a.y) * X) * q;
        if (u < 0 || w < 0 || u + w > 1) continue;
        const float z = a.z + (b.z - a.z) * u + (d.z - a.z) * w;
        if (z < zb[y * c->W + x]) zb[y * c->W + x] = z;
      }
  }
}
/** Light that gets through to a point of a lamp's picture: it fades with the way it goes through hair or body. */
static float through(const Cam* c, const float* zb, V s, float bias, float fade) {
  const float X = s.x - .5f, Y = s.y - .5f;
  const int x = (int)floorf(X), y = (int)floorf(Y);
  if (x < 0 || y < 0 || x >= c->W - 1 || y >= c->H - 1) return 1;
  const float fx = X - x, fy = Y - y, *p = zb + y * c->W + x;
  const F4 near = {p[0], p[1], p[c->W], p[c->W + 1]},
           much = {(1 - fx) * (1 - fy), fx * (1 - fy), (1 - fx) * fy, fx * fy};
  return sum(much * left((near + four(bias - s.z)) * four(fade)));
}
/** The same for a lamp that is as large as a cloud: its shadows have soft edges. */
static float softly(const Cam* c, const float* zb, V s, float bias, float fade) {
  static const int ring[8][2] = {{5, 2}, {-2, 5}, {-5, -2}, {2, -5}, {8, -7}, {7, 8}, {-8, 7}, {-7, -8}};
  const float X = s.x - .5f, Y = s.y - .5f;
  const int W = c->W, x = (int)floorf(X), y = (int)floorf(Y);
  if (x < 8 || y < 8 || x >= W - 9 || y >= c->H - 9) return 1;  // no dog is that large
  const float fx = X - x, fy = Y - y, *p = zb + y * W + x;
  const F4 much = {(1 - fx) * (1 - fy), fx * (1 - fy), (1 - fx) * fy, fx * fy}, f = four(fade);
  F4 t = left(((F4){p[0], p[1], p[W], p[W + 1]} + four(bias - s.z)) * f) * four(.3f * 8 / .7f);
  for (int i = 0; i < 8; i++) {
    const float* q = p + ring[i][1] * W + ring[i][0];
    t += left(((F4){q[0], q[1], q[W], q[W + 1]} + four(bias + (i < 4 ? .5f : .9f) - s.z)) * f);
  }
  return sum(much * t) * (.7f / 8);
}
static Cam lamp(V dir, V mid, float half, int res) {
  Cam c;
  c.f = mul(unit(dir), -1);
  c.r = unit(fabsf(dir.y) > .95f ? cross(v(1, 0, 0), dir) : cross(v(0, 1, 0), dir));
  c.u = cross(unit(dir), c.r);
  c.o = mad(mid, unit(dir), 400);
  c.k = res / (2 * half);
  c.cx = c.cy = res * .5f;
  c.persp = 0;
  c.W = c.H = res;
  return c;
}

/** Light from the whole sky on every point of the outside of the coat, less what the body keeps away from itself.
 *  closed: see depth_tris(). */
void ambient(int n, const V* P, const V* N, int nf, const int* F, int nd, const V* D, const V* S, int res,
             const float* mid, float half, float bias, float fade, float ground, int closed, V* out) {
  const V m = v(mid[0], mid[1], mid[2]);
  float* zb = malloc(res * res * 4);
  V* seen = malloc(n * sizeof(V));
  memset(out, 0, n * sizeof(V));
  for (int j = 0; j < nd; j++) {
    const V d = unit(D[j]);
    const Cam c = lamp(d, m, half, res);
    for (int i = 0; i < res * res; i++) zb[i] = 1e9f;
    for (int i = 0; i < n; i++) seen[i] = see(&c, P[i]);
    depth_tris(&c, zb, seen, nf, F, closed);
    for (int i = 0; i < n; i++) {
      const float k = dot(N[i], d) * .8f + .2f;
      if (k <= 0) continue;
      float t = through(&c, zb, seen[i], bias, fade);
      if (d.y < 0) t *= smooth(0, 14, P[i].y) * ground;  // the ground is dark right below the dog
      out[i] = mad(out[i], S[j], k * t);
    }
  }
  free(zb);
  free(seen);
}

typedef struct {  // how the light is, the same for hair and skin
  float sun[3], sunc[3], rim[3], rimc[3], expose, wrap, gloss, sheen, deep, shade, skin;
  int smap;
  float mid[3], half;
  float bias, fade;
  int ss;
} Light;
static inline float film(float x) {
  return x < .5f ? fmaxf(x, 0) : 1 - .5f * expf(-(x - .5f) * 2);
}  // true to the colour, and soft where it is bright
static inline V expose(V c, float k) { return v(film(c.x * k), film(c.y * k), film(c.z * k)); }

typedef struct {  // one hair or tuft: where it grows and how it is
  int f;
  float u, w, len, lift, side, bend, droop, curl, seed, wide;
  int lead;
  float clump;
  float root[3], tip[3], band, shine;
} Hair;
enum { K = 6 };

/** The line of a hair, in K points. */
static void grow(const Hair* h, const int* F, const V* P, const V* N, const V* T, V* q, V* nn, int* at) {
  const int* f = F + h->f * 3;
  const float a = 1 - h->u - h->w;
  const int i = f[0], j = f[1], k = f[2];
  V p = add(add(mul(P[i], a), mul(P[j], h->u)), mul(P[k], h->w)),
    n = unit(add(add(mul(N[i], a), mul(N[j], h->u)), mul(N[k], h->w)));
  V t = add(add(mul(T[i], a), mul(T[j], h->u)), mul(T[k], h->w));
  t = unit(mad(t, n, -dot(t, n)));
  V s = cross(n, t);
  t = unit(mad(t, s, h->side));
  s = cross(n, t);
  // sines and cosines of 7 and 6 times the way along the hair, at each of its points
  static const float s7[K] = {0, .98544973f, .33498815f, -.87157577f, -.63126664f, .65698660f},
                     c7[K] = {1, .16996714f, -.94222234f, -.49026082f, .77556588f, .75390225f},
                     s6[K] = {0, .93203909f, .67546318f, -.44252044f, -.99616461f, -.27941550f},
                     c6[K] = {1, .36235775f, -.73739372f, -.89675842f, .08749898f, .96017029f};
  const float step = h->len / (K - 1), ph = h->seed * 6.2832f, sp = h->curl * sinf(ph), cp = h->curl * cosf(ph);
  q[0] = p;
  for (int m = 1; m < K; m++) {
    const float x = (float)m / (K - 1), li = h->lift * (1 - x * h->bend), l2 = li * li;
    V d = add(mul(t, 1 - l2 * (.5f - l2 * (.041666667f - l2 * .001388889f))),
              mul(n, li * (1 - l2 * (.16666667f - l2 * (.0083333333f - l2 * .000198413f)))));
    d = mad(d, s, sp * c7[m] + cp * s7[m]);
    d = mad(d, n, .5f * (cp * c6[m] - sp * s6[m]));
    d.y -= h->droop * x;
    d = unit(d);
    const float in = dot(d, n);
    if (in < .02f) d = unit(mad(d, n, .02f - in));  // it lies on the skin at most
    q[m] = mad(q[m - 1], d, step);
  }
  *nn = n;
  *at = a > h->u ? (a > h->w ? i : k) : (h->u > h->w ? j : k);
}

/** Every hair in its place; also used for the shadow, so it is done once. T: the way the hair lies on the skin.
 *  out: n * K points; no, at: the way up from the skin, and its nearest point. */
void lines(int n, const Hair* H, const int* F, const V* P, const V* N, const V* T, V* out, V* no, int* at) {
  for (int i = 0; i < n; i++) grow(H + i, F, P, N, T, out + i * K, no + i, at + i);
  for (int i = 0; i < n; i++) {  // tufts: the ends lean together
    const Hair* h = H + i;
    if (h->lead < 0 || h->clump <= 0) continue;
    const V* g = out + (long)h->lead * K;
    V* q = out + (long)i * K;
    for (int m = 1; m < K; m++) {
      float x = (float)m / (K - 1);
      q[m] = mix(q[m], g[m], h->clump * x * x * (3 - 2 * x));
    }
  }
}

/** What the lamp sees: how far away the nearest hair or skin is. Whatever lies behind it is in the shade. */
void shadow(int n, const V* L, int every, int nf, const int* F, const V* P, const Light* E, float* zb) {
  Cam c = lamp(v(E->sun[0], E->sun[1], E->sun[2]), v(E->mid[0], E->mid[1], E->mid[2]), E->half, E->smap);
  const int S = E->smap;
  for (int i = 0; i < S * S; i++) zb[i] = 1e9f;
  int most = 0;
  for (int i = 0; i < nf * 3; i++) most = F[i] > most ? F[i] : most;
  V* seen = malloc((most + 1) * sizeof(V));
  for (int i = 0; i <= most; i++) seen[i] = see(&c, P[i]);
  depth_tris(&c, zb, seen, nf, F, 1);
  free(seen);
  for (int i = 0; i < n; i += every)
    for (int m = 1; m < K; m++) {
      V a = see(&c, L[(long)i * K + m - 1]), b = see(&c, L[(long)i * K + m]);
      int k = (int)fmaxf(fabsf(b.x - a.x), fabsf(b.y - a.y)) + 1;
      for (int j = 0; j < k; j++) {
        V s = mix(a, b, (j + .5f) / k);
        int x = (int)s.x, y = (int)s.y;
        if (x >= 0 && y >= 0 && x < S && y < S && s.z < zb[y * S + x]) zb[y * S + x] = s.z;
      }
    }
}

/** How near the skin is, so that no work goes into hair that is behind it. Comes first; push: as for skin(). */
void cover(int nf, const int* F, const V* P, const Cam* cam, float push, uint64_t* buf) {
  for (int i = 0; i < nf; i++) {
    const V a = see(cam, P[F[i * 3]]), b = see(cam, P[F[i * 3 + 1]]), d = see(cam, P[F[i * 3 + 2]]);
    int box[4];
    float q;
    if (!frame_of(cam, a, b, d, box, &q)) continue;
    for (int y = box[1]; y <= box[3]; y++)
      for (int x = box[0]; x <= box[2]; x++) {
        const float X = x + .5f - a.x, Y = y + .5f - a.y, u = (X * (d.y - a.y) - Y * (d.x - a.x)) * q,
                    w = ((b.x - a.x) * Y - (b.y - a.y) * X) * q, e = 1 - u - w;
        if (u < 0 || w < 0 || e < 0) continue;
        // a hair's breadth behind the place where skin() will paint
        put(buf + (long)y * cam->W + x,
            mark(a.z + (b.z - a.z) * u + (d.z - a.z) * w + push + .002f, SKIN));
      }
  }
}

typedef struct {  // what the light needs to know at every hair
  const Light* E;
  const float* zb;
  Cam lamp;
  V sun, sunc, rim, rimc, eye;
} Air;
static Air air_of(const Light* E, const float* zb, const Cam* cam) {
  return (Air){
      E, zb,
      lamp(unit(v(E->sun[0], E->sun[1], E->sun[2])), v(E->mid[0], E->mid[1], E->mid[2]), E->half, E->smap),
      unit(v(E->sun[0], E->sun[1], E->sun[2])), v(E->sunc[0], E->sunc[1], E->sunc[2]),
      unit(v(E->rim[0], E->rim[1], E->rim[2])), v(E->rimc[0], E->rimc[1], E->rimc[2]), cam->o};
}

/** The colour of a hair at point m of its line q. nn: the way up from the skin; eye: the way to who looks at it. */
static V lit(const Air* a, const Hair* h, const V* q, V nn, V eye, V amb, int m) {
  const Light* E = a->E;
  const float x = (float)m / (K - 1);
  const V t = unit(sub(q[m < K - 1 ? m + 1 : m], q[m > 0 ? m - 1 : 0]));
  const V alb = mix(v(h->root[0], h->root[1], h->root[2]), v(h->tip[0], h->tip[1], h->tip[2]),
                    smooth(h->band - .22f, h->band + .22f, x));
  const float in = E->deep + (1 - E->deep) * smooth(0, .75f, x);  // between the hairs it is dark
  const V nf = unit(mad(nn, t, .35f - dot(nn, t) * .35f));
  const float nl = dot(nf, a->sun), tl = dot(t, a->sun), sl = sqrtf(fmaxf(1 - tl * tl, 0));
  const float sh = 1 - E->shade * (1 - softly(&a->lamp, a->zb, see(&a->lamp, q[m]), E->bias, E->fade));
  const float di = clamp((nl + E->wrap) / (1 + E->wrap), 0, 1),
              kk = .72f * di + .28f * sl * smooth(-.35f, .35f, nl);
  V c = had(alb, add(mul(amb, in), mul(a->sunc, kk * sh)));
  const float te = dot(t, eye), se = sqrtf(fmaxf(1 - te * te, 0)), co = fmaxf(sl * se - tl * te, 0),
              c2 = co * co, c4 = c2 * c2, c14 = c4 * c4 * c4 * c2;
  const V glow = v(sqrtf(alb.x), sqrtf(alb.y), sqrtf(alb.z));
  // the shine of the lamp along the hair, in the colour of the hair
  c = add(c, had(a->sunc, mul(glow, c14 * h->shine * E->gloss * sh * smooth(-.1f, .3f, nl) * x)));
  const V up = unit(mad(nn, t, -dot(nn, t)));
  const float edge = clamp(1 - fabsf(dot(up, eye)), 0, 1);
  c = add(c, had(amb, mul(glow, edge * edge * E->sheen * h->shine * x)));  // and of the sky at the edges
  const float rl = dot(nf, a->rim), rt = dot(t, a->rim);
  if (rl > -.4f) {
    const float k = smooth(-.4f, .5f, rl) * (.35f + .65f * sqrtf(fmaxf(1 - rt * rt, 0)));
    c = add(c, had(a->rimc, add(mul(alb, k), mul(glow, .08f * h->shine * k * x))));
  }
  return expose(c, E->expose);
}

enum { FINE = 1 << 14 };  // so many steps has the way along a hair; the other 18 bits say which hair it is

/** Paints the hair. A: the light of the sky on every point of the skin.
 *  First every hair only leaves its number where it is the nearest thing. Then the light is worked out for those parts of
 *  hairs that can be seen, which are few: most hair is under other hair, or on the other side of the dog. */
void hair(int n, const Hair* H, const V* L, const V* no, const int* at, const V* A, const Cam* cam,
          const Light* E, const float* zb, uint64_t* buf) {
  const Air air = air_of(E, zb, cam);
  const int W = cam->W, HH = cam->H;
  if (n >= 1 << 18) n = (1 << 18) - 1;
  for (int i = 0; i < n; i++) {
    const Hair* h = H + i;
    const V* q = L + (long)i * K;
    if (h->len < 1.2f && dot(no[i], unit(sub(cam->o, q[0]))) < -.45f) continue;
    V b = see(cam, q[0]);
    for (int m = 1; m < K; m++) {
      const V a = b;
      b = see(cam, q[m]);
      const float dx = b.x - a.x, dy = b.y - a.y;
      const int k = (int)(fmaxf(fabsf(dx), fabsf(dy)) * 1.02f) + 1;
      const int thick = h->wide * (1 - (m - .5f) / K * .8f) > .75f, tall = fabsf(dx) > fabsf(dy);
      for (int j = 0; j < k; j++) {
        const float t = (j + .5f) / k;
        const V s = mix(a, b, t);
        const int X = (int)s.x, Y = (int)s.y;
        if (X < 0 || Y < 0 || X >= W || Y >= HH) continue;
        const uint64_t p = mark(s.z, (uint32_t)i << 14 | (uint32_t)((m - 1 + t) * ((FINE - 1.f) / (K - 1))));
        put(buf + (long)Y * W + X, p);
        if (thick) {
          const int X2 = X + !tall, Y2 = Y + tall;
          if (X2 < W && Y2 < HH) put(buf + (long)Y2 * W + X2, p);
        }
      }
    }
  }
  uint8_t* seen = calloc(n, 1);  // which points of each hair are needed
  V* col = malloc((long)n * K * sizeof(V));
  const float step = (K - 1) / (FINE - 1.f);
#define HAIR_HERE(o)                                                  \
  const uint32_t id = (uint32_t)buf[o];                               \
  if (id == SKIN) continue;                                           \
  const int i = id >> 14;                                             \
  const float x = (id & (FINE - 1)) * step;                           \
  const int m = (int)x;
  for (long o = 0; o < (long)W * HH; o++) {
    HAIR_HERE(o)
    seen[i] |= 3 << m;
  }
  for (int i = 0; i < n; i++) {
    if (!seen[i]) continue;
    const V *q = L + (long)i * K, eye = unit(sub(cam->o, q[0]));
    for (int m = 0; m < K; m++)
      if (seen[i] >> m & 1) col[(long)i * K + m] = lit(&air, H + i, q, no[i], eye, A[at[i]], m);
  }
  for (long o = 0; o < (long)W * HH; o++) {
    HAIR_HERE(o)
    const V* c = col + (long)i * K + m;
    buf[o] = (buf[o] >> 32 << 32) | tone(m < K - 1 ? mix(c[0], c[1], x - m) : c[0]);
  }
  free(seen);
  free(col);
}

/** Paints the skin and everything that has no hair. For every point C: its colour; M: how wet it is, how sharp that
 *  shine is, and how much it is skin under hair. */
void skin(int nf, const int* F, const V* P, const V* N, const V* C, const V* M, const V* A, const Cam* cam,
          const Light* E, const float* zb, float push, uint64_t* buf) {
  const Air air = air_of(E, zb, cam);
  const V sun = air.sun, sc = air.sunc, rim = air.rim, rc = air.rimc;
  for (int i = 0; i < nf; i++) {
    const int I = F[i * 3], J = F[i * 3 + 1], Q = F[i * 3 + 2];
    const V a = see(cam, P[I]), b = see(cam, P[J]), d = see(cam, P[Q]);
    int box[4];
    float q;
    if (!frame_of(cam, a, b, d, box, &q)) continue;
    for (int y = box[1]; y <= box[3]; y++)
      for (int x = box[0]; x <= box[2]; x++) {
        const float X = x + .5f - a.x, Y = y + .5f - a.y, u = (X * (d.y - a.y) - Y * (d.x - a.x)) * q,
                    w = ((b.x - a.x) * Y - (b.y - a.y) * X) * q, e = 1 - u - w;
        if (u < 0 || w < 0 || e < 0) continue;
        const float z = a.z * e + b.z * u + d.z * w + push;
#define AT(T) add(add(mul(T[I], e), mul(T[J], u)), mul(T[Q], w))
        uint64_t* o = buf + (long)y * cam->W + x;
        if (mark(z, 0) > *o) continue;
        V p = AT(P), n = unit(AT(N)), c = AT(C), m = AT(M), am = AT(A), eye = unit(sub(cam->o, p));
        if (dot(n, eye) < 0) n = mul(n, -1);
        float sh = softly(&air.lamp, zb, see(&air.lamp, p), E->bias + .25f, E->fade * 2), nl = dot(n, sun);
        sh = 1 - (1 - sh) * (1 - .15f);
        V col = mul(had(c, add(am, mul(sc, clamp((nl + .15f) / 1.15f, 0, 1) * sh))), 1 - m.z * (1 - E->skin));
        float rl = dot(n, rim);
        if (rl > 0) col = add(col, mul(had(rc, c), rl * (1 - m.z)));
        if (m.x > 0) {  // wet: the lamp and the sky are seen in it
          V hv = unit(add(sun, eye));
          float s = powf(clamp(dot(n, hv), 0, 1), m.y) * (m.y + 8) * .04f;
          V r = sub(mul(n, 2 * dot(n, eye)), eye);
          float fr = .04f + .96f * powf(1 - clamp(dot(n, eye), 0, 1), 5);
          col = add(col, mul(sc, s * m.x * sh));
          col = add(col, mul(am, m.x * fr * (r.y > 0 ? .55f : .12f)));
        }
        put(o, mark(z, tone(expose(col, E->expose))));
      }
  }
}

/** Makes the picture smaller, in light and not in numbers. out: red, green and blue as on a screen, and how much of
 *  the point is dog, all from 0 to 1. */
void smaller(const uint64_t* buf, int W, int H, int s, float* out) {
  static float lin[2048];
  if (lin[2047] == 0)
    for (int i = 0; i < 2048; i++) lin[i] = i / 2047.f;
  for (int y = 0; y < H / s; y++)
    for (int x = 0; x < W / s; x++) {
      float r = 0, g = 0, b = 0;
      int k = 0;
      for (int j = 0; j < s; j++) {
        const uint64_t* p = buf + (long)(y * s + j) * W + x * s;
        for (int i = 0; i < s; i++) {
          const uint32_t q = (uint32_t)p[i];
          if (q == SKIN) continue;
          r += lin[q >> 21];
          g += lin[q >> 10 & 2047];
          b += (q & 1023) / 1023.f;
          k++;
        }
      }
      float* o = out + ((long)y * (W / s) + x) * 4;
      if (!k) {
        o[0] = o[1] = o[2] = o[3] = 0;
        continue;
      }
      const float c[3] = {r / k, g / k, b / k};
      for (int i = 0; i < 3; i++)
        o[i] = c[i] <= .0031308f ? c[i] * 12.92f : 1.055f * powf(c[i], 1 / 2.4f) - .055f;
      o[3] = (float)k / (s * s);
    }
}
/** The way up from the skin at every point. */
void upward(int n, const V* P, int nf, const int* F, V* N) {
  memset(N, 0, n * sizeof(V));
  for (int i = 0; i < nf; i++) {
    const int *f = F + i * 3;
    const V a = P[f[0]], up = cross(sub(P[f[1]], a), sub(P[f[2]], a));
    for (int k = 0; k < 3; k++) N[f[k]] = add(N[f[k]], up);
  }
  for (int i = 0; i < n; i++) N[i] = unit(N[i]);
}
/** Nothing anywhere. */
void wipe(uint64_t* buf, long n) {
  for (long i = 0; i < n; i++) buf[i] = ~0ull;
}
int size_hair(void) { return sizeof(Hair); }

/** What the dog keeps away from the flat ground: for every point of a small picture how much of the light S from the
 *  directions D does not get there. */
void blocked(int n, const V* P, int nf, const int* F, int nd, const V* D, const float* S, float ground,
             const Cam* cam, float* out) {
  const int W = cam->W, H = cam->H;
  int* seen = calloc((long)W * H, 4);
  V* q = malloc(n * sizeof(V));
  memset(out, 0, (long)W * H * 4);
  for (int j = 0; j < nd; j++) {
    for (int i = 0; i < n; i++) {
      const float t = fmaxf(P[i].y - ground, 0) / D[j].y;
      q[i] = see(cam, v(P[i].x - D[j].x * t, ground, P[i].z - D[j].z * t));
    }
    for (int i = 0; i < nf; i++) {
      const V a = q[F[i * 3]], b = q[F[i * 3 + 1]], d = q[F[i * 3 + 2]];
      const float area = (b.x - a.x) * (d.y - a.y) - (b.y - a.y) * (d.x - a.x);
      // a body is closed: the faces that look away from the light lie behind the others
      if (area >= 0 || a.z < 1 || b.z < 1 || d.z < 1) continue;
      const int y0 = (int)fmaxf(ceilf(fminf(a.y, fminf(b.y, d.y)) - .5f), 0),
                y1 = (int)fminf(floorf(fmaxf(a.y, fmaxf(b.y, d.y)) - .5f), H - 1);
      for (int y = y0; y <= y1; y++) {  // from the left edge to the right one
        const float Y = y + .5f;
        float l = 1e9f, r = -1e9f;
        const V e[4] = {a, b, d, a};
        for (int k = 0; k < 3; k++) {
          const float u = e[k].y, w = e[k + 1].y;
          if ((u <= Y) == (w <= Y)) continue;
          const float x = e[k].x + (e[k + 1].x - e[k].x) * (Y - u) / (w - u);
          l = fminf(l, x);
          r = fmaxf(r, x);
        }
        for (int x = (int)fmaxf(ceilf(l - .5f), 0), x1 = (int)fminf(floorf(r - .5f), W - 1); x <= x1; x++)
          if (seen[(long)y * W + x] != j + 1) {
            seen[(long)y * W + x] = j + 1;
            out[(long)y * W + x] += S[j];
          }
      }
    }
  }
  free(seen);
  free(q);
}

/** A picture for a film: the dog (colour as on a screen, and cover) over its shadow (how dark, in which colour).
 *  Where there is nothing the colours go on past the edge of the dog and fade into each other, because a film cannot
 *  hold a hard edge without a rim. */
void frame(int W, int H, const float* dog, const float* dark, const float* tint, uint8_t* out) {
  typedef struct {
    float r, g, b, a;
  } Q;
  int w = W, h = H, n = 0;
  int ws[16], hs[16];
  Q* L[16];
  L[0] = malloc((long)W * H * sizeof(Q));
  ws[0] = W;
  hs[0] = H;
  for (long i = 0; i < (long)W * H; i++) {
    const float a = dog[i * 4 + 3], d = (1 - a) * dark[i];
    L[0][i] = (Q){dog[i * 4] * a + tint[0] * d, dog[i * 4 + 1] * a + tint[1] * d,
                  dog[i * 4 + 2] * a + tint[2] * d, a + d};
  }
  while ((w > 1 || h > 1) && n < 15) {  // smaller and smaller
    const int w2 = (w + 1) / 2, h2 = (h + 1) / 2;
    Q *a = L[n], *b = L[++n] = calloc((long)w2 * h2, sizeof(Q));
    ws[n] = w2;
    hs[n] = h2;
    for (int y = 0; y < h; y++)
      for (int x = 0; x < w; x++) {
        const Q p = a[(long)y * w + x];
        Q* q = b + (long)(y / 2) * w2 + x / 2;
        q->r += p.r;
        q->g += p.g;
        q->b += p.b;
        q->a += p.a;
      }
    for (long i = 0; i < (long)w2 * h2; i++)
      if (b[i].a > 1) {
        const float k = 1 / b[i].a;
        b[i] = (Q){b[i].r * k, b[i].g * k, b[i].b * k, 1};
      }
    w = w2;
    h = h2;
  }
  for (int l = n - 1; l >= 0; l--) {  // and back: what is empty gets the colour of its wider surroundings
    const Q* b = L[l + 1];
    const int bw = ws[l + 1], bh = hs[l + 1];
    for (int y = 0; y < hs[l]; y++)
      for (int x = 0; x < ws[l]; x++) {
        Q* p = L[l] + (long)y * ws[l] + x;
        if (p->a >= 1 || (l == 0 && p->a > .5f)) continue;
        const float X = clamp((x - .5f) / 2, 0, bw - 1), Y = clamp((y - .5f) / 2, 0, bh - 1);
        const int i = (int)X, j = (int)Y, i2 = i + 1 < bw ? i + 1 : i, j2 = j + 1 < bh ? j + 1 : j;
        const float u = X - i, t = Y - j;
        const Q* c[4] = {b + (long)j * bw + i, b + (long)j * bw + i2, b + (long)j2 * bw + i,
                         b + (long)j2 * bw + i2};
        const float k[4] = {(1 - u) * (1 - t), u * (1 - t), (1 - u) * t, u * t};
        Q m = {0, 0, 0, 0};
        for (int e = 0; e < 4; e++) {
          m.r += c[e]->r * k[e];
          m.g += c[e]->g * k[e];
          m.b += c[e]->b * k[e];
          m.a += c[e]->a * k[e];
        }
        if (l) {
          const float f = 1 - p->a;
          p->r += m.r * f;
          p->g += m.g * f;
          p->b += m.b * f;
          p->a += m.a * f;
        } else {
          const float f = fmaxf(.06f - p->a, 0) / fmaxf(m.a, .001f);
          const float a = p->a, s = 1 / (a + f * m.a + 1e-6f);
          p->r = (p->r + m.r * f) * s * a;
          p->g = (p->g + m.g * f) * s * a;
          p->b = (p->b + m.b * f) * s * a;
          if (a < 1e-4f) {
            const float g = 1 / fmaxf(m.a, .001f);
            p->r = m.r * g;
            p->g = m.g * g;
            p->b = m.b * g;
            p->a = -1;
          }
        }
      }
  }
  for (long i = 0; i < (long)W * H; i++) {
    const Q p = L[0][i];
    const float k = p.a < 0 ? 1 : 1 / fmaxf(p.a, 1e-4f);
    out[i * 4] = (uint8_t)(clamp(p.r * k, 0, 1) * 255 + .5f);
    out[i * 4 + 1] = (uint8_t)(clamp(p.g * k, 0, 1) * 255 + .5f);
    out[i * 4 + 2] = (uint8_t)(clamp(p.b * k, 0, 1) * 255 + .5f);
    out[i * 4 + 3] = (uint8_t)(clamp(p.a, 0, 1) * 255 + .5f);
  }
  for (int l = 0; l <= n; l++) free(L[l]);
}

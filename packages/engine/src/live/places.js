// The places: each one is a small set of pictures rendered for this page from hand-built 3D scenes, wrapped around the dog.
//   wide  everything seen from 90 cm above the middle, all the way round      near  the ground there, seen from straight above
//   dim   the same ground without the sun, which is what the dog's shadow shows      sky   the light from all sides, for the coat
//   sun   where sunlight gets through the trees or the window
import { asset } from '../assets.js';
import * as THREE from 'three';
import { BI } from '../body/anatomy.js';
import { COOK } from './fur.js';
import { PLACES } from '../dogs/places.js';
const { sin, cos, min, PI } = Math;
const RAD = PI / 180;

export { PLACES };

const LOOKUP = /* glsl */ `
  uniform sampler2D wide,sky;
  vec3 dec(vec3 c){c=pow(c,vec3(2.2));return c/(1.02-c);}
  vec3 around(vec3 p){
    vec3 d=normalize(p-vec3(0.,90.,0.));float el=asin(clamp(d.y,-1.,1.))*57.29578,u=.5+atan(d.x,-d.z)*.15915494;
    vec3 c=dec(texture(wide,vec2(u,clamp((el+36.)/80.,.002,.998))).rgb);
    if(el>37.)c=mix(c,dec(texture(sky,vec2(u,.5+el/180.)).rgb),smoothstep(37.,43.,el));return c;}
  float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
`;
const NBALL = 22;
// ground colour under the dog: sun and sky kept apart, so its shadow only takes the sun away and its body only hides the sky
const GROUND =
  LOOKUP +
  /* glsl */ `
  uniform sampler2D near_,dim,mark;uniform vec3 shadeAvg,sunDir,centre;uniform vec2 rim,spread;uniform vec4 ball[${NBALL}];uniform float marks;
  float hidden(vec3 p){float o=1.;for(int i=0;i<${NBALL};i++){vec3 d=ball[i].xyz-p;float l=dot(d,d);o*=1.-min(max(d.y,0.)/sqrt(l+.01)*ball[i].w*ball[i].w/l,.97)*.92;}return o;}
  #if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>0
  float sunlit(vec3 p){
    vec4 c=vDirectionalShadowCoord[0];c.xyz/=c.w;c.z-=.0006;if(c.x<0.||c.x>1.||c.y<0.||c.y>1.||c.z>1.)return 1.;
    float run=max(-dot(p-centre,sunDir),0.)+4.,rad=(spread.x+run*spread.y),s=0.,a0=ign(gl_FragCoord.xy)*6.2831853; // edges soften with distance, as they do in sunlight
    for(int i=0;i<14;i++){float r=sqrt((float(i)+.5)/14.),a=float(i)*2.3999632+a0;s+=texture(directionalShadowMap[0],vec3(c.xy+vec2(cos(a),sin(a))*r*rad,c.z));}return s/14.;}
  #else
  float sunlit(vec3 p){return 1.;}
  #endif
  vec3 clean; // the same spot with no dog there
  vec3 ground(vec3 p,float r){
    vec2 uv=vec2(.5+p.x/480.,.5-p.z/480.);float w=smoothstep(rim.y,rim.x,r);vec3 lit,dark;
    vec3 far=w<1.?around(p):vec3(0.),fd=far*shadeAvg;lit=far;dark=fd;
    if(w>0.){vec3 a=dec(texture(near_,uv).rgb),b=min(dec(texture(dim,uv).rgb),a);lit=mix(far,a,w);dark=mix(fd,b,w);}
    vec3 sunny=lit-dark;clean=lit;
    if(marks>0.&&w>0.){vec2 e=vec2(1./1024.,0.);float h=texture(mark,uv).r,hx=texture(mark,uv+e.xy).r-texture(mark,uv-e.xy).r,hy=texture(mark,uv+e.yx).r-texture(mark,uv-e.yx).r; // paw prints
      vec3 n=normalize(vec3(-hx*marks,1.,hy*marks));sunny*=mix(1.,clamp(dot(n,sunDir)/sunDir.y,.0,2.2),w);dark*=mix(1.,(1.-h*.3)*(.6+.4*n.y),w);}
    return dark*hidden(p)+sunny*sunlit(p);}
`;
const SHADOW_VERT = /* glsl */ `
  #include <common>
  #include <shadowmap_pars_vertex>
  varying vec3 vP;
  void main(){vec3 transformedNormal=normalMatrix*vec3(0.,1.,0.);vec4 worldPosition=modelMatrix*vec4(position,1.);vP=worldPosition.xyz;gl_Position=projectionMatrix*viewMatrix*worldPosition;
    #include <shadowmap_vertex>
  }`;
const LIT = `#include <common>
  #include <bsdfs>
  #include <lights_pars_begin>
  #include <shadowmap_pars_fragment>
`;
const OUT = `gl_FragColor.rgb+=0.;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb+=(ign(gl_FragCoord.xy+3.)-.5)/255.;`;

// for filming the dog on its own: how much darker it makes the ground, as a see-through shadow
export const MATTE = /* glsl */ `
  vec3 shown(vec3 c){return linearToOutputTexel(vec4(toneMapping(c),1.)).rgb;}
  vec4 shade(vec3 before,vec3 after,float k){vec3 b=shown(before),a=shown(after),q=a/max(b,vec3(.004));float o=clamp(1.-min(q.r,min(q.g,q.b)),0.,1.);o=max(o-.012,0.)/.988;return vec4(max(a-(1.-o)*b,vec3(0.)),o)*k;}`;

// a warmer, slightly contrasty film curve shared by the dog and the scenery
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
  'vec3 CustomToneMapping( vec3 color ) { return color; }',
  /* glsl */ `vec3 CustomToneMapping(vec3 color){
  color=max(color*toneMappingExposure,0.);float l=dot(color,vec3(.2126,.7152,.0722));color=mix(vec3(l),color,.95);color=max(color,0.);
  vec3 a=color*(2.51*color+.03)/(color*(2.43*color+.59)+.14);float m=l*(2.51*l+.03)/(l*(2.43*l+.59)+.14);vec3 b=color*(m/max(l,1e-4));return clamp(mix(a,min(b,vec3(1.)),.25),0.,1.);}`,
);

const loader = new THREE.TextureLoader();
const get =
  typeof Image === 'function'
    ? (url) =>
        new Promise((ok, no) =>
          loader.load(url, ok, undefined, () => no(Error('Could not load ' + url))),
        )
    : async (url) => {
        const r = await fetch(url);
        if (!r.ok) throw Error('Could not load ' + url);
        const t = new THREE.Texture(
          await createImageBitmap(await r.blob(), {
            imageOrientation: 'flipY',
            premultiplyAlpha: 'none',
            colorSpaceConversion: 'none',
          }),
        );
        t.flipY = false;
        t.needsUpdate = true;
        return t;
      }; // in a worker there are no picture elements

export class Stage {
  constructor(renderer, scene) {
    this.r = renderer;
    this.scene = scene;
    this.cache = new Map();
    this.max = min(renderer.capabilities.getMaxAnisotropy(), 8);
    const sun = (this.sun = new THREE.DirectionalLight('#fff', 1));
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, {
      left: -86,
      right: 86,
      top: 86,
      bottom: -86,
      near: 40,
      far: 900,
    });
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.5;
    sun.shadow.radius = 5;
    scene.add(sun, sun.target);
    this.dir = new THREE.Vector3(0, 1, 0);
    const blank = new THREE.DataTexture(new Uint8Array([90, 90, 90, 255]), 1, 1);
    blank.needsUpdate = true;
    this.u = {
      wide: { value: blank },
      sky: { value: blank },
      near_: { value: blank },
      dim: { value: blank },
      mark: { value: blank },
      marks: { value: 0 },
      shadeAvg: { value: new THREE.Vector3(0.4, 0.4, 0.5) },
      sunDir: { value: this.dir },
      centre: { value: new THREE.Vector3() },
      rim: { value: new THREE.Vector2(155, 225) },
      spread: { value: new THREE.Vector2(0.004, 0.0001) },
      ball: { value: Array.from({ length: NBALL }, () => new THREE.Vector4(0, -500, 0, 1)) },
      time: { value: 0 },
      paw: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 99, 0, 1)) },
    };
    this.cook = COOK;
    COOK.sunMap.value = blank;
    COOK.sunDirW.value = this.dir;
    const lit = (o, frag, vert = SHADOW_VERT) => {
      const m = new THREE.ShaderMaterial({
        lights: true,
        vertexShader: vert,
        fragmentShader: frag,
        ...o,
      });
      m.uniforms = {
        ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
        ...this.u,
        ...(o.uniforms || {}),
      };
      return m;
    };
    this.lit = lit;
    const disc = new THREE.RingGeometry(0, 520, 72, 26).rotateX(-PI / 2);
    this.floor = new THREE.Mesh(
      disc,
      lit(
        {},
        LIT +
          GROUND +
          `varying vec3 vP;void main(){gl_FragColor=vec4(ground(vP,length(vP.xz)),1.);${OUT}}`,
      ),
    );
    this.floor.receiveShadow = true;
    this.floor.frustumCulled = false;
    scene.add(this.floor);
    this.wallMat = new THREE.ShaderMaterial({
      uniforms: this.u,
      side: THREE.DoubleSide,
      vertexShader:
        'varying vec3 vP;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}',
      fragmentShader: `#include <common>\n${LOOKUP}varying vec3 vP;void main(){gl_FragColor=vec4(around(vP),1.);${OUT}}`,
    });
    this.walls = {};
    this.extras = {};
    this.name = null;
  }
  /** Leave the place out and keep only the dog and its shadow, on a see-through picture. */
  matte() {
    this.alone = true;
    this.floor.material = this.lit(
      {},
      LIT +
        GROUND +
        MATTE +
        `varying vec3 vP;void main(){float d=distance(vP.xz,centre.xz);if(d>128.)discard;vec3 c=ground(vP,length(vP.xz));gl_FragColor=shade(clean,c,smoothstep(128.,84.,d));}`,
    );
  }
  wall(name) {
    // open country rises like a bowl at the first trees; indoors it is the box of the room
    if (this.walls[name]) return this.walls[name];
    const P = PLACES[name];
    let m;
    if (P.box) {
      const [a, b, c, d, h] = P.box;
      m = new THREE.Mesh(
        new THREE.BoxGeometry(b - a, h, d - c, 24, 12, 24).translate(
          (a + b) / 2,
          h / 2,
          (c + d) / 2,
        ),
        this.wallMat,
      );
      m.position.y = -0.05;
    } else {
      const R = P.wall;
      const pts = [
        [500, -0.05],
        [R * 0.82, -0.05],
        [R * 0.92, R * 0.008],
        [R * 0.98, R * 0.04],
        [R, R * 0.1],
        [R, R * 0.55],
        [R * 0.86, R * 1.05],
        [R * 0.5, R * 1.45],
        [0.1, R * 1.6],
      ].map((p) => new THREE.Vector2(...p));
      m = new THREE.Mesh(new THREE.LatheGeometry(pts, 96), this.wallMat);
    }
    m.frustumCulled = false;
    m.visible = false;
    this.scene.add(m);
    return (this.walls[name] = m);
  }
  async load(name) {
    if (!this.cache.has(name)) {
      this.cache.set(
        name,
        (async () => {
          const u = (w) => asset(`img/${name}-${w}.webp`);
          const [wide, near_, dim, sky, sun] = await Promise.all(
            ['wide', 'near', 'dim', 'sky', 'sun'].map((w) => get(u(w))),
          );
          const t = { wide, near_, dim, sky, sun };
          for (const k in t) {
            t[k].colorSpace = THREE.NoColorSpace;
            t[k].generateMipmaps = k === 'near_' || k === 'dim';
            t[k].minFilter = t[k].generateMipmaps
              ? THREE.LinearMipmapLinearFilter
              : THREE.LinearFilter;
          }
          wide.wrapS = sky.wrapS = THREE.RepeatWrapping;
          near_.anisotropy = dim.anisotropy = this.max;
          t.env = this.light(sky.image);
          return t;
        })().catch((e) => {
          this.cache.delete(name);
          throw e;
        }),
      );
    }
    return this.cache.get(name);
  }
  light(img) {
    // unpack the sky picture into real brightness values and prepare it for lighting
    const w = img.width;
    const h = img.height;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    const s = g.getImageData(0, 0, w, h).data;
    const d = new Float32Array(w * h * 4);
    const L = Float32Array.from({ length: 256 }, (_, i) => {
      const y = (i / 255) ** 2.2;
      return y / (1.02 - y);
    });
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const a = ((h - 1 - y) * w + ((x + (w >> 2)) % w)) * 4;
        const b = (y * w + x) * 4;
        for (let k = 0; k < 3; k++) d[b + k] = L[s[a + k]];
        d[b + 3] = 1;
      }
    }
    const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat, THREE.FloatType);
    t.mapping = THREE.EquirectangularReflectionMapping;
    t.magFilter = t.minFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    const p = new THREE.PMREMGenerator(this.r);
    const e = p.fromEquirectangular(t).texture;
    p.dispose();
    t.dispose();
    return e;
  }
  async show(name) {
    const t = await this.load(name);
    const P = PLACES[name];
    const u = this.u;
    for (const k in this.walls) this.walls[k].visible = false;
    this.wall(name).visible = !this.alone;
    this.name = name;
    this.place = P;
    for (const k of ['wide', 'near_', 'dim', 'sky']) u[k].value = t[k];
    u.shadeAvg.value.set(...P.shade);
    u.rim.value.set(...P.rim);
    this.cook.sunMap.value = t.sun;
    this.cook.sunOn.value = 1;
    this.floor.scale.setScalar(P.box ? 0.55 : 1);
    const e = P.el * RAD;
    const a = P.az * RAD;
    this.dir.set(cos(e) * cos(a), sin(e), cos(e) * sin(a));
    this.sun.color.setRGB(...P.sun);
    this.sun.intensity = P.power;
    COOK.sunCol.value.set(...P.sun).multiplyScalar(P.power / PI);
    u.spread.value.set(0.35 / 172, (Math.tan(P.soft * 0.5 * RAD) / 172) * 1.3);
    this.scene.environment = t.env;
    this.scene.environmentIntensity = 1;
    for (const k in this.extras) this.extras[k].visible = false;
    if (this.dress) this.dress(name);
    return P;
  }
  // light, shadow and contact follow the dog around
  follow(actor, dt) {
    const rig = actor.rig;
    const m = rig.root.matrixWorld;
    const c = this.u.centre.value.copy(rig.p.spine).applyMatrix4(m);
    c.y = 24;
    this.u.time.value += dt;
    this.sun.target.position.copy(c);
    this.sun.position.copy(c).addScaledVector(this.dir, 260);
    this.sun.target.updateMatrixWorld();
    this.sun.updateMatrixWorld();
    if (rig !== this.rig) {
      this.rig = rig;
      this.balls = bodyBalls(rig);
    }
    this.balls.forEach((b, i) => {
      const v = T1.copy(b.v).applyQuaternion(rig.q[b.b]).add(rig.p[b.b]).applyMatrix4(m);
      this.u.ball.value[i].set(v.x, v.y, v.z, b.r);
    });
    ['fPawR', 'fPawL', 'hPawR', 'hPawL'].forEach((b, i) => {
      const v = T1.copy(rig.p[b]).applyMatrix4(m);
      this.u.paw.value[i].set(v.x + cos(actor.yaw) * 2.5, v.y, v.z - sin(actor.yaw) * 2.5, 1);
    });
  }
}
const T1 = new THREE.Vector3();
function bodyBalls(rig) {
  // round the body off to a few balls: enough to know how much sky each spot on the ground can see
  const { pos, si, sw, n } = rig.d.skin;
  const out = [];
  const group = (names, cut) => {
    const ids = new Set(names.map((b) => BI[b]));
    const P = [];
    for (let i = 0; i < n; i += 5) {
      if (ids.has(si[i * 4]) && sw[i * 4] > 120) {
        const v = new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
        if (!cut || cut(v)) P.push(v);
      }
    }
    return P;
  };
  const add = (bone, names, k = 1, cut) => {
    const P = group(names, cut);
    if (P.length < 4) return;
    const c = P.reduce((a, v) => a.add(v), new THREE.Vector3()).divideScalar(P.length);
    const r = P.reduce((a, v) => a + v.distanceTo(c), 0) / P.length;
    out.push({ b: bone, v: c.sub(rig.rest[bone]), r: r * k });
  };
  add('pelvis', ['pelvis'], 0.95);
  add('spine', ['spine'], 0.95);
  add('chest', ['chest', 'fScR', 'fScL'], 0.9);
  add('neck', ['neck', 'neck2'], 0.8);
  add('head', ['head'], 0.8);
  for (const S of ['R', 'L']) {
    add('fUp' + S, ['fUp' + S], 0.8);
    add('fLow' + S, ['fLow' + S], 0.55);
    add('fMeta' + S, ['fMeta' + S], 0.9);
    add('fPaw' + S, ['fPaw' + S], 1.05);
    add('hUp' + S, ['hUp' + S], 0.75);
    add('hLow' + S, ['hLow' + S], 0.55);
    add('hMeta' + S, ['hMeta' + S], 0.7);
    add('hPaw' + S, ['hPaw' + S], 1.05);
  }
  add('tail2', ['tail1', 'tail2', 'tail3'], 0.5);
  return out.slice(0, NBALL);
}

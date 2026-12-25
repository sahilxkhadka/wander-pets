// The live parts of each place: grass that bends under the paws, leaves on the ground and in the air, snowflakes, dust in the light, paw prints.
import * as THREE from 'three';
import { MATTE } from './places.js';
const { sin, cos, abs, sqrt, min, max, PI, floor } = Math;
const lerp = (a, b, t) => a + (b - a) * t;
const seeded = (a) => () => {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

export function grass(stage, n) {
  // blades take their colour from the picture of the ground they stand on
  const r = seeded(3);
  const g = new THREE.InstancedBufferGeometry();
  const P = [];
  const ix = [];
  const A = new Float32Array(n * 4);
  const B = new Float32Array(n * 4);
  const R = 175;
  for (let k = 0; k < 4; k++) P.push(-1, k / 3, 0, 1, k / 3, 0);
  for (let k = 0; k < 3; k++) {
    const a = k * 2;
    ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  for (let i = 0; i < n; i++) {
    const d = r() ** 0.58 * R;
    const a = r() * 2 * PI;
    const cx = cos(a) * d;
    const cz = sin(a) * d;
    const tuft =
      0.5 + 0.5 * sin(cx * 0.11 + 2 * sin(cz * 0.07)) * sin(cz * 0.13 + 1.7 * sin(cx * 0.05));
    A.set(
      [
        cx + (r() - 0.5) * 2,
        cz + (r() - 0.5) * 2,
        r() * 2 * PI,
        (2.6 + 3.2 * tuft) * lerp(0.55, 1.3, r()) * min((R - d) / 95, 1) ** 0.8,
      ],
      i * 4,
    );
    B.set([lerp(0.15, 0.85, r()), lerp(0.13, 0.27, r()), lerp(0.78, 1.2, r()), r() * 6.28], i * 4);
  }
  g.setIndex(ix);
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4));
  g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4));
  g.instanceCount = n;
  const m = stage.lit(
    { side: THREE.DoubleSide },
    /* glsl */ `#include <common>
    #include <bsdfs>
    #include <lights_pars_begin>
    #include <shadowmap_pars_fragment>
    uniform sampler2D near_,dim;varying vec2 vUv2;varying vec3 vK;vec3 dec(vec3 c){c=pow(c,vec3(2.2));return c/(1.02-c);}${stage.alone ? 'uniform vec3 centre;' + MATTE : ''}
    void main(){vec3 a=dec(mix(textureLod(near_,vUv2,2.).rgb,textureLod(near_,vUv2,4.5).rgb,.6)),b=min(dec(textureLod(dim,vUv2,2.5).rgb),a);float s=1.;
    #if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>0
      vec4 c=vDirectionalShadowCoord[0];if(c.x>0.&&c.x<1.&&c.y>0.&&c.y<1.&&c.z<1.)s=texture(directionalShadowMap[0],vec3(c.xy,c.z-.002));
    #endif
      vec3 blade=mix(.5,1.42,vK.x)*vK.z*vec3(1.,mix(1.,1.05,vK.x),1.),col=(b*vK.y+(a-b)*s)*blade;${stage.alone ? 'float d=distance(vec2(vUv2.x-.5,.5-vUv2.y)*480.,centre.xz);gl_FragColor=shade(a*blade,col,smoothstep(128.,84.,d));}' : `gl_FragColor=vec4(col,1.);${END}}`}`,
    /* glsl */ `#include <common>
    #include <shadowmap_pars_vertex>
    attribute vec4 iA,iB;uniform vec4 paw[4];uniform vec4 ball[22];uniform float time;varying vec2 vUv2;varying vec3 vK;
    void main(){float t=position.y,h=iA.w,open=1.;vec3 root=vec3(iA.x,0.,iA.y);vec2 push=vec2(0.);
      for(int i=0;i<4;i++){vec2 d=root.xz-paw[i].xz;float l=length(d),k=smoothstep(5.4,1.6,l)*smoothstep(9.,2.,paw[i].y);h*=1.-k*.5;push+=d/max(l,.2)*k;}
      for(int i=0;i<22;i++){vec3 d=ball[i].xyz-root;float q=ball[i].w*1.2,u=q*q-dot(d.xz,d.xz);if(u>0.)h=min(h,max(d.y-sqrt(u),.5));float l2=dot(d,d);open*=1.-min(max(d.y,0.)/sqrt(l2+.01)*ball[i].w*ball[i].w/l2,.95)*.8;}
      float wind=sin(time*1.6+root.x*.035+root.z*.02)*.5+sin(time*3.7+iB.w+root.x*.09)*.22;vec2 dir=vec2(cos(iA.z),sin(iA.z))*iB.x+push*1.5+vec2(.10,.05)*wind;float bend=length(dir);
      vec3 p=root+vec3(dir.x*h*t*t,h*t*(1.-.28*min(bend,1.4)*t),dir.y*h*t*t);vec2 sd=normalize(vec2(-sin(iA.z),cos(iA.z)));float far=max(1.,distance(cameraPosition,root)/260.);
      p.xz+=sd*position.x*iB.y*far*(1.-pow(t,2.)*.92);vK=vec3(t,open,iB.z);vUv2=vec2(.5+root.x/480.,.5-root.z/480.);vec4 worldPosition=vec4(p,1.);vec3 transformedNormal=vec3(0.,1.,0.);gl_Position=projectionMatrix*viewMatrix*worldPosition;
      #include <shadowmap_vertex>
    }`,
  );
  const o = new THREE.Mesh(g, m);
  o.receiveShadow = true;
  o.frustumCulled = false;
  return o;
}

const LEAF = [
  [
    [0, 0.02],
    [0.08, 0.2],
    [0.2, 0.36],
    [0.36, 0.44],
    [0.54, 0.42],
    [0.72, 0.31],
    [0.87, 0.16],
    [1, 0.01],
  ],
  [
    [0, 0.03],
    [0.02, 0.3],
    [0.14, 0.52],
    [0.2, 0.3],
    [0.34, 0.36],
    [0.42, 0.72],
    [0.52, 0.38],
    [0.62, 0.24],
    [0.78, 0.34],
    [0.82, 0.16],
    [1, 0.01],
  ],
  [
    [0, 0.02],
    [0.12, 0.1],
    [0.2, 0.22],
    [0.27, 0.13],
    [0.38, 0.32],
    [0.46, 0.17],
    [0.6, 0.38],
    [0.68, 0.2],
    [0.82, 0.26],
    [0.93, 0.1],
    [1, 0.01],
  ],
];
function leafShape(k, curl, cup) {
  const V = [];
  const C = [];
  const I = [];
  const o = LEAF[k];
  o.forEach(([t, h]) => {
    for (const u of [-1, 0, 1]) {
      V.push(t - 0.5, curl * (t - 0.45) ** 2 * 1.6 + abs(u) * h * cup, u * h);
      const c = u ? 1 : 0.72;
      C.push(c, c, c);
    }
  });
  for (let i = 0; i < o.length - 1; i++) {
    for (const j of [0, 1]) {
      const a = i * 3 + j;
      I.push(a, a + 1, a + 4, a, a + 4, a + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}
export function leaves(_stage) {
  // a few loose leaves around the paws, and some still coming down
  const r = seeded(9);
  const group = new THREE.Group();
  const PAL = [
    [0.42, 0.2, 0.03],
    [0.48, 0.28, 0.045],
    [0.36, 0.12, 0.022],
    [0.26, 0.08, 0.018],
    [0.21, 0.11, 0.04],
  ];
  const fall = [];
  const M = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  const col = new THREE.Color();
  LEAF.forEach((_, k) => {
    const n = 90;
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.62,
      side: THREE.DoubleSide,
    });
    const m = new THREE.InstancedMesh(leafShape(k, 0.22, 0.16), mat, n);
    m.receiveShadow = true;
    m.frustumCulled = false;
    group.add(m);
    for (let i = 0; i < n; i++) {
      const c = PAL[floor(r() * 5)];
      const b = lerp(0.65, 1.2, r());
      const sz = lerp(5, 8.6, r());
      const flying = i < 7;
      m.setColorAt(i, col.setRGB(c[0] * b, c[1] * b, c[2] * b));
      if (flying) {
        fall.push({
          m,
          i,
          sz,
          t: r() * 14,
          x: (r() - 0.5) * 460,
          z: (r() - 0.5) * 460,
          a: r() * 6,
          f: lerp(0.7, 1.2, r()),
          rest: 0,
        });
      } else {
        const d = 22 + sqrt(r()) * 160;
        const a = r() * 2 * PI;
        M.compose(
          p.set(cos(a) * d, 0.6 + r() * 1.2, sin(a) * d),
          q.setFromEuler(e.set((r() - 0.5) * 0.7, r() * 6.28, (r() - 0.5) * 0.6)),
          s.setScalar(sz),
        );
        m.setMatrixAt(i, M);
      }
    }
  });
  group.userData.tick = (dt) => {
    for (const L of fall) {
      L.t += dt * L.f;
      const T = 9;
      const h = 300 * (1 - L.t / T);
      const y = max(h, 0.8);
      if (L.t > T + 9) {
        L.t = 0;
        L.x = (Math.random() - 0.5) * 460;
        L.z = (Math.random() - 0.5) * 460;
      }
      const w = h > 0.8 ? L.t : T;
      const sw = sin(w * 2.1 + L.a);
      const near = min(max(h, 0) / 30, 1);
      M.compose(
        p.set(L.x + sw * 26 + w * 6, y, L.z + cos(w * 1.6 + L.a) * 20),
        q.setFromEuler(
          e.set((0.25 + 0.6 * sw) * near, L.a + w * 1.1, 0.8 * cos(w * 2.1 + L.a) * near),
        ),
        s.setScalar(L.sz),
      );
      L.m.setMatrixAt(L.i, M);
      L.m.instanceMatrix.needsUpdate = true;
    }
  };
  return group;
}

export function drift(stage, o) {
  // snowflakes, or dust that only shows where the sun comes in
  const n = o.n;
  const r = seeded(5);
  const P = new Float32Array(n * 3);
  const S = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    P.set([r(), r(), r()], i * 3);
    S.set([lerp(o.size[0], o.size[1], r() ** 2), r() * 6.28, lerp(0.7, 1.3, r()), r()], i * 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('s', new THREE.BufferAttribute(S, 4));
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      time: stage.u.time,
      sunDirW: stage.cook.sunDirW,
      sunMap: stage.cook.sunMap,
      col: { value: new THREE.Vector3(...o.color) },
      fallV: { value: o.fall },
      tall: { value: o.height },
      beam: { value: o.beam ? 1 : 0 },
      px: stage.px,
      mid: { value: new THREE.Vector3(0, 0, 0) },
    },
    vertexShader: /* glsl */ `attribute vec4 s;uniform float time,fallV,tall,px,beam;uniform vec3 mid,sunDirW;uniform sampler2D sunMap;varying float vA;
      void main(){vec3 box=vec3(520.,tall,520.),q=position*box;q.y-=time*fallV*s.z;q.x+=sin(time*.6*s.z+s.y)*14.+time*fallV*.25;q.z+=cos(time*.47*s.z+s.y*2.)*14.;q=mod(q,box)-vec3(260.,0.,260.);q+=vec3(mid.x,0.,mid.z);
        vec4 v=viewMatrix*vec4(q,1.);gl_Position=projectionMatrix*v;float d=max(-v.z,8.),blur=abs(d-250.)/d*1.6;float size=s.x+blur*.55;gl_PointSize=max(size*px/d,1.);vA=min(s.x*s.x/(size*size)*1.5,1.)*smoothstep(20.,70.,d)*smoothstep(0.,14.,q.y+4.);
        if(beam>0.){vec3 h=q-sunDirW*(q.y/sunDirW.y);vec2 u=vec2(.5+h.x/480.,.5-h.z/480.);vA*=u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.?texture2D(sunMap,u).r:0.;}}`,
    fragmentShader: `uniform vec3 col;varying float vA;void main(){float r=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.45,r)*vA;if(a<.004)discard;gl_FragColor=vec4(col,a);${END}}`,
  });
  const p = new THREE.Points(g, m);
  p.frustumCulled = false;
  p.renderOrder = 5;
  return p;
}

export class Prints {
  // a height map of the ground that every paw presses into
  constructor(r) {
    this.r = r;
    this.rt = new THREE.WebGLRenderTarget(1024, 1024, {
      depthBuffer: false,
      type: THREE.UnsignedByteType,
    });
    this.rt.texture.colorSpace = THREE.NoColorSpace;
    this.cam = new THREE.OrthographicCamera(-240, 240, 240, -240, -1, 1);
    this.scene = new THREE.Scene();
    this.clear();
    const mk = (f) =>
      new THREE.Mesh(
        new THREE.PlaneGeometry(2, 2),
        new THREE.ShaderMaterial({
          transparent: true,
          depthTest: false,
          depthWrite: false,
          blending: THREE.CustomBlending,
          blendEquation: THREE.MaxEquation,
          blendSrc: THREE.OneFactor,
          blendDst: THREE.OneFactor,
          uniforms: { k: { value: 1 } },
          vertexShader:
            'varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
          fragmentShader: `varying vec2 q;uniform float k;float e(vec2 c,vec2 r){vec2 d=(q-c)/r;return smoothstep(1.,.2,length(d));}void main(){float h=${f};gl_FragColor=vec4(vec3(h*k),1.);}`,
        }),
      );
    this.paw = mk(
      '.5*smoothstep(1.,.3,length(q*vec2(1.,1.12)))+.5*max(max(e(vec2(-.24,0.),vec2(.38,.44)),max(e(vec2(.5,.19),vec2(.28,.19)),e(vec2(.5,-.19),vec2(.28,.19)))),max(e(vec2(.14,.5),vec2(.28,.19)),e(vec2(.14,-.5),vec2(.28,.19))))',
    );
    this.body = mk('e(vec2(0.),vec2(1.))');
    this.wipe = mk('1.');
    this.wipe.material.blendEquation = THREE.ReverseSubtractEquation;
    this.scene.add(this.paw, this.body, this.wipe);
    this.prev = [false, false, false, false];
    this.t = 0;
    this.fade = 1;
  }
  draw(o, x, z, yaw, w, h, k) {
    this.paw.visible = o === this.paw;
    this.body.visible = o === this.body;
    this.wipe.visible = o === this.wipe;
    o.position.set(x, -z, 0);
    o.rotation.z = yaw;
    o.scale.set(w, h, 1);
    o.material.uniforms.k.value = k;
    const R = this.r;
    const a = R.autoClear;
    const t = R.getRenderTarget();
    R.autoClear = false;
    R.setRenderTarget(this.rt);
    R.render(this.scene, this.cam);
    R.setRenderTarget(t);
    R.autoClear = a;
  }
  clear() {
    const R = this.r;
    const t = R.getRenderTarget();
    const c = new THREE.Color();
    const a = R.getClearAlpha();
    R.getClearColor(c);
    R.setRenderTarget(this.rt);
    R.setClearColor(0, 1);
    R.clear(true, false, false);
    R.setRenderTarget(t);
    R.setClearColor(c, a);
  }
  tick(actor, stage, dt) {
    this.fade -= dt;
    if (this.fade < 0) {
      this.fade = 0.8;
      this.draw(this.wipe, 0, 0, 0, 240, 240, 0.0045);
    } // old prints fill in again within a few minutes
    actor.ft.forEach((F, i) => {
      const down =
        !F.air && actor.v[['FR', 'FL', 'HR', 'HL'][i] + '_free'] < 0.3 && actor.v.jy < 0.5;
      if (down && !this.prev[i]) {
        this.draw(
          this.paw,
          F.x + cos(F.yaw) * 1.8 * actor.s,
          F.z - sin(F.yaw) * 1.8 * actor.s,
          F.yaw,
          5.6 * actor.s,
          5.2 * actor.s,
          1,
        );
      }
      this.prev[i] = down;
    });
    this.t -= dt;
    if (this.t < 0 && actor.posture !== 'stand') {
      this.t = 0.12;
      for (const b of stage.u.ball.value) {
        const h = b.w * 1.25;
        const u = h * h - (b.y + 1) ** 2;
        if (u > 1 && b.w > 3) {
          const q = sqrt(u) * 1.15;
          this.draw(this.body, b.x, b.z, 0, q, q, 0.55);
        }
      }
    }
  }
}
export function dressStage(stage, level) {
  // build what a place needs the first time it is shown
  const E = stage.extras;
  const u = stage.u;
  stage.px = stage.px || { value: 1000 };
  stage.dress = (_name) => {
    const P = stage.place;
    const on = (k, make) => {
      if (!E[k]) stage.scene.add((E[k] = make()));
      E[k].visible = true;
    };
    if (P.grass) on('grass', () => grass(stage, level.grass));
    if (stage.alone) {
      u.marks.value = 0;
      return;
    }
    if (P.leaves) on('leaves', () => leaves(stage));
    if (P.flakes) {
      on('flakes', () =>
        drift(stage, {
          n: 620,
          size: [0.32, 0.85],
          color: [1.35, 1.4, 1.5],
          fall: 34,
          height: 330,
        }),
      );
    }
    if (P.motes) {
      on('motes', () =>
        drift(stage, {
          n: 260,
          size: [0.07, 0.16],
          color: [2.6, 2.2, 1.6],
          fall: 1.6,
          height: 230,
          beam: true,
        }),
      );
    }
    if (P.prints) {
      stage.prints = stage.prints || new Prints(stage.r);
      stage.prints.clear();
      stage.prints.prev.fill(false);
      u.mark.value = stage.prints.rt.texture;
      u.marks.value = P.flakes ? 1.15 : 0.95;
    } else {
      u.marks.value = 0;
    }
  };
  stage.tick = (actor, dt) => {
    stage.follow(actor, dt);
    if (stage.alone) return;
    if (stage.place.leaves && E.leaves) E.leaves.userData.tick(dt);
    if (stage.place.prints && stage.prints) stage.prints.tick(actor, stage, dt);
  };
}

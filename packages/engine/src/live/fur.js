// Materials and meshes for one grown dog: skin, coat, eyes, nose, mouth, whiskers, claws.
import * as THREE from 'three';
import { JAW_OPEN, LID, TOES, pawSize } from '../body/anatomy.js';
const { sin, cos, sqrt, max, exp, PI } = Math;
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => {
  x = clamp((x - a) / (b - a));
  return x * x * (3 - 2 * x);
};

export const swap = (src, pairs) =>
  pairs.reduce((s, [a, b]) => {
    if (!s.includes(a)) console.warn('shader hook missing', a);
    return s.replace(a, () => b);
  }, src);
// shared by every dog: time, light directions in view space, hair thickness, breathing
export const U = {
  time: { value: 0 },
  sunV: { value: new THREE.Vector3(0, 1, 0) },
  upV: { value: new THREE.Vector3(0, 1, 0) },
  thick: { value: 1 },
  breath: { value: 0 },
  sheen: { value: 1 },
  glow: { value: 1 },
  floor: { value: 0.1 },
  catchV: { value: new THREE.Vector3(0.3, 0.8, 0.5).normalize() },
};

// sunlight that reaches the dog through leaves or window panes: a map of the light on the ground, looked up along the sun's rays
export const COOK = {
  sunMap: { value: null },
  sunOn: { value: 0 },
  sunDirW: { value: new THREE.Vector3(0, 1, 0) },
  sunCol: { value: new THREE.Vector3(1, 0.9, 0.7) },
};
const RAYS = /* glsl */ `uniform sampler2D sunMap;uniform float sunOn;uniform vec3 sunDirW,sunCol;varying vec3 vW;
  float through(){if(sunOn<.5)return 1.;vec3 g=vW-sunDirW*((vW.y-10.)/max(sunDirW.y,.05));return texture2D(sunMap,vec2(.5+g.x/480.,.5-g.z/480.)).r;}
`;
const LETIN =
  '#include <lights_fragment_end>\nfloat thr=through();reflectedLight.directDiffuse*=thr;reflectedLight.directSpecular*=thr;';
// tones down reflections of the surroundings on wet surfaces
const dim = (k) =>
  `#include <lights_fragment_end>\n{float rk=${k};reflectedLight.indirectSpecular*=rk;clearcoatSpecularIndirect*=rk;}`;
const BONEMIX =
  'mat4 M=boneMatX*skinWeight.x+boneMatY*skinWeight.y+boneMatZ*skinWeight.z+boneMatW*skinWeight.w;';
const STRAND = /* glsl */ `
  attribute vec3 iRoot;attribute vec4 iNor,iDir,iLock,iCol,iTip,iPar;uniform float time,thick,breath,floorY;uniform sampler2D lagTex;
  vec3 R0,N0,F0,C0,S0,G0;float L;
  vec3 trail(int b){return texelFetch(lagTex,ivec2(b,0),0).xyz+cross(texelFetch(lagTex,ivec2(b,1),0).xyz,R0-texelFetch(lagTex,ivec2(b,2),0).xyz);}
  void setup(mat4 M,vec4 si,vec4 sw){
    mat3 K=mat3(M);L=iDir.w*20.;N0=normalize(K*iNor.xyz);F0=normalize(K*iDir.xyz);C0=K*iLock.xyz*4.;S0=cross(F0,N0);
    R0=(M*vec4(iRoot,1.)).xyz+N0*breath*iTip.w;
    vec3 lag=trail(int(si.x+.5))*sw.x+trail(int(si.y+.5))*sw.y;
    float drop=min(L*.045,.4)*(1.-max(N0.y,0.)),sway=sin(time*1.7+iRoot.x*.12+iRoot.y*.09)*.012;
    G0=(vec3(sway*.5,-drop,sway)+lag)*L;}
  vec3 strand(float t){float t2=t*t;vec3 p=R0+F0*L*(t-.1*t2)+N0*L*iPar.x*(t-.62*t2)+G0*t2+C0*t2+S0*sin(t*4.+iPar.y*6.283)*iPar.z*.25*L*t;
    p.y=max(p.y,floorY+iPar.y*.25);return p;}
`;
export function skinMaterial(_u) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.8 });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { upV: U.upV, ...COOK });
    s.vertexShader = swap(s.vertexShader, [
      [
        '#include <common>',
        '#include <common>\nattribute vec4 aCol,aFlow;varying vec3 vC,vP,vF,vB,vW;varying float vAO,vBare;',
      ],
      [
        '#include <skinning_vertex>',
        '#include <skinning_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;',
      ],
      [
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvC=aCol.rgb*aCol.rgb;vAO=aCol.a;vBare=aFlow.w;vP=position;vF=normalize(aFlow.xyz);vB=cross(normalize(normal),vF);',
      ],
    ]);
    s.fragmentShader = swap(s.fragmentShader, [
      ['#include <lights_fragment_end>', LETIN],
      [
        '#include <common>',
        `#include <common>
        ${RAYS}varying vec3 vC,vP,vF,vB;varying float vAO,vBare;
        float h2(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
        float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`,
      ],
      [
        '#include <color_fragment>',
        `float bare=clamp(vBare,0.,1.);vec2 g=vec2(dot(vP,normalize(vF)),dot(vP,normalize(vB)));
        float hair=n2(g*vec2(1.6,17.))*.6+n2(g*vec2(3.,37.)+7.)*.4;diffuseColor.rgb=vC*mix(mix(.55,1.35,hair),1.,smoothstep(.1,.6,bare));`,
      ],
      [
        '#include <roughnessmap_fragment>',
        'float roughnessFactor=mix(.95,.42,smoothstep(.3,.9,bare));',
      ],
      [
        '#include <aomap_fragment>',
        'float ao=mix(.55,1.,vAO)*vAO;reflectedLight.indirectDiffuse*=ao;reflectedLight.indirectSpecular*=ao*smoothstep(.2,.9,bare);reflectedLight.directSpecular*=smoothstep(.2,.9,bare);',
      ],
    ]);
  };
  return mat;
}
export function furMaterial(u) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      time: U.time,
      sunV: U.sunV,
      upV: U.upV,
      thick: U.thick,
      breath: U.breath,
      sheen: U.sheen,
      glow: U.glow,
      floorY: U.floor,
      lagTex: u.lagTex,
      ...COOK,
    });
    s.vertexShader = swap(s.vertexShader, [
      [
        '#include <common>',
        '#include <common>\n' + STRAND + 'varying vec3 vCr,vCt,vTan,vW;varying float vT,vAO,vBand;',
      ],
      [
        '#include <beginnormal_vertex>',
        'vec3 objectNormal=normalize(iNor.xyz+iLock.xyz*.5+iDir.xyz*.22);',
      ],
      [
        '#include <begin_vertex>',
        BONEMIX +
          `setup(M,skinIndex,skinWeight);
        float t=position.y;vec3 transformed=strand(t),tan_=normalize(strand(t+.06)-transformed),eye_=normalize(cameraPosition-transformed);
        float far=distance(cameraPosition,transformed);
        transformed+=normalize(cross(tan_,eye_))*position.x*iPar.w*.2*thick*(1.-pow(t,2.2)*.93)*max(1.,far/270.);
        vTan=normalize((viewMatrix*vec4(tan_,0.)).xyz);vT=t;vCr=iCol.rgb*iCol.rgb;vCt=iTip.rgb*iTip.rgb;vBand=iCol.a;vAO=iNor.w;vW=transformed;`,
      ],
      ['#include <skinning_vertex>', ''],
    ]);
    s.fragmentShader = swap(s.fragmentShader, [
      ['#include <lights_fragment_end>', LETIN],
      [
        '#include <common>',
        '#include <common>\n' +
          RAYS +
          'varying vec3 vCr,vCt,vTan;varying float vT,vAO,vBand;uniform vec3 sunV,upV;uniform float sheen,glow;',
      ],
      [
        '#include <color_fragment>',
        'vec3 hairC=mix(vCr,vCt,smoothstep(vBand-.22,vBand+.22,vT));diffuseColor.rgb=hairC*mix(.48,1.1,smoothstep(0.,.72,vT));',
      ],
      [
        '#include <normal_fragment_begin>',
        'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;',
      ],
      [
        '#include <aomap_fragment>',
        `float ao=mix(.55,1.,vAO)*vAO;reflectedLight.indirectDiffuse*=ao;reflectedLight.indirectSpecular=vec3(0.);reflectedLight.directSpecular=vec3(0.);
        vec3 inv=1./max(diffuseColor.rgb,vec3(.002)),litSun=reflectedLight.directDiffuse*inv,litSky=reflectedLight.indirectDiffuse*inv;`,
      ],
      [
        '#include <opaque_fragment>',
        `
        vec3 V=normalize(vViewPosition),T=normalize(vTan+normal*.1),H1=normalize(sunV+V),H2=normalize(upV+V);
        float a=dot(T,H1),b=dot(T,H2),k1=max(1.-a*a,0.),k2=max(1.-b*b,0.),root=smoothstep(.05,.7,vT);vec3 warm=mix(vec3(1.),min(hairC*2.4,vec3(1.)),.5);
        outgoingLight+=(litSun*(pow(k1,48.)*.055+pow(k1,8.)*.028*warm)+litSky*(pow(k2,14.)*.05+.008)*warm)*root*sheen;
        outgoingLight+=hairC*litSky*glow*pow(1.-abs(dot(V,normal)),3.)*vT*.35;
        float edge=1.-abs(dot(V,normal));outgoingLight+=sunCol*thr*(hairC*1.1+.012)*glow*pow(max(dot(-V,sunV)+.12,0.),2.)*edge*edge*vT; // light coming through the coat's edge
        #include <opaque_fragment>`,
      ],
    ]);
  };
  return mat;
}
function furShadow(u) {
  // the coat casts shadows too, with fewer, wider hairs
  const mat = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    side: THREE.DoubleSide,
  });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      time: U.time,
      breath: U.breath,
      floorY: U.floor,
      thick: U.thick,
      lagTex: u.lagTex,
    });
    s.vertexShader = swap(s.vertexShader, [
      ['#include <common>', '#include <common>\n' + STRAND],
      [
        '#include <begin_vertex>',
        BONEMIX +
          'setup(M,skinIndex,skinWeight);vec3 transformed=strand(position.y);transformed+=S0*position.x*.17;',
      ],
      ['#include <skinning_vertex>', ''],
    ]);
    if (!s.vertexShader.includes('skinbase')) {
      s.vertexShader = s.vertexShader.replace('vec3 transformed', 'vec3 transformed');
    }
  };
  return mat;
}
export function ribbon(S) {
  const g = new THREE.InstancedBufferGeometry();
  const P = [];
  const ix = [];
  const N = [];
  for (let k = 0; k <= S; k++) {
    P.push(-1, k / S, 0, 1, k / S, 0);
    N.push(0, 1, 0, 0, 1, 0);
  }
  for (let k = 0; k < S; k++) {
    const a = k * 2;
    ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  g.setIndex(ix);
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  return g;
}

export function dressDog(d, rig, info, opt) {
  // d: arrays from the worker; info: the dog's entry in DOGS
  const u = { lagTex: { value: rig.lagTex } };
  const group = new THREE.Group();
  const out = { group, u };
  // skin
  const k = d.skin;
  const g = new THREE.BufferGeometry();
  const A = (a, n, norm = true) => new THREE.BufferAttribute(a, n, norm);
  g.setAttribute('position', A(k.pos, 3, false));
  g.setAttribute('normal', A(k.nor, 4));
  g.setAttribute('aCol', A(k.col, 4));
  g.setAttribute('aFlow', A(k.flow, 4));
  g.setAttribute('skinIndex', A(k.si, 4, false));
  g.setAttribute('skinWeight', A(k.sw, 4));
  g.setIndex(A(k.idx, 1, false));
  const skin = new THREE.SkinnedMesh(g, skinMaterial(u));
  skin.bind(rig.skeleton, new THREE.Matrix4());
  skin.castShadow = skin.receiveShadow = true;
  skin.material.shadowSide = THREE.FrontSide;
  /* so the shadow starts right at the paws */ skin.frustumCulled = false;
  group.add(skin);
  out.skin = skin;
  // coat
  const f = d.fur;
  const h = ribbon(opt.segs);
  const I = (a, n, norm = true) => new THREE.InstancedBufferAttribute(a, n, norm);
  const attrs = {
    iRoot: I(f.root, 3, false),
    iNor: I(f.nor, 4),
    iDir: I(f.dir, 4),
    iLock: I(f.lock, 4),
    iCol: I(f.col, 4),
    iTip: I(f.tip, 4),
    iPar: I(f.par, 4),
    skinIndex: I(f.si, 4, false),
    skinWeight: I(f.sw, 4),
  };
  for (const n in attrs) h.setAttribute(n, attrs[n]);
  h.instanceCount = f.n;
  const fur = new THREE.SkinnedMesh(h, furMaterial(u));
  fur.bind(rig.skeleton, new THREE.Matrix4());
  fur.frustumCulled = false;
  fur.receiveShadow = true;
  group.add(fur);
  out.fur = fur;
  out.count = f.n;
  if (opt.furShadow) {
    const hs = ribbon(2);
    for (const n in attrs) hs.setAttribute(n, attrs[n]);
    hs.instanceCount = (f.n * opt.furShadow) | 0;
    const c = new THREE.SkinnedMesh(
      hs,
      new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
    );
    c.bind(rig.skeleton, new THREE.Matrix4());
    c.frustumCulled = false;
    c.castShadow = true;
    c.customDepthMaterial = furShadow(u);
    group.add(c);
    out.furCast = c;
  }
  face(d, rig, info, out);
  return out;
}

function face(d, rig, info, out) {
  const { hs, O } = d;
  const HP = (x, y, z = 0) => new THREE.Vector3(O[0] + x * hs, O[1] + y * hs, z * hs);
  const mz = (x) => (x < 11.6 ? x : 11.6 + (x - 11.6) * d.muzLen);
  const col = (a) => new THREE.Color(a[0], a[1], a[2]);
  const sk = info.skin;
  const put = (o, b) => {
    o.position.sub(rig.rest[b]);
    rig.bone[b].add(o);
    return o;
  };
  // eyes: an iris painted on the front of a wet sphere
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  const [i0, i1, i2] = info.iris;
  g.fillStyle = '#1b110c';
  g.fillRect(0, 0, 512, 512);
  const R = 226;
  const disc = (r, f) => {
    g.fillStyle = f;
    g.beginPath();
    g.arc(256, 256, r, 0, 7);
    g.fill();
  };
  const pr = R * info.pupil;
  g.fillStyle = '#6b574b';
  g.fillRect(0, 0, 512, 512);
  disc(R + 14, '#1a0f0a');
  let q = g.createRadialGradient(256, 256, pr * 0.8, 256, 256, R);
  [
    [0, i0],
    [0.4, i1],
    [0.8, i0],
    [1, i2],
  ].forEach((s) => q.addColorStop(...s));
  disc(R, q);
  let sd = 5;
  const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 520; i++) {
    const a = rnd() * 6.283;
    const r0 = pr + rnd() * 26;
    const r1 = lerp(pr, R, 0.5 + rnd() * 0.45);
    g.strokeStyle = rnd() < 0.5 ? i1 : i2;
    g.globalAlpha = rnd() * 0.4;
    g.lineWidth = 1 + rnd() * 2;
    g.beginPath();
    g.moveTo(256 + cos(a) * r0, 256 + sin(a) * r0);
    g.lineTo(256 + cos(a + 0.04) * r1, 256 + sin(a + 0.04) * r1);
    g.stroke();
  }
  g.globalAlpha = 1;
  q = g.createRadialGradient(256, 256, pr * 0.9, 256, 256, pr * 1.08);
  q.addColorStop(0, '#030202');
  q.addColorStop(1, 'rgba(3,2,2,0)');
  disc(pr * 1.08, q);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const eg = new THREE.SphereGeometry(d.R, 48, 32);
  const ep = eg.attributes.position; // the front of the ball faces +x
  for (let i = 0; i < ep.count; i++) {
    const f = ep.getX(i) > -0.01 ? 1 : 9;
    const x = ep.getX(i) / d.R;
    const bulge = 1 + 0.035 * ss(0.72, 1, x);
    eg.attributes.uv.setXY(
      i,
      clamp(0.5 - (ep.getZ(i) / d.R) * 0.56 * f),
      clamp(0.5 + (ep.getY(i) / d.R) * 0.56 * f),
    );
    ep.setXYZ(i, ep.getX(i) * bulge, ep.getY(i) * bulge, ep.getZ(i) * bulge);
  }
  const em = new THREE.MeshPhysicalMaterial({
    map,
    roughness: 0.3,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
  });
  const lidA = { value: LID.up };
  em.onBeforeCompile = (s) => {
    s.uniforms.lidA = lidA;
    s.uniforms.catchV = U.catchV;
    s.vertexShader = swap(s.vertexShader, [
      ['#include <common>', '#include <common>\nvarying vec3 vE;'],
      ['#include <begin_vertex>', '#include <begin_vertex>\nvE=normalize(position);'],
    ]);
    s.fragmentShader = swap(s.fragmentShader, [
      [
        '#include <common>',
        '#include <common>\nvarying vec3 vE;uniform float lidA;uniform vec3 catchV;',
      ],
      ['#include <lights_fragment_end>', dim('.2')],
      [
        '#include <color_fragment>',
        '#include <color_fragment>\nfloat el=asin(clamp(vE.y,-1.,1.)),shade=smoothstep(lidA+.05,lidA-.62,el)*smoothstep(-.62,-.38,el);diffuseColor.rgb*=mix(.12,1.,shade);',
      ],
      [
        '#include <opaque_fragment>',
        'vec3 rv=reflect(-normalize(vViewPosition),normal);outgoingLight+=vec3(.9,.95,1.)*(smoothstep(.972,.986,dot(rv,catchV))*.75+smoothstep(.8,.99,dot(rv,catchV))*.05);outgoingLight=mix(outgoingLight*.35,outgoingLight,smoothstep(lidA+.02,lidA-.3,el));\n#include <opaque_fragment>',
      ],
    ]);
  };
  out.eyes = d.eyes.map((E, _i) => {
    const f = new THREE.Vector3(...E.f);
    const up = new THREE.Vector3(...E.u);
    const e = new THREE.Group();
    e.position.set(...E.c);
    e.quaternion.setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(f, up, new THREE.Vector3().crossVectors(f, up)),
    );
    const ball = new THREE.Mesh(eg, em);
    e.add(ball);
    put(e, 'head');
    return ball;
  });
  out.lidA = lidA;
  rig.lidAxis = d.eyes.map((E) =>
    new THREE.Vector3()
      .crossVectors(new THREE.Vector3(...E.f), new THREE.Vector3(...E.u))
      .normalize(),
  );
  // nose
  const ng = new THREE.BufferGeometry();
  ng.setAttribute('position', new THREE.BufferAttribute(d.nose.pos, 3));
  ng.setAttribute('normal', new THREE.BufferAttribute(d.nose.nor, 3));
  ng.setAttribute('color', new THREE.BufferAttribute(d.nose.ao, 3));
  ng.setIndex(new THREE.BufferAttribute(d.nose.idx, 1));
  const nm = new THREE.MeshPhysicalMaterial({
    color: col(sk.nose),
    vertexColors: true,
    roughness: 0.52,
    clearcoat: 0.35,
    clearcoatRoughness: 0.3,
  });
  nm.onBeforeCompile = (s) => {
    s.fragmentShader = swap(s.fragmentShader, [
      ['#include <lights_fragment_end>', dim('.5*vColor.r')],
    ]);
  };
  const nose = new THREE.Mesh(ng, nm);
  nose.scale.setScalar(d.noseS);
  nose.position.set(...d.noseAt);
  nose.castShadow = true;
  put(nose, 'head');
  if (d.collar) {
    // strap, ring and tag
    const cg = new THREE.BufferGeometry();
    cg.setAttribute('position', new THREE.BufferAttribute(d.collar.pos, 3));
    cg.setIndex(new THREE.BufferAttribute(d.collar.idx, 1));
    cg.computeVertexNormals();
    const strap = new THREE.Mesh(
      cg,
      new THREE.MeshStandardMaterial({
        color: info.collar,
        roughness: 0.8,
        side: THREE.DoubleSide,
      }),
    );
    strap.castShadow = strap.receiveShadow = true;
    put(strap, 'neck2');
    const metal = new THREE.MeshStandardMaterial({
      color: '#cfc8b8',
      roughness: 0.28,
      metalness: 1,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.1, 10, 28), metal);
    const tag = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.15, 0.16, 36).rotateX(PI / 2),
      metal,
    );
    const at = new THREE.Vector3(...d.collar.tag);
    ring.position.copy(at);
    ring.rotation.y = PI / 2;
    tag.position.copy(at).add(new THREE.Vector3(0.2, -1.7, 0));
    tag.rotation.y = PI / 2;
    tag.castShadow = true;
    put(ring, 'neck2');
    put(tag, 'neck2');
  }
  // teeth
  const ivory = new THREE.MeshStandardMaterial({ color: '#e6dcc6', roughness: 0.3 });
  const turn = (x, y) => {
    const dx = x - d.hinge[0];
    const dy = y - d.hinge[1];
    const c = cos(-JAW_OPEN);
    const s = sin(-JAW_OPEN);
    return [d.hinge[0] + dx * c - dy * s, d.hinge[1] + dx * s + dy * c];
  };
  const tooth = (x, y, z, h, r, up, b, lean = 0) => {
    if (b === 'jaw') [x, y] = turn(x, y);
    const t = new THREE.Mesh(
      new THREE.ConeGeometry(r * hs, h * hs, 10).translate(0, (h * hs) / 2, 0),
      ivory,
    );
    t.position.copy(HP(x, y, z));
    t.rotation.set(up < 0 ? PI : 0, 0, lean - (b === 'jaw' ? JAW_OPEN : 0));
    put(t, b);
  };
  for (const s of [1, -1]) {
    tooth(mz(17.4), -2.2, 1.05 * s * d.muzW, 1.15, 0.24, 1, 'jaw', -0.12);
    tooth(mz(17.9), -1.35, 1.25 * s * d.muzW, 1.25, 0.26, -1, 'head', 0.05);
    for (let i = 0; i < 3; i++) {
      tooth(mz(18.1 - i * i * 0.05), -2.3, (0.14 + i * 0.27) * s, 0.42, 0.14, 1, 'jaw', -0.2);
      tooth(mz(19.1 - i * i * 0.1), -1, (0.16 + i * 0.32) * s, 0.45, 0.16, -1, 'head');
    }
  }
  // tongue: three shapes, lying in the mouth, just over the lip and hanging out; the pant moves it from one to the next so it slides over the teeth
  const shape = (P, waist) => {
    const path = new THREE.CatmullRomCurve3(
      P.map(([x, y]) => {
        const [a, b] = turn(x, y);
        return HP(mz(a), b);
      }),
    );
    const nu = 40;
    const nv = 24;
    const V = [];
    const C = [];
    const I = [];
    for (let i = 0; i <= nu; i++) {
      const t = i / nu;
      const p = path.getPointAt(t);
      const e = path.getTangentAt(t);
      const tip = sqrt(max(1 - clamp((t - 0.8) / 0.2) ** 2, 0));
      const w =
        lerp(1.05, 1.42, ss(0.1, 0.75, t)) *
        (1 - waist * exp(-(((t - 0.63) / 0.13) ** 2))) *
        max(tip, 0.02) *
        hs *
        d.muzW;
      const th = lerp(0.42, 0.22, t) * max(tip, 0.05) * hs;
      for (let j = 0; j < nv; j++) {
        const a = (j / nv) * 2 * PI;
        const z = cos(a);
        const y = sin(a);
        const gr = y > 0 ? 0.2 * exp(-((z / 0.16) ** 2)) : 0;
        const o = y * th - gr * th * 1.6 + z * z * 0.3 * (1 - 0.6 * ss(0.6, 0.9, t)) * w * 0.5;
        const k = 1 - gr * 1.4;
        V.push(p.x - e.y * o, p.y + e.x * o, z * w);
        C.push(0.6 * k, 0.17 * k, 0.165 * k);
      }
    }
    for (let i = 0; i < nu; i++) {
      for (let j = 0; j < nv; j++) {
        const a = i * nv + j;
        const b = i * nv + ((j + 1) % nv);
        I.push(a, a + nv, b, b, a + nv, b + nv);
      }
    }
    return { V, C, I };
  };
  const inn = shape(
    [
      [7, -2.3],
      [9.5, -2.1],
      [12, -1.95],
      [14.2, -1.8],
      [16, -1.62],
      [17.2, -1.55],
    ],
    0.2,
  );
  const lip = shape(
    [
      [7, -2.3],
      [9.5, -2.05],
      [12, -1.75],
      [14.3, -1.45],
      [16.4, -1.25],
      [18, -1.28],
      [19.1, -1.7],
      [19.7, -2.5],
    ],
    0.3,
  );
  const hang = shape(
    [
      [7, -2.3],
      [10, -2],
      [13, -1.7],
      [16, -1.35],
      [18.3, -1.38],
      [19.8, -2.45],
      [20.4, -4.1],
      [20.4, -5.7],
    ],
    0.4,
  );
  const tg = new THREE.BufferGeometry();
  const pos = (o) => new THREE.Float32BufferAttribute(o.V, 3);
  const nor = (o) => {
    const h = new THREE.BufferGeometry();
    h.setAttribute('position', pos(o));
    h.setIndex(o.I);
    h.computeVertexNormals();
    return h.attributes.normal;
  };
  tg.setAttribute('position', pos(inn));
  tg.setAttribute('color', new THREE.Float32BufferAttribute(inn.C, 3));
  tg.setIndex(inn.I);
  tg.computeVertexNormals();
  tg.morphAttributes.position = [pos(lip), pos(hang)];
  tg.morphAttributes.normal = [nor(lip), nor(hang)];
  const tongue = new THREE.Mesh(
    tg,
    new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.42,
      clearcoat: 0.5,
      clearcoatRoughness: 0.25,
      side: THREE.DoubleSide,
    }),
  );
  tongue.morphTargetInfluences = [0, 0];
  out.lick = (k) => {
    tongue.morphTargetInfluences[0] = k < 0.5 ? 2 * k : 2 - 2 * k;
    tongue.morphTargetInfluences[1] = k < 0.5 ? 0 : 2 * k - 1;
  };
  tongue.castShadow = true;
  tongue.frustumCulled = false;
  put(tongue, 'jaw');
  out.tongue = tongue;
  // whiskers and the long hairs over the eyes
  const P = [];
  const N = [];
  const ix = [];
  const wk = (a, dir, L, sag) => {
    const n = 7;
    const o = P.length / 3;
    const s = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const p = a.clone().addScaledVector(dir, L * t);
      p.y -= sag * t * t * L;
      p.x -= 0.35 * t * t * L;
      const r = 0.018 * (1 - t * 0.85);
      for (const [u, v] of [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ]) {
        P.push(p.x + s.x * r * u, p.y + r * v, p.z + s.z * r * u);
        N.push(0, 1, 0);
      }
    }
    for (let i = 0; i < n; i++) {
      for (const k of [0, 2]) {
        const a = o + i * 4 + k;
        ix.push(a, a + 4, a + 1, a + 1, a + 4, a + 5);
      }
    }
  };
  for (const s of [1, -1]) {
    for (let i = 0; i < 12; i++) {
      wk(
        HP(
          mz(14.6 + (i % 4) * 0.85),
          -0.9 - ((i / 4) | 0) * 0.5,
          (2.5 - (i % 4) * 0.12) * d.muzW * s,
        ),
        new THREE.Vector3(0.15 + rnd() * 0.3, -0.05 - rnd() * 0.3, s).normalize(),
        (2.4 + rnd() * 2.2) * hs,
        0.15,
      );
    }
    for (let i = 0; i < 3; i++) {
      wk(
        HP(9.6, 4, (2 + i * 0.3) * s),
        new THREE.Vector3(0.5, 0.7 + rnd() * 0.3, s * (0.3 + rnd() * 0.5)).normalize(),
        (1.6 + rnd()) * hs,
        0.1,
      );
    }
  }
  const wg = new THREE.BufferGeometry();
  wg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  wg.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  wg.setIndex(ix);
  put(
    new THREE.Mesh(
      wg,
      new THREE.MeshStandardMaterial({
        color: info.whisker || '#d8d0c4',
        roughness: 0.4,
        side: THREE.DoubleSide,
      }),
    ),
    'head',
  );
  // claws
  const X = (x) => x - (1 - (info.shape.long ?? 1)) * 34 * clamp((x + 7) / 12, -1, 1);
  const cm = new THREE.MeshStandardMaterial({ color: sk.claw, roughness: 0.4 });
  const cg = new THREE.ConeGeometry(0.36, 1.6, 10).translate(0, 0.5, 0);
  for (const [b, x] of [
    ['fPaw', 15.4],
    ['hPaw', -25.9],
  ]) {
    for (const s of [1, -1]) {
      for (const [dz, dx] of TOES) {
        const m = d.size * pawSize(info.shape.bone ?? 1, b === 'fPaw');
        const z0 = 6.8 * lerp(1, info.shape.girth ?? 1, 0.7) * d.size;
        const t = new THREE.Mesh(cg, cm);
        t.scale.setScalar(m);
        t.position.set(X(x) * d.size + (dx + 1.75) * m, 1.35 * m, (z0 + dz * m) * s);
        t.rotation.z = -2.05;
        put(t, b + (s > 0 ? 'R' : 'L'));
      }
    }
  }
}

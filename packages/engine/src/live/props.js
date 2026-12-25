// Things the dog gets handed: a biscuit in the air and a bowl of water.
import * as THREE from 'three';

function biscuit() {
  // the classic bone shape, baked
  const s = new THREE.Shape();
  const r = 1.05;
  const l = 2.1;
  s.moveTo(-l, 0.55);
  s.absarc(-l - 0.35, 0.85, r * 0.82, -0.35, Math.PI * 1.12, false);
  s.absarc(-l - 0.35, -0.85, r * 0.82, Math.PI * 0.88, Math.PI * 2.1, false);
  s.lineTo(l, -0.55);
  s.absarc(l + 0.35, -0.85, r * 0.82, Math.PI * 0.9, Math.PI * 2.12, false);
  s.absarc(l + 0.35, 0.85, r * 0.82, -0.12 * Math.PI, Math.PI * 1.1, false);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: 0.5,
    bevelEnabled: true,
    bevelThickness: 0.3,
    bevelSize: 0.26,
    bevelSegments: 4,
    curveSegments: 14,
  }).translate(0, 0, -0.25);
  const p = g.attributes.position;
  const c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const k = 0.82 + 0.18 * Math.sin(x * 5.1 + y * 3.7) * Math.sin(y * 6.3 - x * 2.2);
    const e = Math.min(1, Math.abs(p.getZ(i)) / 0.5);
    c.set(
      [0.62 * k * (0.72 + 0.28 * e), 0.33 * k * (0.66 + 0.34 * e), 0.115 * k * (0.6 + 0.4 * e)],
      i * 3,
    );
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const m = new THREE.Mesh(
    g,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 }),
  );
  m.castShadow = true;
  return m;
}

function bowl() {
  const pts = [
    [0, 0.5],
    [5.2, 0.5],
    [6.6, 0.9],
    [7.7, 2.6],
    [8.15, 4.4],
    [8.4, 4.75],
    [8.8, 4.72],
    [8.95, 4.4],
    [9.3, 2],
    [9.9, 0.25],
    [9.9, 0],
    [0, 0],
  ].map((p) => new THREE.Vector2(...p));
  const g = new THREE.Group();
  const steel = new THREE.Mesh(
    new THREE.LatheGeometry(pts, 72),
    new THREE.MeshStandardMaterial({
      color: '#c9ccd0',
      metalness: 0.92,
      roughness: 0.28,
      side: THREE.DoubleSide,
    }),
  );
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(7.95, 64).rotateX(-Math.PI / 2).translate(0, 3.7, 0),
    new THREE.MeshPhysicalMaterial({
      color: '#35505a',
      roughness: 0.04,
      metalness: 0,
      transparent: true,
      opacity: 0.74,
      clearcoat: 1,
    }),
  );
  steel.castShadow = steel.receiveShadow = true;
  g.add(steel, water);
  water.material.onBeforeCompile = (s) => {
    s.uniforms.t = g.userData.t;
    s.uniforms.lap = g.userData.lap;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vQ;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=position.xz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vQ;uniform float t,lap;')
      .replace(
        '#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\nfloat rr=length(vQ-vec2(-1.5,0.));vec2 wd=(vQ-vec2(-1.5,0.))/max(rr,.05);float wv=cos(rr*3.4-t*13.)*exp(-rr*.16)*lap*.16;normal=normalize(normal+(viewMatrix*vec4(wd.x*wv,0.,wd.y*wv,0.)).xyz);',
      );
  };
  g.userData = { t: { value: 0 }, lap: { value: 0 } };
  return g;
}

export class Props {
  constructor(scene) {
    this.scene = scene;
    this.biscuit = null;
    this.bowl = null;
    this.from = new THREE.Vector3();
    this.now = null;
  }
  /** Put the things where the dog's movement says they are. mouth: where the dog's mouth is in the world. */
  tick(a, mouth, camera, dt) {
    if (a.toss) {
      if (!this.biscuit) this.scene.add((this.biscuit = biscuit()));
      const b = this.biscuit;
      const s = Math.min((a.t - a.toss.t0) / a.toss.T, 1);
      if (this.now !== a.toss) {
        this.now = a.toss;
        this.from
          .set(0, -0.34, -1)
          .applyQuaternion(camera.quaternion)
          .multiplyScalar(camera.position.distanceTo(mouth) * 0.42)
          .add(camera.position);
      }
      b.visible = true;
      b.scale.setScalar(0.58);
      b.position.lerpVectors(this.from, mouth, s);
      b.position.y += 15 * 4 * s * (1 - s);
      b.rotation.set(s * 5 + 1, s * 3, s * 7.5);
    } else if (this.biscuit) {
      this.biscuit.visible = false;
    }
    if (a.bowl > 0) {
      if (!this.bowl) this.scene.add((this.bowl = bowl()));
      const w = this.bowl;
      if (!w.visible || !this.set) {
        const r = a.dip.x;
        w.position.set(a.x + Math.cos(a.yaw) * r, -(a.sink || 0) * 0.4, a.z - Math.sin(a.yaw) * r);
        this.set = true;
      }
      w.visible = true;
      const e = a.bowl;
      w.scale.setScalar(Math.max(0.001, e * e * (3 - 2 * e)) * (0.75 + 0.25 * a.s));
      w.userData.t.value += dt;
      w.userData.lap.value +=
        ((a.v.tong > 0.1 ? 1 : 0) - w.userData.lap.value) * Math.min(1, dt * 4);
    } else if (this.bowl) {
      this.bowl.visible = false;
      this.set = false;
    }
  }
}

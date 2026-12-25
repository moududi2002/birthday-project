import * as THREE from 'three';
import gsap from 'gsap';
import { Face, type Look } from './face';
import { U } from './look';

export type Side = 'L' | 'R';
export type Pose = Record<string, [number, number, number]>;
const BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'armUL', 'armLL', 'handL', 'armUR', 'armLR', 'handR', 'legUL', 'legLL', 'footL', 'legUR', 'legLR', 'footR'];
/** mirror a left-side rotation onto the right side */
export const both = (name: string, r: [number, number, number]): Pose => ({ [name + 'L']: r, [name + 'R']: [r[0], -r[1], -r[2]] });

export const POSES: Record<string, Pose> = {
  idle: { ...both('armU', [0.02, 0, -0.42]), ...both('armL', [-0.3, 0, -0.08]) },
  shy: { ...both('armU', [-0.55, 0, -0.42]), ...both('armL', [-1.05, 0, -0.75]), head: [0.12, 0, 0.09] },
  wave: { armUL: [0.02, 0, -0.42], armLL: [-0.3, 0, -0.08], armUR: [-0.3, 0, -1.75], armLR: [-0.2, 0, -0.5], head: [0, 0, -0.08] },
  awe: { ...both('armU', [-0.85, 0, -0.35]), ...both('armL', [-1.65, 0, -0.5]), chest: [-0.05, 0, 0], head: [-0.3, 0, 0] },
  joy: { ...both('armU', [-2.45, 0, 0.35]), ...both('armL', [-0.4, 0, -0.3]), chest: [-0.08, 0, 0], head: [-0.1, 0, 0] },
  point: { armUL: [0.02, 0, -0.42], armLL: [-0.3, 0, -0.08], armUR: [-2.1, 0, 0.35], armLR: [-0.1, 0, 0.05], head: [-0.2, 0, 0] },
  offer: { ...both('armU', [-1.1, 0, -0.3]), ...both('armL', [-0.5, 0, -0.3]) },
};

const rim = { color: U.uRim, power: { value: 0.6 } };
/** adds a soft moonlit edge; keeps characters readable against the night */
export function withRim<T extends THREE.Material>(m: T, k = 1): T {
  m.onBeforeCompile = (s) => {
    s.uniforms.uRim = rim.color; s.uniforms.uRimP = rim.power;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uRim; uniform float uRimP;')
      .replace('#include <opaque_fragment>', `float rf = pow(1.0 - saturate(dot(normalize(normal), normalize(vViewPosition))), 2.6);
        outgoingLight += uRim * rf * uRimP * ${k.toFixed(2)} * (diffuseColor.rgb * .75 + .25) * (0.55 + 0.45 * normal.y);
        #include <opaque_fragment>`);
  };
  return m;
}

const v = Array.from({ length: 8 }, () => new THREE.Vector3()), q = Array.from({ length: 5 }, () => new THREE.Quaternion()), e = new THREE.Euler();

export class Character {
  root = new THREE.Group();
  bones: Record<string, THREE.Bone> = {};
  p: Record<string, { x: number; y: number; z: number }> = {};
  ik: Record<Side, { on: number; target: THREE.Vector3; pole: THREE.Vector3; hand: THREE.Euler | null }> = {
    L: { on: 0, target: new THREE.Vector3(), pole: new THREE.Vector3(0.4, -0.6, -0.8), hand: null }, R: { on: 0, target: new THREE.Vector3(), pole: new THREE.Vector3(-0.4, -0.6, -0.8), hand: null },
  };
  look = { on: 0, target: new THREE.Vector3() };
  walk = { on: 0, phase: 0, climb: 0 };
  body = { y: 0, sway: 0, breath: 1 };
  face: Face;
  private rest: Record<string, THREE.Vector3> = {};
  private dir: Record<string, THREE.Vector3> = {};
  constructor(gltf: any, look: Look) {
    const scene: THREE.Object3D = gltf.scene; this.root.add(scene); this.face = new Face(look);
    scene.traverse((o: any) => {
      if (o.isBone || BONES.includes(o.name)) { this.bones[o.name] = o; this.rest[o.name] = o.position.clone(); this.p[o.name] = { x: 0, y: 0, z: 0 }; }
      if (o.isSkinnedMesh) {
        o.frustumCulled = false; o.castShadow = o.name !== 'face'; o.receiveShadow = false;
        o.material = o.name === 'face'
          ? withRim(new THREE.MeshStandardMaterial({ map: this.face.tex, transparent: true, roughness: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 0)
          : withRim(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.74 }));
      }
    });
    for (const s of ['L', 'R']) { this.dir['armU' + s] = this.rest['armL' + s].clone().normalize(); this.dir['armL' + s] = this.rest['hand' + s].clone().normalize(); }
    this.set('idle');
  }
  private full(pose: string | Pose): Pose { const P = typeof pose === 'string' ? POSES[pose] : pose; return Object.fromEntries(Object.keys(this.p).map((b) => [b, P[b] ?? [0, 0, 0]])) as Pose; }
  set(pose: string | Pose) { for (const [b, r] of Object.entries(this.full(pose))) Object.assign(this.p[b], { x: r[0], y: r[1], z: r[2] }); }
  /** tween every joint to a pose; joints further from the hips lag slightly so motion overlaps */
  to(pose: string | Pose, d = 1, ease = 'sine.inOut') {
    const tl = gsap.timeline(); let i = 0;
    for (const [b, r] of Object.entries(this.full(pose))) { const lag = /hand|head/.test(b) ? 0.1 : /armL|neck/.test(b) ? 0.05 : 0; tl.to(this.p[b], { x: r[0], y: r[1], z: r[2], duration: d, ease }, lag * d); i++; }
    return tl;
  }
  add(pose: Pose, d = 1, ease = 'sine.inOut') { const tl = gsap.timeline(); for (const [b, r] of Object.entries(pose)) tl.to(this.p[b], { x: r[0], y: r[1], z: r[2], duration: d, ease }, 0); return tl; }
  world(bone: string, out = new THREE.Vector3()) { return this.bones[bone].getWorldPosition(out); }
  /** palm centre in world space */
  palm(s: Side, out = new THREE.Vector3()) { this.bones['hand' + s].updateWorldMatrix(true, false); return this.bones['hand' + s].localToWorld(out.copy(this.dir['armL' + s]).multiplyScalar(0.05)); }

  update(t: number, dt: number) {
    const B = this.bones, br = Math.sin(t * 1.7 + (this.face as any).look.female * 1.3) * this.body.breath, w = this.walk.on, ph = this.walk.phase, sn = Math.sin(ph), cs = Math.cos(ph);
    for (const b in this.p) { const r = this.p[b]; B[b].rotation.set(r.x, r.y, r.z); B[b].position.copy(this.rest[b]); }
    B.chest.rotation.x += br * 0.014; B.neck.rotation.x -= br * 0.009; B.hips.position.y += this.body.y + br * 0.0015;
    B.armUL.rotation.z += br * 0.012; B.armUR.rotation.z -= br * 0.012; B.spine.rotation.z += this.body.sway; B.hips.rotation.z -= this.body.sway * 0.6; B.head.rotation.z += this.body.sway * 0.5;
    if (w > 0) {
      const lift = 1 + this.walk.climb * 0.35, st = 0.42 * w;
      B.legUL.rotation.x += -sn * st * lift - this.walk.climb * 0.22 * w; B.legUR.rotation.x += sn * st * lift - this.walk.climb * 0.22 * w;
      B.legLL.rotation.x += Math.max(0, cs) * 0.7 * w * lift; B.legLR.rotation.x += Math.max(0, -cs) * 0.7 * w * lift;
      B.footL.rotation.x += sn * 0.2 * w; B.footR.rotation.x -= sn * 0.2 * w;
      B.armUL.rotation.x += sn * 0.34 * w; B.armUR.rotation.x -= sn * 0.34 * w;
      B.hips.position.y += (Math.abs(cs) * 0.022 - 0.012) * w; B.hips.rotation.y += sn * 0.07 * w; B.chest.rotation.y -= sn * 0.09 * w; B.spine.rotation.z += cs * 0.022 * w; B.spine.rotation.x += 0.03 * w;
    }
    this.root.updateWorldMatrix(true, true);
    if (this.look.on > 0) {
      const h = B.head, pq = h.parent!.getWorldQuaternion(q[0]); h.getWorldPosition(v[0]); v[0].y += 0.2;
      v[1].copy(this.look.target).sub(v[0]).normalize().applyQuaternion(pq.invert());
      const yaw = THREE.MathUtils.clamp(Math.atan2(v[1].x, v[1].z), -1.05, 1.05), pit = THREE.MathUtils.clamp(-Math.asin(THREE.MathUtils.clamp(v[1].y, -1, 1)), -0.75, 0.55), k = this.look.on;
      e.set(pit * 0.8, yaw * 0.8, 0, 'YXZ'); q[1].setFromEuler(e); h.quaternion.slerp(q[1], k);
      const f = this.face.s; f.gx = THREE.MathUtils.lerp(0, THREE.MathUtils.clamp(yaw * 0.7, -1, 1), k); f.gy = THREE.MathUtils.lerp(0, THREE.MathUtils.clamp(pit * 0.8, -1, 1), k);
    } else { this.face.s.gx *= 0.9; this.face.s.gy *= 0.9; }
    for (const s of ['L', 'R'] as Side[]) if (this.ik[s].on > 0.001) this.solve(s);
    this.face.update(t, dt);
  }
  private aim(bone: THREE.Bone, d: THREE.Vector3, to: THREE.Vector3, k: number) {
    bone.updateWorldMatrix(true, false); const cur = bone.getWorldQuaternion(q[2]), now = v[6].copy(d).applyQuaternion(cur), want = v[7].copy(to).normalize();
    q[3].setFromUnitVectors(now, want).multiply(cur); bone.parent!.getWorldQuaternion(q[4]).invert(); q[4].multiply(q[3]); bone.quaternion.slerp(q[4], k); bone.updateWorldMatrix(false, true);
  }
  private solve(s: Side) {
    const U = this.bones['armU' + s], L = this.bones['armL' + s], I = this.ik[s], S = U.getWorldPosition(v[0]), sc = this.root.getWorldScale(v[5]).x;
    const a = this.rest['armL' + s].length() * sc, b = (this.rest['hand' + s].length() + 0.05) * sc, T = v[1].copy(I.target).sub(S), D = Math.min(T.length(), (a + b) * 0.998); T.normalize();
    const pole = v[2].copy(I.pole).applyQuaternion(this.root.getWorldQuaternion(q[0])); pole.addScaledVector(T, -pole.dot(T)).normalize();
    const x = (a * a - b * b + D * D) / (2 * D), h = Math.sqrt(Math.max(0, a * a - x * x)), E = v[3].copy(T).multiplyScalar(x).addScaledVector(pole, h);
    this.aim(U, this.dir['armU' + s], E, I.on); const el = L.getWorldPosition(v[4]); this.aim(L, this.dir['armL' + s], v[1].copy(I.target).sub(el), I.on);
    if (I.hand) { q[1].setFromEuler(I.hand); this.bones['hand' + s].quaternion.slerp(q[1], I.on); }
  }
}

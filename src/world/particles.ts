import * as THREE from 'three';
import gsap from 'gsap';
import { tex, rand } from './tex';
/** drifting rose petals that wrap around the camera */
export class Petals {
  mesh: THREE.InstancedMesh; speed = { v: 1 }; amount = { v: 1 }; private d: number[][] = []; private o = new THREE.Object3D(); private T = 0; at = new THREE.Vector3(); eye = new THREE.Vector3(); box = [7, 5, 7];
  constructor(n: number) {
    const g = new THREE.PlaneGeometry(1, 1.25, 4, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), w = Math.sqrt(Math.max(0, 1 - Math.pow((y - 0.12) / 0.78, 2))); p.setXYZ(i, x * w, y, 0.34 * x * x * 4 * 0.5 + 0.22 * y * y); } g.computeVertexNormals();
    this.mesh = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.6, emissive: '#5a1730', emissiveIntensity: 0.55 }), n); this.mesh.frustumCulled = false; const R = rand(77), c = new THREE.Color();
    for (let i = 0; i < n; i++) { this.d.push([R(), R(), R(), R(0, 6.28), R(0.5, 1.4), R(0.022, 0.05), R()]); this.mesh.setColorAt(i, c.set(['#e8486a', '#f28ca8', '#d9475a', '#ffc3cf', '#c8325a'][i % 5])); }
  }
  update(_t: number, dt: number) {
    this.T += dt * this.speed.v; const t = this.T, [X, Y, Z] = this.box, o = this.o;
    this.d.forEach((q, i) => { const f = (v: number) => v - Math.floor(v); const y = f(q[1] - t * 0.045 * q[4]), x = f(q[0] + t * 0.012 + Math.sin(t * 0.5 + q[3]) * 0.02), z = f(q[2] + Math.cos(t * 0.4 + q[3]) * 0.02); o.position.set(this.at.x + (x - 0.5) * X, this.at.y + y * Y - 0.4, this.at.z + (z - 0.5) * Z); o.rotation.set(t * q[4] + q[3], t * 0.7 * q[4], q[3] + t * 0.4); const e = Math.min(1, Math.min(y, 1 - y) * 8) * Math.min(1, Math.max(0, o.position.distanceTo(this.eye) - 0.7) * 1.4); o.scale.setScalar(q[5] * e * (q[6] < this.amount.v ? 1 : 0)); o.updateMatrix(); this.mesh.setMatrixAt(i, o.matrix); }); this.mesh.instanceMatrix.needsUpdate = true;
  }
}
/** the little light that leads her through the story */
export class Firefly {
  group = new THREE.Group(); pos = new THREE.Vector3(0, 2, 0); level = { v: 0 }; size = { v: 1 }; light = new THREE.PointLight('#ffd27a', 0, 3.2, 1.8); private core: THREE.Sprite; private halo: THREE.Sprite; private trail: THREE.Points; private tp: Float32Array; private ta: Float32Array; private i = 0; private acc = 0; private cur = new THREE.Vector3(0, 2, 0); wander = 1; power = 1; private tw: gsap.core.Tween | null = null;
  constructor() {
    const s = (c: string, k: number) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.glow(), color: c, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); m.scale.setScalar(k); return m; }; this.halo = s('#ffb950', 0.62); this.core = s('#fff3cf', 0.13); this.group.add(this.halo, this.core, this.light);
    const n = 70; this.tp = new Float32Array(n * 3); this.ta = new Float32Array(n); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.tp, 3)); g.setAttribute('a', new THREE.BufferAttribute(this.ta, 1));
    this.trail = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { s: { value: 26 * Math.min(2, devicePixelRatio) } }, vertexShader: 'attribute float a; varying float v; uniform float s; void main(){ v=a; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=s*(.3+.7*a)/max(.5,-m.z); }', fragmentShader: 'varying float v; void main(){ float d=length(gl_PointCoord-.5); float c=smoothstep(.5,0.,d); gl_FragColor=vec4(vec3(1.,.78,.36)*c*v*1.4,c*v); }' })); this.trail.frustumCulled = false; this.group.add(this.trail);
  }
  to(x: number, y: number, z: number, d = 1.6, ease = 'sine.inOut') { this.tw?.kill(); return (this.tw = gsap.to(this.pos, { x, y, z, duration: d, ease })); }
  jump(x: number, y: number, z: number) { this.tw?.kill(); this.pos.set(x, y, z); this.cur.copy(this.pos); this.ta.fill(0); }
  glow(v: number, d = 0.8) { return gsap.to(this.level, { v, duration: d }); }
  update(t: number, dt: number) {
    const w = this.wander; this.cur.set(this.pos.x + Math.sin(t * 1.3) * 0.05 * w + Math.sin(t * 2.7) * 0.02 * w, this.pos.y + Math.cos(t * 1.7) * 0.05 * w, this.pos.z + Math.sin(t * 1.1 + 1) * 0.04 * w); const L = this.level.v * (0.82 + 0.18 * Math.sin(t * 6)), k = this.size.v;
    for (const o of [this.core, this.halo, this.light]) o.position.copy(this.cur); this.core.material.opacity = Math.min(1, L * 1.2); this.halo.material.opacity = L * 0.55; this.halo.scale.setScalar(0.62 * k * (0.85 + 0.15 * L)); this.core.scale.setScalar(0.13 * k); this.light.intensity = L * 1.5 * this.power;
    this.acc += dt; if (this.acc > 0.035) { this.acc = 0; this.i = (this.i + 1) % 70; this.tp.set([this.cur.x, this.cur.y, this.cur.z], this.i * 3); this.ta[this.i] = L * 0.7; } for (let i = 0; i < 70; i++) { this.ta[i] = Math.max(0, this.ta[i] - dt * 0.75); this.tp[i * 3 + 1] -= dt * 0.03; } this.trail.geometry.attributes.position.needsUpdate = this.trail.geometry.attributes.a.needsUpdate = true; this.group.visible = this.level.v > 0.005 || this.ta.some((v) => v > 0.01);
  }
}
/** short-lived sparkles, hearts, confetti, smoke */
export class Burst {
  points: THREE.Points; private P: Float32Array; private V: Float32Array; private C: Float32Array; private A: Float32Array; private L: Float32Array; private G: Float32Array; private i = 0; private c = new THREE.Color();
  constructor(private n: number) {
    this.P = new Float32Array(n * 3); this.V = new Float32Array(n * 3); this.C = new Float32Array(n * 3); this.A = new Float32Array(n * 3); this.L = new Float32Array(n * 2); this.G = new Float32Array(n * 2); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.P, 3)); g.setAttribute('c', new THREE.BufferAttribute(this.C, 3)); g.setAttribute('a', new THREE.BufferAttribute(this.A, 3));
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: tex.heart() }, s: { value: innerHeight * Math.min(2, devicePixelRatio) * 0.9 } }, vertexShader: 'attribute vec3 c,a; varying vec3 vC; varying vec3 vA; uniform float s; void main(){ vC=c; vA=a; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=min(180.,s*a.y/max(.3,-m.z)); }',
      fragmentShader: 'uniform sampler2D h; varying vec3 vC; varying vec3 vA; void main(){ float k; vec3 col=vC; vec2 q=gl_PointCoord; if(vA.z<.5){ float d=length(q-.5); k=smoothstep(.5,0.,d); k=k*k; col*=1.9; } else if(vA.z<1.5){ k=texture2D(h,q).a; col*=1.15-.35*q.y; } else { float d=length(q-.5); k=smoothstep(.5,.1,d)*.28; } if(k*vA.x<.01) discard; gl_FragColor=vec4(col,k*vA.x); #include <colorspace_fragment>\n}'.replace(' #include', '\n#include') })); this.points.frustumCulled = false; this.points.renderOrder = 6;
  }
  /** kind 0 sparkle, 1 heart, 2 smoke */
  emit(at: THREE.Vector3, o: { n?: number; speed?: number; up?: number; life?: number; size?: number; colors?: string[]; kind?: number; gravity?: number; spread?: number; drag?: number } = {}) {
    const { n = 40, speed = 1, up = 0.6, life = 1.4, size = 0.05, colors = ['#ffd98a', '#fff3d6', '#f28ca8'], kind = 0, gravity = 0.9, spread = 0.02, drag = 1.6 } = o, r = () => Math.random() * 2 - 1;
    for (let k = 0; k < n; k++) { const i = (this.i = (this.i + 1) % this.n), s = speed * (0.35 + Math.random() * 0.8); let x = r(), y = r(), z = r(); const l = Math.hypot(x, y, z) || 1; this.P.set([at.x + r() * spread, at.y + r() * spread, at.z + r() * spread], i * 3); this.V.set([(x / l) * s, (y / l) * s + up, (z / l) * s], i * 3); this.c.set(colors[k % colors.length]); this.C.set([this.c.r, this.c.g, this.c.b], i * 3); this.A.set([1, size * (0.6 + Math.random() * 0.8), kind], i * 3); const lf = life * (0.6 + Math.random() * 0.7); this.L.set([lf, lf], i * 2); this.G.set([gravity, drag], i * 2); }
  }
  size(px: number) { (this.points.material as THREE.ShaderMaterial).uniforms.s.value = px; }
  update(dt: number) { let any = false; for (let i = 0; i < this.n; i++) { const l = this.L[i * 2]; if (l <= 0) { this.A[i * 3] = 0; continue; } any = true; this.L[i * 2] = l - dt; const j = i * 3, f = Math.exp(-this.G[i * 2 + 1] * dt); this.V[j] *= f; this.V[j + 1] = this.V[j + 1] * f - this.G[i * 2] * dt; this.V[j + 2] *= f; this.P[j] += this.V[j] * dt; this.P[j + 1] += this.V[j + 1] * dt; this.P[j + 2] += this.V[j + 2] * dt; const k = l / this.L[i * 2 + 1]; this.A[j] = Math.min(1, k * 2.4) * Math.min(1, (1 - k) * 12); } this.points.visible = any; const g = this.points.geometry; if (any) for (const n of ['position', 'c', 'a']) g.attributes[n].needsUpdate = true; }
}

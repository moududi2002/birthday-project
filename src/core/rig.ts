import * as THREE from 'three';
import gsap from 'gsap';
export type View = { at: [number, number, number]; th?: number; ph?: number; d?: number; min?: number; max?: number; way?: number };
/** Orbit camera. The story sets where to look; the player always keeps the freedom to spin, tilt and zoom around it. */
export class Rig {
  at = new THREE.Vector3(0, 1, 0); th = 0; ph = 1.1; d = 20; min = 3; max = 26; vt = 0; vp = 0; idle = 0; auto = 0.05; locked = false; touched = false; ground: (x: number, z: number) => number = () => -9; private zoom = 1; private zt = 1; private tw: gsap.core.Timeline | null = null; shake = 0; private look = new THREE.Vector3(); intro = 0;
  constructor(public cam: THREE.PerspectiveCamera) {}
  /** portrait phones need to stand further back to see the same width */
  get fit() { const a = this.cam.aspect; return a < 1 ? 1 + (1 - a) * 0.92 : 1; }
  go(v: View, d = 2, ease = 'power2.inOut') {
    this.tw?.kill(); this.idle = 0; this.vt = this.vp = 0; if (v.min) this.min = v.min; if (v.max) this.max = v.max; let th = v.th ?? this.th; if (v.th !== undefined) { const two = Math.PI * 2; th = this.th + ((((v.th - this.th) % two) + two * 1.5) % two) - Math.PI; if (v.way && Math.sign(th - this.th) !== v.way) th += v.way * two; }
    const t = gsap.timeline(); this.tw = t; if (!d) { this.at.set(...v.at); this.th = th; this.ph = v.ph ?? this.ph; this.d = v.d ?? this.d; this.zoom = this.zt = 1; return t; }
    t.to(this.at, { x: v.at[0], y: v.at[1], z: v.at[2], duration: d, ease }, 0).to(this, { th, ph: v.ph ?? this.ph, d: v.d ?? this.d, zt: 1, duration: d, ease }, 0); return t;
  }
  spin(dx: number, dy: number) { if (this.locked) return; this.touched = true; this.idle = 0; if (this.tw?.isActive()) this.tw.getTweensOf(this).forEach((t) => t.kill()); const k = 5.2 / Math.min(innerWidth, 900); this.vt = -dx * k; this.vp = -dy * k * 0.75; this.th += this.vt; this.ph += this.vp; }
  pinch(k: number) { if (this.locked) return; this.touched = true; this.idle = 0; this.zt = THREE.MathUtils.clamp(this.zt * k, this.min / this.d, this.max / this.d); }
  update(t: number, dt: number, held: boolean) {
    this.idle += dt; if (!held) { this.th += this.vt * dt * 60; this.ph += this.vp * dt * 60; const f = Math.exp(-dt * 4.2); this.vt *= f; this.vp *= f; if (this.idle > 5) this.th += this.auto * dt * Math.min(1, (this.idle - 5) / 3); }
    this.ph = THREE.MathUtils.clamp(this.ph, 0.28, 1.62); this.zoom += (this.zt - this.zoom) * (1 - Math.exp(-dt * 9)); const R = this.d * this.zoom * this.fit, s = Math.sin(this.ph), c = this.cam.position; c.set(this.at.x + Math.sin(this.th) * s * R, this.at.y + Math.cos(this.ph) * R, this.at.z + Math.cos(this.th) * s * R);
    const g = this.ground(c.x, c.z) + 0.35; if (c.y < g) c.y = g; if (this.shake) { c.x += (Math.random() - 0.5) * this.shake; c.y += (Math.random() - 0.5) * this.shake; } this.look.copy(this.at); this.look.y += Math.sin(t * 0.6) * 0.012; this.cam.lookAt(this.look);
  }
  get dist() { return this.cam.position.distanceTo(this.at); }
}

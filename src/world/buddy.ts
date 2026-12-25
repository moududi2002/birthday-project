import * as THREE from 'three';
import gsap from 'gsap';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Character } from './character';
import type { Look } from './face';
import { height, SPOT } from './layout';
/** what the feet stand on: grass, the gazebo floor or the music-box stage */
export const stage = { v: 0 };
export const floor = (x: number, z: number) => { const h = height(x, z), r = Math.hypot(x, z), c = Math.hypot(x - SPOT.cake[0], z - SPOT.cake[1]); if (r < 2.1) return Math.max(h, height(0, 0) - 0.21 + 0.21 * stage.v + 0.206); if (c < 2.05) return height(...SPOT.cake) + 0.18 * Math.min(1, (2.05 - c) / 0.12); return h; };
export const LOOKS: Record<'tara' | 'megh', Look> = { tara: { female: true, iris: '#a8563f', line: '#3a1f2b', lip: '#b84f5c' }, megh: { female: false, iris: '#3f6ea5', line: '#1d2540', lip: '#2d3a5c' } };
/** a character that can stroll over the island and knows how to feel things */
export class Buddy extends Character {
  hop = { v: 0 }; yaw = 0;
  static async load(k: 'tara' | 'megh') { return new Buddy(await new GLTFLoader().loadAsync(`./models/${k}.glb`), LOOKS[k]); }
  put(x: number, z: number, yaw = 0) { this.root.position.set(x, floor(x, z), z); this.root.rotation.y = this.yaw = yaw; }
  /** walk through points; the body turns into each leg and the feet keep pace */
  stroll(pts: [number, number][], face?: number, speed = 1.5) {
    const c = new THREE.CatmullRomCurve3([new THREE.Vector3(this.root.position.x, 0, this.root.position.z), ...pts.map((p) => new THREE.Vector3(p[0], 0, p[1]))], false, 'centripetal'), L = c.getLength(), k = { v: 0 }, p = new THREE.Vector3(), q = new THREE.Vector3(), tl = gsap.timeline(); let y = this.root.rotation.y;
    tl.to(this.walk, { on: 1, duration: 0.3 }, 0).to(k, { v: 1, duration: Math.max(0.4, L / speed), ease: 'sine.inOut', onUpdate: () => { const o = this.root.position, ox = o.x, oz = o.z; c.getPointAt(k.v, p); c.getTangentAt(Math.min(0.999, k.v), q); o.set(p.x, floor(p.x, p.z), p.z); const step = Math.hypot(p.x - ox, p.z - oz); this.walk.phase += step * 8.5; const w = Math.atan2(q.x, q.z); y += Math.atan2(Math.sin(w - y), Math.cos(w - y)) * Math.min(1, step * 5); this.root.rotation.y = y; } }, 0).to(this.walk, { on: 0, duration: 0.3 }, '-=0.25');
    if (face !== undefined) tl.call(() => { this.turn(face, 0.6); }); return tl;
  }
  turn(to: number, d = 0.7) { const a = this.root.rotation.y, b = a + Math.atan2(Math.sin(to - a), Math.cos(to - a)); return gsap.to(this.root.rotation, { y: b, duration: d, ease: 'sine.inOut' }); }
  facing(x: number, z: number) { const p = this.root.position; return Math.atan2(x - p.x, z - p.z); }
  mood(m: Partial<Character['face']['s']>, d = 0.3) { return gsap.to(this.face.s, { ...m, duration: d }); }
  glad(sec = 1.6) { return gsap.timeline().set(this.face.s, { happy: 1 }).to(this.body, { y: 0.07, duration: 0.17, repeat: 5, yoyo: true, ease: 'sine.out' }, 0).set(this.face.s, { happy: 0 }, sec).set(this.body, { y: 0 }, sec); }
  headTop(o = new THREE.Vector3()) { this.bones.head.getWorldPosition(o); o.y += this.face.look.female ? 0.85 : 0.6; return o; }
  mouth(o = new THREE.Vector3()) { this.bones.head.updateWorldMatrix(true, false); return this.bones.head.localToWorld(o.set(0, 0.1, 0.26)); }
}

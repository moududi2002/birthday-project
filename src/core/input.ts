import * as THREE from 'three';
import type { Stage } from '../world/stage';
type P = { x: number; y: number };
/** One finger spins, two fingers zoom, a quick tap touches things. A chapter may claim a drag (clock hand, knife). */
export class Input {
  ray = new THREE.Raycaster(); down = new Map<number, P & { sx: number; sy: number; t: number; moved: boolean }>(); taps = new Set<{ objs: () => THREE.Object3D[]; cb: (o: THREE.Object3D, hit: THREE.Vector3) => void; pad: number }>(); air: ((e: P) => void) | null = null; grab: { hit: (e: P) => boolean; move: (e: P) => void; end?: () => void } | null = null; hold: ((on: boolean) => void) | null = null; private owned = false; private gap = 0;
  constructor(private s: Stage) {
    const c = s.canvas; c.style.touchAction = 'none'; c.addEventListener('contextmenu', (e) => e.preventDefault());
    c.addEventListener('pointerdown', (e) => { c.setPointerCapture?.(e.pointerId); this.down.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: false }); if (this.down.size === 1) { s.held = true; const q = this.at(e); this.owned = !!this.grab?.hit(q); if (this.owned) this.grab!.move(q); this.hold?.(true); } else { this.owned = false; this.hold?.(false); this.gap = this.span(); } });
    c.addEventListener('pointermove', (e) => { const p = this.down.get(e.pointerId); if (!p) { if (e.pointerType === 'mouse') c.style.cursor = this.grab?.hit(this.at(e)) ? 'grab' : this.find(e) ? 'pointer' : ''; return; } const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; if (Math.hypot(p.x - p.sx, p.y - p.sy) > 9) p.moved = true; if (this.down.size === 2) { const g = this.span(); if (this.gap > 0) s.rig.pinch(this.gap / g); this.gap = g; } else if (this.owned) this.grab?.move(this.at(e)); else if (p.moved) s.rig.spin(dx, dy); });
    const up = (e: PointerEvent) => { const p = this.down.get(e.pointerId); if (!p) return; this.down.delete(e.pointerId); if (!this.down.size) { s.held = false; this.hold?.(false); if (this.owned) { this.grab?.end?.(); this.owned = false; } else if (!p.moved && performance.now() - p.t < 450 && e.type === 'pointerup') this.tap(e); } }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', (e) => { e.preventDefault(); s.rig.pinch(Math.exp(Math.sign(e.deltaY) * Math.min(80, Math.abs(e.deltaY)) * 0.0016)); }, { passive: false });
    addEventListener('keydown', (e) => { const k = { ArrowLeft: [40, 0], ArrowRight: [-40, 0], ArrowUp: [0, 30], ArrowDown: [0, -30] }[e.key]; if (k) s.rig.spin(k[0], k[1]); if (e.key === '+' || e.key === '=') s.rig.pinch(0.9); if (e.key === '-') s.rig.pinch(1.1); });
  }
  private span() { const [a, b] = [...this.down.values()]; return Math.hypot(a.x - b.x, a.y - b.y); }
  private at(e: P & { clientX?: number }): P { return { x: (e as any).clientX ?? e.x, y: (e as any).clientY ?? e.y }; }
  cast(e: P) { this.ray.setFromCamera(new THREE.Vector2((e.x / innerWidth) * 2 - 1, 1 - (e.y / innerHeight) * 2), this.s.cam); return this.ray; }
  screen(p: THREE.Vector3) { const q = p.clone().project(this.s.cam); return { x: ((q.x + 1) * innerWidth) / 2, y: ((1 - q.y) * innerHeight) / 2, on: q.z < 1 }; }
  /** exact hit first, then the nearest target within a thumb's width */
  private find(e: any) { const q = this.at(e); for (const t of this.taps) { const L = t.objs(), h = this.cast(q).intersectObjects(L, true).find((x) => (x.object as any).isMesh || (x.object as any).isInstancedMesh); if (h) { let o: THREE.Object3D | null = h.object; while (o && !L.includes(o)) o = o.parent; if (o) return { t, o, p: h.point }; } let best: any = null, bd = t.pad; for (const o of L) { const w = o.getWorldPosition(new THREE.Vector3()), sc = this.screen(w), d = sc.on ? Math.hypot(sc.x - q.x, sc.y - q.y) : 1e9; if (d < bd) { bd = d; best = { t, o, p: w }; } } if (best) return best; } return null; }
  private tap(e: PointerEvent) { const f = this.find(e); if (f) f.t.cb(f.o, f.p); else this.air?.(this.at(e as any)); }
  on(objs: () => THREE.Object3D[], cb: (o: THREE.Object3D, hit: THREE.Vector3) => void, pad = 34) { const t = { objs, cb, pad }; this.taps.add(t); return () => this.taps.delete(t); }
  clear() { this.taps.clear(); this.air = this.grab = this.hold = null; }
}

import * as THREE from 'three';
import { canvas, heartPath } from './tex';
import { U } from './look';
/** little gold hearts that bob over whatever can be touched right now */
export class Pings {
  group = new THREE.Group(); private pool: THREE.Sprite[] = []; private src: (() => THREE.Vector3 | null)[] = [];
  constructor() { const t = canvas(128, 160, (g) => { g.save(); g.shadowColor = 'rgba(60,10,30,.55)'; g.shadowBlur = 12; g.shadowOffsetY = 4; heartPath(g, 64, 62, 40); g.fillStyle = '#fff3d6'; g.fill(); g.restore(); heartPath(g, 64, 61, 32); const r = g.createLinearGradient(0, 24, 0, 100); r.addColorStop(0, '#ff9aa5'); r.addColorStop(1, '#f04a64'); g.fillStyle = r; g.fill(); g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.ellipse(48, 48, 9, 6, -0.6, 0, 7); g.fill(); g.beginPath(); g.moveTo(50, 116); g.lineTo(78, 116); g.lineTo(64, 136); g.closePath(); g.fillStyle = '#fff3d6'; g.fill(); }); for (let i = 0; i < 6; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, fog: false })); s.renderOrder = 50; s.visible = false; this.pool.push(s); this.group.add(s); } }
  show(src: (() => THREE.Vector3 | null)[]) { this.src = src; }
  hide() { this.src = []; }
  update(cam: THREE.Camera) { const t = U.uT.value; this.pool.forEach((s, i) => { const p = this.src[i]?.(); s.visible = !!p; if (p) { const d = cam.position.distanceTo(p), k = 0.055 * Math.min(9, d); s.position.copy(p); s.position.y += k * 0.6 + Math.sin(t * 3.4 + i) * k * 0.14; s.scale.set(k, k * 1.25, 1); } }); }
}

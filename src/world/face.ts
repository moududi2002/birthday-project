import * as THREE from 'three';
export type Look = { female: boolean; iris: string; line: string; lip: string };
/** Expression state, every value 0..1. Tween these. */
export class Face {
  s = { blink: 0, happy: 0, smile: 0.6, open: 0, brow: 0, gx: 0, gy: 0, cream: 0, blush: 0, wow: 0 };
  canvas = document.createElement('canvas'); tex: THREE.CanvasTexture; private last = ''; private next = 1.5; private auto = 0;
  constructor(public look: Look) { this.canvas.width = this.canvas.height = 512; this.tex = new THREE.CanvasTexture(this.canvas); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.flipY = false; this.tex.anisotropy = 4; this.draw(); }
  update(t: number, dt: number) { if (t > this.next) { this.auto = 1; this.next = t + 2 + Math.random() * 3.4; } this.auto = Math.max(0, this.auto - dt * 6.5); const key = Object.values(this.s).map((v) => Math.round(v * 40)).join() + Math.round(this.lid * 12); if (key !== this.last) { this.last = key; this.draw(); this.tex.needsUpdate = true; } }
  private get lid() { return Math.max(this.s.blink, Math.sin(Math.min(1, this.auto) * Math.PI)); }
  private draw() {
    const g = this.canvas.getContext('2d')!, { female: f, iris, line, lip } = this.look, s = this.s, X = 122, Y = 246; g.clearRect(0, 0, 512, 512); g.lineCap = g.lineJoin = 'round';
    if (s.blush > 0.01) for (const k of [-1, 1]) { const x = 256 + k * 186, r = g.createRadialGradient(x, 326, 0, x, 326, 52); r.addColorStop(0, `rgba(255,96,120,${0.6 * s.blush})`); r.addColorStop(1, 'rgba(255,96,120,0)'); g.fillStyle = r; g.fillRect(x - 54, 270, 108, 112); }
    for (const k of [-1, 1]) {
      g.save(); g.translate(256 + k * X, Y);
      if (s.happy > 0.5) { g.strokeStyle = line; g.lineWidth = 13; g.beginPath(); g.moveTo(-34, 12); g.quadraticCurveTo(0, -36, 34, 12); g.stroke(); }
      else {
        const W = 35 * (1 + s.wow * 0.12), h = 47 * (1 - this.lid) * (1 + s.wow * 0.12), ox = s.gx * 9, oy = s.gy * 8;
        if (h > 6) { g.save(); g.beginPath(); g.ellipse(ox * 0.5, oy * 0.5, W, h, 0, 0, 7); const r = g.createLinearGradient(0, -h, 0, h); r.addColorStop(0, line); r.addColorStop(0.45, line); r.addColorStop(1, iris); g.fillStyle = r; g.fill(); g.clip(); g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.ellipse(ox, oy + 30, 25, 15, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(-10 + ox, -19 + oy, 12.5, 15, 0.25, 0, 7); g.fill(); g.beginPath(); g.arc(13 + ox, 8 + oy, 6, 0, 7); g.fill(); g.restore(); }
        else { g.strokeStyle = line; g.lineWidth = 11; g.beginPath(); g.moveTo(-34, 2); g.quadraticCurveTo(0, 14, 34, 2); g.stroke(); }
        if (f) { g.strokeStyle = line; g.lineWidth = 7; const o = -h * 0.55; for (const [a, b, c, d] of [[29, o, 15, -11], [34, o + 15, 16, -4]]) { g.beginPath(); g.moveTo(k * a, b); g.lineTo(k * (a + c), b + d); g.stroke(); } }
      }
      g.restore(); const by = 172 - s.brow * 20 - s.wow * 10; g.strokeStyle = line; g.globalAlpha = 0.55; g.lineWidth = f ? 7 : 10; g.beginPath(); g.moveTo(256 + k * (X - 24), by + 5 - s.brow * 6); g.quadraticCurveTo(256 + k * X, by - 8, 256 + k * (X + 26), by + 7); g.stroke(); g.globalAlpha = 1;
    }
    const my = f ? 356 : 362, w = 24 + s.smile * 12;
    if (s.open > 0.06) { const o = 8 + s.open * 40; g.beginPath(); g.moveTo(256 - w, my); g.quadraticCurveTo(256, my + 5, 256 + w, my); g.bezierCurveTo(256 + w, my + o * 1.25, 256 - w, my + o * 1.25, 256 - w, my); g.closePath(); g.save(); g.fillStyle = '#7a1f33'; g.fill(); g.clip(); g.fillStyle = '#ff8d93'; g.beginPath(); g.ellipse(256, my + o * 1.02, w * 0.72, o * 0.5, 0, 0, 7); g.fill(); g.restore(); g.strokeStyle = lip; g.lineWidth = 6; g.stroke(); }
    else { g.strokeStyle = lip; g.lineWidth = 7; const d = 4 + s.smile * 16; g.beginPath(); g.moveTo(256 - w, my - 2); g.quadraticCurveTo(256 - w * 0.55, my + d, 256, my); g.quadraticCurveTo(256 + w * 0.55, my + d, 256 + w, my - 2); g.stroke(); }
    if (s.cream > 0.01) { g.globalAlpha = s.cream; g.fillStyle = '#fffaf0'; for (const [x, y, r] of [[300, 350, 15], [314, 340, 10], [214, 366, 9]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } g.globalAlpha = 1; }
  }
}

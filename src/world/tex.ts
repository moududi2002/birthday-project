import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
export function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!, w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const memo: Record<string, THREE.Texture> = {};
export const tex = {
  glow: () => (memo.glow ??= canvas(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.12, 'rgba(255,255,255,.75)'); r.addColorStop(0.35, 'rgba(255,255,255,.2)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); })),
  shadow: () => (memo.shadow ??= canvas(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(4,2,14,.72)'); r.addColorStop(0.55, 'rgba(4,2,14,.32)'); r.addColorStop(1, 'rgba(4,2,14,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); })),
  flame: () => (memo.flame ??= canvas(64, 128, (g) => { const r = g.createRadialGradient(32, 86, 2, 32, 74, 44); r.addColorStop(0, '#fffbe6'); r.addColorStop(0.3, '#ffd36b'); r.addColorStop(0.65, 'rgba(255,130,40,.75)'); r.addColorStop(1, 'rgba(255,90,20,0)'); g.fillStyle = r; g.beginPath(); g.moveTo(32, 6); g.bezierCurveTo(58, 62, 58, 118, 32, 120); g.bezierCurveTo(6, 118, 6, 62, 32, 6); g.fill(); })),
  heart: () => (memo.heart ??= canvas(64, 64, (g) => { g.fillStyle = '#fff'; heartPath(g, 32, 34, 27); g.fill(); })),
};
export function heartPath(g: CanvasRenderingContext2D, x: number, y: number, r: number) { g.beginPath(); g.moveTo(x, y + r * 0.92); g.bezierCurveTo(x - r * 1.7, y - r * 0.25, x - r * 0.75, y - r * 1.35, x, y - r * 0.42); g.bezierCurveTo(x + r * 0.75, y - r * 1.35, x + r * 1.7, y - r * 0.25, x, y + r * 0.92); g.closePath(); }
export const std = (color: string, rough = 0.7, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra });
/** paint a geometry one flat vertex colour so many pieces can merge into one draw call */
export function tint(geo: THREE.BufferGeometry, color: string, at?: [number, number, number], rot?: [number, number, number], scale?: [number, number, number] | number) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone(); for (const n of Object.keys(g.attributes)) if (!['position', 'normal'].includes(n)) g.deleteAttribute(n);
  const m = new THREE.Matrix4().compose(new THREE.Vector3(...(at ?? [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rot ?? [0, 0, 0]))), typeof scale === 'number' ? new THREE.Vector3(scale, scale, scale) : new THREE.Vector3(...(scale ?? [1, 1, 1]))); g.applyMatrix4(m);
  const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
export const merged = (parts: THREE.BufferGeometry[], rough = 0.7, extra: THREE.MeshStandardMaterialParameters = {}) => { const m = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, ...extra })); m.castShadow = true; return m; };
export const ball = (r = 1, w = 16, h = 12) => new THREE.SphereGeometry(r, w, h);
let roseG: THREE.BufferGeometry;
/** a real layered rose: curled petals on a golden-angle spiral, radius about 1 */
export function roseGeo() {
  if (roseG) return roseG; const pos: number[] = [], idx: number[] = []; const N = 13, U = 5, V = 4;
  for (let i = 0; i < N; i++) {
    const f = i / (N - 1), ang = i * 2.4, R = 0.16 + 0.62 * f, width = 1.25 - 0.45 * f, tilt = 0.15 + 0.95 * f * f, H = 0.95 - 0.35 * f, base = pos.length / 3;
    for (let v = 0; v <= V; v++) for (let u = 0; u <= U; u++) {
      const a = ang + (u / U - 0.5) * 2 * width * (0.55 + 0.45 * Math.sin((v / V) * 2.2)), t = v / V, rr = R * (0.45 + 0.55 * t) + tilt * 0.34 * t * t, edge = Math.pow(Math.abs(u / U - 0.5) * 2, 2) * 0.16 * t;
      pos.push(Math.cos(a) * rr, H * t * (1 - 0.32 * tilt * t) - edge - 0.25, Math.sin(a) * rr);
    }
    for (let v = 0; v < V; v++) for (let u = 0; u < U; u++) { const p = base + v * (U + 1) + u; idx.push(p, p + U + 1, p + 1, p + 1, p + U + 1, p + U + 2); }
  }
  roseG = new THREE.BufferGeometry(); roseG.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); roseG.setIndex(idx); roseG.computeVertexNormals(); return roseG;
}
export function instanced(geo: THREE.BufferGeometry, mat: THREE.Material, items: { p: number[]; r?: number[]; s?: number | number[]; c?: string }[]) {
  const m = new THREE.InstancedMesh(geo, mat, items.length), o = new THREE.Object3D(), c = new THREE.Color();
  items.forEach((it, i) => { o.position.set(it.p[0], it.p[1], it.p[2]); o.rotation.set(...((it.r ?? [0, 0, 0]) as [number, number, number])); const s = it.s ?? 1; typeof s === 'number' ? o.scale.setScalar(s) : o.scale.set(s[0], s[1], s[2]); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (it.c) m.setColorAt(i, c.set(it.c)); });
  m.frustumCulled = false; return m;
}
export const rand = (seed: number) => { let s = seed; return (a = 0, b = 1) => { s = (s * 16807) % 2147483647; return a + ((s - 1) / 2147483646) * (b - a); }; };

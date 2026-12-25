/** where everything stands. Angles run from the front of the island (+z) toward +x. */
export const polar = (deg: number, r: number): [number, number] => [Math.sin((deg * Math.PI) / 180) * r, Math.cos((deg * Math.PI) / 180) * r];
export const RING = 5.3;
export const SPOT = { start: polar(8, 9.2), clock: polar(52, 8.6), tree: polar(108, 8.7), post: polar(158, 8.4), gifts: polar(206, 8.8), cake: polar(258, 8.8), pond: polar(312, 9.3), dance: [0, 0] as [number, number], house: polar(20, 0) as [number, number] };
export const HOUSE = polar(28, 9.9), ANG = { start: 8, clock: 52, tree: 108, post: 158, gifts: 206, cake: 258, pond: 312 };
const n2 = (x: number, z: number) => Math.sin(x * 0.53 + 1.3) * Math.cos(z * 0.47 + 0.4) * 0.5 + Math.sin(x * 1.1 + z * 0.8) * 0.22 + Math.cos(z * 1.7 - x * 0.6) * 0.12;
export const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const edge = (th: number) => 12.6 + Math.sin(th * 3 + 0.6) * 0.5 + Math.sin(th * 5 + 2) * 0.34 + Math.sin(th * 9 + 1) * 0.16;
const d2 = (x: number, z: number, p: [number, number]) => Math.hypot(x - p[0], z - p[1]);
export const WATER = -0.16, POND_R = 2.35, OUT = polar(312, 12.4);
/** distance to the waterfall channel that drains the pond over the edge */
const channel = (x: number, z: number) => { const [ax, az] = SPOT.pond, [bx, bz] = polar(312, 13.6), dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - ax - dx * t, z - az - dz * t); };
export const pondDepth = (x: number, z: number) => Math.max(1 - smooth(POND_R - 0.75, POND_R + 0.12, d2(x, z, SPOT.pond)), 1 - smooth(0.32, 0.8, channel(x, z)));
export function path(x: number, z: number) {
  const r = Math.hypot(x, z), w = Math.sin(Math.atan2(x, z) * 7) * 0.07; let d = Math.abs(r - RING + w) - 0.5; for (const k of ['clock', 'tree', 'post', 'gifts', 'cake', 'pond', 'start'] as const) { const p = SPOT[k], L = Math.hypot(...p), t = Math.max(RING, Math.min(L - 1.7, (x * p[0] + z * p[1]) / L)); d = Math.min(d, Math.hypot(x - (p[0] / L) * t, z - (p[1] / L) * t) - 0.42); }
  for (const a of [52, 172, 292]) { const p = polar(a, 1), t = Math.max(2.4, Math.min(RING, x * p[0] + z * p[1])); d = Math.min(d, Math.hypot(x - p[0] * t, z - p[1] * t) - 0.4); } return Math.min(d, Math.hypot(x - SPOT.start[0], z - SPOT.start[1]) - 0.95);
}
export function height(x: number, z: number) {
  const r = Math.hypot(x, z), th = Math.atan2(x, z); let h = n2(x, z) * 0.55 * smooth(1.8, 4, r) + 0.1; const calm = 1 - smooth(0.2, 1.3, path(x, z)); h = h * (1 - calm * 0.72) + 0.05 * calm;
  const pads: [[number, number], number, number][] = [[SPOT.clock, 1.9, 0.18], [SPOT.post, 1.7, 0.12], [SPOT.gifts, 2.0, 0.08], [SPOT.cake, 2.2, 0.2], [HOUSE, 1.7, 0.25], [[0, 0], 2.6, 0.02]]; for (const [p, R, y] of pads) { const k = 1 - smooth(R * 0.75, R * 1.5, d2(x, z, p)); h = h * (1 - k) + y * k; }
  h += 0.85 * (1 - smooth(0.5, 3.1, d2(x, z, SPOT.tree))); const pd = pondDepth(x, z); h = h * (1 - pd) - 0.78 * pd; const e = edge(th); h -= Math.pow(Math.max(0, (r - e + 1.5) / 1.5), 2.4) * 0.75; return h;
}

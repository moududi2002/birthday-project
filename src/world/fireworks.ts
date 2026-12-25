import * as THREE from 'three';
/** GPU fireworks: each particle flies start -> target as a pure function of time, so skipping never breaks the picture. */
export class Fireworks {
  points: THREE.Points; time = 0; private n: number; private i = 0; private buf: Record<string, Float32Array> = {}; private c = new THREE.Color(); u = { uT: { value: 0 }, uS: { value: 1 }, uRel: { value: 1e9 } }; density: number; flash: (color: string, power: number) => void = () => {};
  constructor(n: number) {
    this.n = n; this.density = n / 16000; const g = new THREE.BufferGeometry(); for (const [k, s] of [['position', 3], ['tgt', 3], ['col', 3], ['m', 4]] as const) { this.buf[k] = new Float32Array(n * s); g.setAttribute(k, new THREE.BufferAttribute(this.buf[k], s)); } for (let i = 0; i < n; i++) this.buf.m[i * 4] = -1e3;
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.u, vertexShader: `attribute vec3 tgt,col; attribute vec4 m; varying vec3 vC; varying float vA; uniform float uT,uS,uRel;
      float hash(float n){ return fract(sin(n)*43758.5453); }
      void main(){ float age=uT-m.x, life=m.y, kind=m.w; float seed=hash(tgt.x*3.1+tgt.y*7.7+tgt.z); vec3 p; float a=0., s=m.z;
        if(age<0.||age>life&&kind<2.5){ gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=0.; vA=0.; vC=vec3(0.); return; }
        float k=age/life;
        if(kind<.5){ float e=1.-exp(-age*3.1); p=mix(position,tgt,e); p.y-=.55*age*age; a=smoothstep(1.,.35,k); a*=.75+.25*sin(uT*34.+seed*60.); s*=mix(1.25,.55,k); }
        else if(kind<1.5){ float e=1.-exp(-age*1.7); p=mix(position,tgt,e); p.y-=1.05*age*age; a=smoothstep(1.,.2,k)*(.55+.45*sin(uT*46.+seed*90.)); s*=mix(1.1,.7,k); }
        else if(kind<2.5){ p=mix(position,tgt,k); a=smoothstep(1.,.7,k)*(.6+.4*seed); }
        else { float d=.0+seed*.9; float e=clamp((age-d)/1.7,0.,1.); e=1.-pow(1.-e,3.); vec3 mid=position+(tgt-position)*.5+vec3(sin(seed*40.)*2.6,cos(seed*70.)*2.2,sin(seed*90.)*2.); p=mix(mix(position,mid,e),mix(mid,tgt,e),e); a=smoothstep(0.,.25,age); a*=.80+.20*sin(uT*7.+seed*50.); s*=mix(1.5,1.,e);
          float r=uT-uRel-seed*1.6-(tgt.x+9.)*.05; if(r>0.){ p+=vec3(sin(seed*30.)*.5*r,-.9*r*r-.2*r,cos(seed*20.)*.4*r); a*=smoothstep(3.6,.8,r); s*=.8; if(r>3.6){ a=0.; } } }
        vC=col; vA=a; vec4 v=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; gl_PointSize=clamp(s*uS/-v.z,0.,64.); }`,
      fragmentShader: 'varying vec3 vC; varying float vA; void main(){ if(vA<.01) discard; float d=length(gl_PointCoord-.5); float c=smoothstep(.5,.0,d); float h=smoothstep(.2,.0,d); gl_FragColor=vec4((vC*c*2.3+(vC*.5+vec3(.5,.47,.42))*h*.9)*vA,c*vA); }' })); this.points.frustumCulled = false; this.points.renderOrder = -3;
  }
  private put(s: THREE.Vector3, t: THREE.Vector3, col: THREE.Color, birth: number, life: number, size: number, kind: number) { let i = (this.i = (this.i + 1) % this.n); if (this.u.uRel.value > 1e8) for (let g = 0; g < this.n && this.buf.m[i * 4 + 3] === 3; g++) i = this.i = (this.i + 1) % this.n; /* hearts and words that are still up are never overwritten */ this.buf.position.set([s.x, s.y, s.z], i * 3); this.buf.tgt.set([t.x, t.y, t.z], i * 3); this.buf.col.set([col.r, col.g, col.b], i * 3); this.buf.m.set([birth, life, size, kind], i * 4); }
  private dirty() { for (const k in this.buf) this.points.geometry.attributes[k].needsUpdate = true; }
  clear() { for (let i = 0; i < this.n; i++) this.buf.m[i * 4] = -1e3, (this.buf.m[i * 4 + 3] = 0); this.u.uRel.value = 1e9; this.dirty(); }
  update(t: number, zoom = 2.14) { this.time = t; this.u.uT.value = t; this.u.uS.value = innerHeight * this.dpr * 0.5 * (zoom / 2.14); }
  dpr = 1;
  trail(from: THREE.Vector3, to: THREE.Vector3, d: number, color = '#ffd48a') { const c = this.c.set(color).clone(), a = new THREE.Vector3(), b = new THREE.Vector3(), n = 60; for (let i = 0; i < n; i++) { const k = i / n, e = 1 - Math.pow(1 - k, 1.7); a.lerpVectors(from, to, e); b.copy(a).add(new THREE.Vector3((Math.random() - 0.5) * 0.35, -0.9 * Math.random(), (Math.random() - 0.5) * 0.3)); this.put(a, b, c, this.time + k * d, 0.75, 0.42, 2); } this.dirty(); }
  /** heart curve point, about 1 unit tall */
  static heart(a: number, out = new THREE.Vector2()) { const s = Math.sin(a); return out.set((16 * s * s * s) / 17, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 17 + 0.12); }
  shell(at: THREE.Vector3, type: 'willow' | 'heart' | 'peony' | 'sparkle' | 'double' | 'grand', colors: string[], R = 4) {
    const n = Math.floor({ willow: 520, heart: 420, peony: 480, sparkle: 480, double: 620, grand: 1300 }[type] * Math.max(0.42, this.density)), t = new THREE.Vector3(), h = new THREE.Vector2(), C = colors.map((c) => new THREE.Color(c));
    for (let i = 0; i < n; i++) {
      const col = C[i % C.length]; let life = 2.2, kind = 0, size = 0.42;
      if (type === 'heart' || type === 'double') { const inner = type === 'double' && i % 3 === 0; Fireworks.heart((i / n) * Math.PI * 2, h); const k = R * (inner ? 0.55 : 1) * (0.96 + Math.random() * 0.08); t.set(at.x + h.x * k, at.y + h.y * k, at.z + (Math.random() - 0.5) * 0.6); life = 2.7; size = 0.62; }
      else { const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996, k = R * (type === 'peony' ? (i % 4 === 0 ? 0.55 : 0.95 + Math.random() * 0.1) : type === 'grand' ? 0.45 + Math.random() * 0.75 : 0.8 + Math.random() * 0.35); t.set(at.x + Math.cos(a) * r * k, at.y + y * k, at.z + Math.sin(a) * r * k); if (type === 'willow') { life = 3.5; kind = 1; size = 0.4; } if (type === 'sparkle') { life = 1.9; size = 0.36; } if (type === 'grand') { life = 3.4 + Math.random(); kind = i % 2; size = 0.5; } }
      const b = this.time + Math.random() * 0.05, lf = life * (0.8 + Math.random() * 0.35), echo = type === 'heart' || type === 'double' ? 1 : this.density > 0.9 ? 4 : this.density > 0.5 ? 2 : 1; // lagging, dimmer copies read as light trails
      for (let e = 0; e < echo; e++) { const q = this.c.copy(col).multiplyScalar(1 - e * 0.23); this.put(at, t, q, b + e * 0.055, lf, size * (1.5 - e * 0.22), kind); }
    } this.dirty(); this.flash(colors[0], type === 'grand' ? 1 : 0.5);
  }
  /** particles gather into a big heart outline */
  bigHeart(center: THREE.Vector3, R: number) { const n = Math.floor(1150 * Math.max(0.5, this.density)), t = new THREE.Vector3(), h = new THREE.Vector2(), s = new THREE.Vector3(), C = ['#ff6f91', '#ffd08a', '#ff4d74', '#fff0d8'].map((c) => new THREE.Color(c)); for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; Fireworks.heart(a, h); const k = R * (1 + (i % 3 - 1) * 0.02); t.set(center.x + h.x * k, center.y + h.y * k, center.z + (Math.random() - 0.5) * 0.25); s.set(center.x + (Math.random() - 0.5) * 3, center.y + (Math.random() - 0.5) * 3, center.z); this.put(s, t, C[i % 4], this.time + 0.05 + (Math.abs(a - Math.PI) / Math.PI) * -1.1 + 1.1 + Math.random() * 0.2, 1e6, 0.5, 3); } this.dirty(); }
  /** the browser shapes the Bengali text; we only read its pixels, so conjuncts stay correct */
  text(lines: string[], font: string, center: THREE.Vector3, width: number, max: number, colors: string[], size = 0.26, delay = 0) {
    const c = document.createElement('canvas'), W = (c.width = 1800), LH = 380, H = (c.height = LH * lines.length + 80), g = c.getContext('2d', { willReadFrequently: true })!; g.textAlign = 'center'; g.fillStyle = '#fff'; let px = 300; g.font = font.replace('PX', px + 'px'); const w = Math.max(...lines.map((l) => g.measureText(l).width)); px = Math.min(300, (px * 1720) / w); g.font = font.replace('PX', px + 'px'); lines.forEach((l, i) => g.fillText(l, W / 2, 40 + LH * (i + 0.72)));
    const d = g.getImageData(0, 0, W, H).data, pts: number[][] = []; let step = 6; const scan = (st: number) => { pts.length = 0; for (let j = 0; j * st < H; j++) for (let x = (j % 2) * (st / 2); x < W; x += st) if (d[(Math.floor(j * st) * W + Math.floor(x)) * 4 + 3] > 130) pts.push([x, j * st]); }; scan(step); while (pts.length > max && step < 20) scan((step += 0.5));
    const C = colors.map((x) => new THREE.Color(x)), k = width / W, t = new THREE.Vector3(), s = new THREE.Vector3(); for (const [i, p] of pts.entries()) { t.set(center.x + (p[0] - W / 2) * k, center.y - (p[1] - H / 2) * k, center.z + 0.2); s.set(center.x + (Math.random() - 0.5) * width * 0.9, center.y - 5 + (Math.random() - 0.5) * 3, center.z + (Math.random() - 0.5) * 4); this.put(s, t, C[i % C.length], this.time + delay + (p[0] / W) * 1.3, 1e6, size, 3); } this.dirty(); return pts.length;
  }
  release() { this.u.uRel.value = this.time; }
}

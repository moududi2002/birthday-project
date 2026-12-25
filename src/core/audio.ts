import { Howl, Howler } from 'howler';
const FX = ['bite', 'boom1', 'boom2', 'boom3', 'candle', 'chime', 'clunk', 'cut', 'gift', 'grand', 'midnight', 'paper', 'pop', 'rocket', 'seal', 'sparkle', 'tock', 'tock2', 'whoosh', 'wind', 'crackle'] as const;
export type Fx = (typeof FX)[number]; type Track = 'dusk' | 'night' | 'wish' | 'birthday';
const fx: Partial<Record<Fx, Howl>> = {}, tr: Partial<Record<Track, Howl>> = {}; let now: Track | null = null, on = false;
let quiet = false;
export const audio = {
  get muted() { return quiet; },
  /** first tap: browsers allow sound only from here */
  unlock() { if (on) return; on = true; for (const f of FX) fx[f] = new Howl({ src: [`./audio/fx/${f}.mp3`], volume: 0.7 }); if (now) { const n = now; now = null; this.music(n); } },
  fx(n: Fx, v = 0.7, rate = 1) { const h = fx[n]; if (!h) return; const id = h.play(); h.volume(v, id); h.rate(rate, id); },
  music(n: Track | null, d = 2) { if (n === now) return; const old = now && tr[now]; now = n; if (!on) return; if (old) { old.fade(old.volume(), 0, d * 1000); setTimeout(() => { if (!now || tr[now] !== old) old.stop(); }, d * 1000 + 60); } if (n) { const h = (tr[n] ??= new Howl({ src: [`./audio/music/${n}.mp3`], loop: true, html5: false, volume: 0 })); if (!h.playing()) h.play(); h.fade(h.volume(), 0.5, d * 1000); } },
  mute(m: boolean = !quiet): boolean { quiet = m; Howler.mute(m); return m; },
  sleep(v: boolean) { const c = Howler.ctx as AudioContext | undefined; if (c) v ? c.suspend() : c.resume(); },
};

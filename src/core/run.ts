import gsap from 'gsap';
import { ui } from './ui';
export const CANCEL = Symbol('cancel');
/** One playthrough of one scene. Every await goes through here so Skip and scene jumps are always safe. */
export class Run {
  dead = false;
  private live = new Set<{ finish: () => void; kill: () => void }>();
  private track(start: (ok: () => void) => { finish: () => void; kill: () => void }) {
    if (this.dead) return Promise.reject(CANCEL);
    return new Promise<void>((res, rej) => { let h: any; const ok = () => { this.live.delete(h); res(); }; h = start(ok); const k = h.kill; h.kill = () => { k(); rej(CANCEL); }; this.live.add(h); });
  }
  play(...a: gsap.core.Animation[]) { return this.go(a, false); }
  /** like play, but Skip jumps to the end without firing the cues in between */
  show3d(...a: gsap.core.Animation[]) { return this.go(a, true); }
  private go(a: gsap.core.Animation[], quiet: boolean) {
    return this.track((ok) => { let n = a.length, over = false; const end = () => { if (!over) { over = true; ok(); } }; for (const t of a) t.then(() => { if (!--n) end(); }); return { finish: () => { a.forEach((t) => t.progress(1, quiet)); end(); }, kill: () => { over = true; a.forEach((t) => t.kill()); } }; });
  }
  wait(sec: number) { return this.play(gsap.to({ v: 0 }, { v: 1, duration: sec })); }
  /** wait for the player; `auto` runs when they skip or press the keyboard action */
  act(label: string, setup: (done: () => void) => () => void, auto?: () => void) {
    return this.track((ok) => { let off = () => {}, over = false; const end = () => { if (over) return; over = true; off(); ui.setAction(null); ok(); }, run = () => { auto?.(); end(); };
      off = setup(end); ui.setAction({ label, run }); return { finish: run, kill: () => { over = true; off(); ui.setAction(null); } }; });
  }
  /** a tween that is not awaited but still dies with the scene */
  free<T extends gsap.core.Animation>(t: T) { const h = { finish: () => {}, kill: () => t.kill() }; this.live.add(h); return t; }
  every(sec: number, fn: () => void) { return this.free(gsap.timeline({ repeat: -1 }).call(fn, [], sec)); }
  skip() { for (const h of [...this.live]) h.finish(); }
  cancel() { this.dead = true; for (const h of [...this.live]) h.kill(); this.live.clear(); }
}

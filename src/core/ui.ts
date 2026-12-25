import { gsap } from 'gsap';
const $ = <T extends HTMLElement = HTMLElement>(q: string) => document.querySelector(q) as T;
export type Action = { label: string; run: () => void } | null;
/** the whole HTML layer: bubble, hint, cards, chapter stars. The world never touches the DOM itself. */
export const ui = {
  action: null as Action, who: null as null | (() => { x: number; y: number; on: boolean }),
  bubble(text: string | null, name = '', side = '') { const b = $('#bubble'); if (!text) { b.classList.remove('on'); this.who = null; return; } b.className = `on ${side}`; b.innerHTML = ''; const n = document.createElement('b'); n.textContent = name; const p = document.createElement('p'); text.split(' ').forEach((w, i) => { const s = document.createElement('span'); s.textContent = w + ' '; s.style.animationDelay = `${i * 0.07}s`; p.append(s); }); b.append(n, p); b.style.animation = 'none'; void b.offsetWidth; b.style.animation = ''; },
  hint(t: string) { const h = $('#hint'); if (t) { h.textContent = t; h.classList.remove('on'); void h.offsetWidth; h.classList.add('on'); } else h.classList.remove('on'); },
  count(t: string) { $('#count').textContent = t; $('#count').classList.toggle('on', !!t); },
  setAction(a: Action) { this.action = a; if (!a) this.hint(''); $('#key').textContent = a?.label ?? ''; $('#key').hidden = !a; },
  card(o: { title: string; text: string } | null, close?: () => void) { const c = $('#card'); c.classList.toggle('on', !!o); if (o) { c.querySelector('h3')!.textContent = o.title; c.querySelector('p')!.textContent = o.text; } $('#cardx').onclick = () => close?.(); $('#cardx').hidden = !close; },
  closer(f: (() => void) | null) { const b = $('#shut'); b.hidden = !f; b.onclick = f; },
  end(o: { over: string; big: string; small: string; again: string; free: string } | null) { const e = $('#end'); e.classList.toggle('on', !!o); if (o) { e.querySelector('i')!.textContent = o.over; e.querySelector('h2')!.textContent = o.big; e.querySelector('p')!.textContent = o.small; $('#again').textContent = o.again; $('#free').textContent = o.free; } },
  veil(v: number, d = 0.6) { return gsap.to('#veil', { opacity: v, duration: d }); },
  title(o: { over?: string; big: string; small?: string } | null) { const t = $('#title'); t.classList.toggle('on', !!o); if (o) { t.querySelector('i')!.textContent = o.over ?? ''; t.querySelector('h1')!.textContent = o.big; t.querySelector('p')!.textContent = o.small ?? ''; } },
  /** keep the bubble over the speaker's head */
  tick() { if (!this.who) return; const p = this.who(), b = $('#bubble'), w = b.offsetWidth / 2 + 10; const x = Math.max(w, Math.min(innerWidth - w, p.x)), y = Math.max(b.offsetHeight + 64, Math.min(innerHeight - 90, p.y)); b.style.left = x + 'px'; b.style.top = y + 'px'; b.style.setProperty('--tail', `${Math.max(-w + 34, Math.min(w - 34, p.x - x))}px`); b.classList.toggle('free', !p.on); },
};

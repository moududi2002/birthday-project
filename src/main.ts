import '@fontsource/baloo-da-2/bengali-500.css'; import '@fontsource/baloo-da-2/bengali-700.css'; import '@fontsource/baloo-da-2/latin-500.css'; import '@fontsource/baloo-da-2/latin-700.css'; import '@fontsource/tiro-bangla/bengali-400.css'; import '@fontsource/tiro-bangla/latin-400.css'; import './style.css';
import gsap from 'gsap';
import { Stage } from './world/stage';
import { Island } from './world/island';
import { Buddy } from './world/buddy';
import { height } from './world/layout';
import { ClockTower, MemoryTree, Post, Balloon, CakeSpot, Lanterns, Dance } from './world/stations';
import { Burst, Firefly, Petals } from './world/particles';
import { Fireworks } from './world/fireworks';
import { Pings } from './world/pings';
import { Input } from './core/input';
import { ui } from './core/ui';
import { audio } from './core/audio';
import { Story, type World } from './chapters';
import { photos, letters, cakeText, chapters, type ChapterId } from './config';
const $ = <T extends HTMLElement = HTMLElement>(q: string) => document.querySelector(q) as T, bar = (v: number) => $('#load').style.setProperty('--p', String(v)), breathe = () => new Promise((r) => setTimeout(r, 16));
const icon = { on: '<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16 9a4 4 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11"/>', off: '<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="m16 9 5 6m0-6-5 6"/>', full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', re: '<path d="M4 12a8 8 0 1 0 2.500-5.800L4 8.500M4 4v4.500h4.500"/>', skip: '<path d="m5 5 7 7-7 7M13 5l7 7-7 7"/>' }, svg = (p: string) => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
async function boot() {
  try {
    bar(0.05); await Promise.all(['500 40px "Baloo Da 2"', '700 40px "Baloo Da 2"', '400 40px "Tiro Bangla"'].map((f) => document.fonts.load(f, 'আকখ'))); bar(0.15); const s = new Stage($<HTMLCanvasElement>('canvas')); await breathe(); const isl = new Island(s.tier); s.scene.add(isl.group); s.rig.ground = height; bar(0.4); await breathe();
    const [tara, megh] = await Promise.all([Buddy.load('tara'), Buddy.load('megh')]); bar(0.62); const clock = new ClockTower(), tree = new MemoryTree(photos), post = new Post(letters.length); await breathe(); const gifts = new Balloon(), cake = new CakeSpot(cakeText), dance = new Dance(), lan = new Lanterns(130), burst = new Burst([500, 900, 1600][s.tier]), fire = new Fireworks([6000, 10000, 16000][s.tier]), petals = new Petals([40, 70, 120][s.tier]), star = new Firefly(), pings = new Pings(); star.light.intensity = 0; star.group.remove(star.light); petals.amount.v = 0.45; petals.box = [16, 7, 16]; bar(0.82);
    s.scene.add(tara.root, megh.root, clock.group, tree.group, post.group, gifts.group, cake.group, dance.group, lan.group, burst.points, fire.points, petals.mesh, pings.group); const input = new Input(s), w: World = { s, isl, tara, megh, clock, tree, post, gifts, cake, lan, dance, burst, fire, petals, star, pings, input }, story = new Story(w);
    const frame = (dt: number) => { dt = Math.min(dt, 0.1); s.tick(dt); const t = s.clock, px = innerHeight * s.r.getPixelRatio(), zm = s.cam.projectionMatrix.elements[5]; tara.update(t, dt); megh.update(t, dt); isl.update(t, px); clock.update(t); tree.update(t); post.update(t, s.cam.position); gifts.update(t); cake.update(t, s.cam); dance.update(t, dance.lift.v); lan.update(t, dt, px); burst.size(px * 0.9 * (zm / 2.6)); burst.update(dt); fire.dpr = s.r.getPixelRatio(); fire.update(t, zm); petals.at.copy(s.rig.at); petals.eye.copy(s.cam.position); petals.update(t, dt); for (const f of story.late) f(); pings.update(s.cam); ui.tick(); };
    Object.assign(window, { s, w, story, gsap, frame, ui }); s.setTime(0); tara.put(0, 9, 0); megh.put(0.6, 9, 0); frame(0.016); s.r.compile(s.scene, s.cam); s.render(); bar(1); await breathe();
    let last = 0, live = true; gsap.ticker.lagSmoothing(200, 33); gsap.ticker.add((time) => { const dt = time - last; last = time; if (!live) return; frame(dt); if (!s.paused) s.render(); s.watch(dt * 1000); }); document.addEventListener('visibilitychange', () => { live = !document.hidden; gsap.globalTimeline.paused(document.hidden); audio.sleep(document.hidden); });
    // chrome
    const nav = $('#nav'); chapters.forEach((c, i) => { const b = document.createElement('button'); b.title = c.name; b.setAttribute('aria-label', c.name); b.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 2.500l2.900 6.100 6.600.900-4.800 4.600 1.200 6.600L12 17.500l-5.900 3.200 1.200-6.600L2.500 9.500l6.600-.900z"/></svg>'; b.onclick = () => { audio.unlock(); story.go(chapters[i].id); }; nav.append(b); }); story.onChapter = (id) => { const k = chapters.findIndex((c) => c.id === id); [...nav.children].forEach((b, i) => { b.classList.toggle('on', i === k); b.classList.toggle('past', i < k || story.done.has(chapters[i].id)); }); const n = $('#place'); n.textContent = chapters[k].name; n.classList.remove('on'); void n.offsetWidth; if (id !== 'start') n.classList.add('on'); document.body.classList.toggle('in', id !== 'start'); };
    const snd = $('#snd'), draw = () => (snd.innerHTML = svg(audio.muted ? icon.off : icon.on)); draw(); snd.onclick = () => { audio.unlock(); audio.mute(); draw(); }; const fs = $('#fs'); fs.innerHTML = svg(icon.full); if (!document.documentElement.requestFullscreen) fs.hidden = true; fs.onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen({ navigationUI: 'hide' })).catch(() => {}); $('#re').innerHTML = svg(icon.re); $('#re').onclick = () => story.go('start'); $('#skip').innerHTML = 'এড়িয়ে যাও' + svg(icon.skip); $('#skip').onclick = () => { audio.unlock(); story.skip(); }; $('#key').onclick = () => ui.action?.run(); $('#go').addEventListener('click', () => { if (matchMedia('(pointer: coarse)').matches && !document.fullscreenElement) document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {}); });
    $('#load').classList.add('off'); const q = new URLSearchParams(location.search).get('go') as ChapterId | null; story.go(q && chapters.some((c) => c.id === q) ? q : 'start'); Object.assign(window, { ready: 1 });
  } catch (e) { console.error(e); $('#load').classList.add('fail'); $('#load p').textContent = 'এই ব্রাউজারে 3D চালু করা যাচ্ছে না। Chrome-এর নতুন সংস্করণে খুলে দেখো।'; }
}
boot();

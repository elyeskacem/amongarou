// Draws the world: ground, props, people, lights, weather and particles.
import { buildWorld, hash } from '../shared/world.js';
import { mapById } from '../shared/maps/index.js';
import { paintGround, paintWalls } from './art/ground.js';
import { prop } from './art/props.js';
import { canvas } from './art/px.js';
import { personSprites, hoodedSprites, beastSprites, ghostSprites } from './art/people.js';
import { Post } from './post.js';

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const lerp = (a, b, t) => a + (b - a) * t;

// amb is the light where nothing shines. 0.5 means the picture as painted.
export const MOODS = {
  day:    { amb: [0.53, 0.52, 0.47], tint: [1.04, 1.01, 0.95], cloud: 0.2, mist: 0, sat: 1.08, vig: 0.22, lamps: 0.12, shadow: 0.3 },
  dusk:   { amb: [0.44, 0.31, 0.29], tint: [1.1, 0.97, 0.94], cloud: 0.12, mist: 0.06, sat: 1.08, vig: 0.35, lamps: 0.7, shadow: 0.34 },
  night:  { amb: [0.052, 0.066, 0.135], tint: [0.98, 1, 1.1], cloud: 0, mist: 0.1, sat: 0.95, vig: 0.4, lamps: 0.85, shadow: 0.12 },
  hunt:   { amb: [0.13, 0.055, 0.1], tint: [1.12, 0.92, 0.96], cloud: 0, mist: 0.05, sat: 0.8, vig: 0.55, lamps: 0.7, shadow: 0.12 },
  camp:   { amb: [0.14, 0.14, 0.25], tint: [1.03, 0.99, 1], cloud: 0, mist: 0.05, sat: 1.05, vig: 0.42, lamps: 0.9, shadow: 0.16 },
  storm:  { amb: [0.17, 0.2, 0.29], tint: [0.96, 1, 1.07], cloud: 0, mist: 0.14, sat: 0.9, vig: 0.42, lamps: 1, shadow: 0.12 },
  ghost:  { amb: [0.27, 0.33, 0.45], tint: [0.92, 1, 1.1], cloud: 0, mist: 0.06, sat: 0.4, vig: 0.4, lamps: 0.8, shadow: 0.16 },
  dawn:   { amb: [0.42, 0.37, 0.42], tint: [1.07, 0.98, 1], cloud: 0.1, mist: 0.12, sat: 1, vig: 0.3, lamps: 0.5, shadow: 0.3 },
};
const blend = (a, b, t) => { const o = {}; for (const k in a) o[k] = Array.isArray(a[k]) ? a[k].map((v, i) => lerp(v, b[k][i], t)) : lerp(a[k], b[k], t); return o; };
export const mood = (a, b, t) => blend(MOODS[a], MOODS[b], t);

const discs = new Map();
export function disc(c) { // soft round light, reused for every lamp of one colour
  const key = c.join(); let d = discs.get(key);
  if (!d) { d = canvas(64, 64); const g = d.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); const s = (a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`; r.addColorStop(0, s(1)); r.addColorStop(0.35, s(0.62)); r.addColorStop(0.7, s(0.2)); r.addColorStop(1, s(0)); g.fillStyle = r; g.fillRect(0, 0, 64, 64); discs.set(key, d); }
  return d;
}

export class Stage {
  constructor(glCanvas, uiCanvas) {
    this.post = new Post(glCanvas); this.cv = this.post.cv; this.uiCv = uiCanvas; this.ui = uiCanvas.getContext('2d');
    this.scene = canvas(8, 8); this.glow = canvas(8, 8); this.light = canvas(4, 4);
    this.s = this.scene.getContext('2d', { alpha: false }); this.gl = this.glow.getContext('2d', { alpha: false }); this.l = this.light.getContext('2d', { alpha: false });
    this.cam = { x: 0, y: 0 }; this.t = 0; this.parts = []; this.decals = []; this.shake = 0; this.flash = 0; this.mood = { ...MOODS.camp }; this.worlds = new Map(); this.rain = 0; this.wave = 0; this.zoomShift = 0;
    this.resize();
  }
  resize() {
    const cssW = this.uiCv.clientWidth || innerWidth, cssH = this.uiCv.clientHeight || innerHeight, dpr = Math.min(3, devicePixelRatio || 1), W = Math.max(1, Math.round(cssW * dpr)), H = Math.max(1, Math.round(cssH * dpr));
    // show about the same amount of island on every screen
    const want = Math.sqrt((W * H) / (300 * 210)), cap = Math.min(W / 168, H / 168);
    this.zoom = Math.max(1, Math.round(Math.min(want, cap)) + this.zoomShift);
    this.W = W; this.H = H; this.dpr = dpr; this.w = Math.ceil(W / this.zoom) + 2; this.h = Math.ceil(H / this.zoom) + 2;
    for (const c of [this.cv, this.uiCv]) if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    this.scene.width = this.glow.width = this.w; this.scene.height = this.glow.height = this.h; this.light.width = this.w >> 1; this.light.height = this.h >> 1;
    for (const g of [this.s, this.gl]) g.imageSmoothingEnabled = false;
  }
  setMap(id) {
    if (this.mapId === id) return; this.mapId = id;
    if (!this.worlds.has(id)) {
      const world = buildWorld(mapById(id)), art = paintGround(world), walls = paintWalls(world), m = world.map, items = [];
      const add = (k, x, y, v, o, id2) => { const s = prop(k, v ?? hash(x, y, 3), o); items.push({ s, x, y, z: y, k, id: id2, ph: hash(x, y, 8), hidden: o?.hidden }); };
      for (const p of world.props) add(p.k, p.x, p.y, p.v, p);
      for (const s of m.stations) add('st_' + s.task, s.x, s.y, 0.5, undefined, s.id);
      for (const h of m.hides) add(h.k, h.x, h.y, 0.5, undefined, h.id);
      for (const w of walls) items.push({ wall: w, x: w.x, y: w.z, z: w.z });
      items.sort((a, b) => a.z - b.z);
      this.worlds.set(id, { world, art, items });
    }
    const w = this.worlds.get(id); this.world = w.world; this.art = w.art; this.items = w.items; this.decals = []; this.parts = [];
    this.critters = []; for (let i = 0; i < 40; i++) this.critters.push({ x: hash(i, 1, 51) * this.world.w, y: hash(i, 2, 51) * this.world.h, p: hash(i, 3, 51) * 9 });
  }
  toScreen(x, y) { return [((x - this.view.x) * this.zoom) / this.dpr, ((y - this.view.y) * this.zoom) / this.dpr]; }
  toWorld(px, py) { return [(px * this.dpr) / this.zoom + this.view.x, (py * this.dpr) / this.zoom + this.view.y]; }
  look(x, y, dt, snap, offY = 0, over = 0) {
    const vw = this.w - 2, vh = this.h - 2, w = this.world, clamp = (v, lo, hi) => (hi < lo ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, v)));
    const tx = clamp(x - vw / 2, 0, w.w - vw), ty = clamp(y - vh / 2 + offY, 0, w.h - vh + over), k = snap ? 1 : 1 - Math.exp(-dt * 7);
    this.cam.x = lerp(this.cam.x, tx, k); this.cam.y = lerp(this.cam.y, ty, k);
  }
  add(p) { if (this.parts.length < 520) this.parts.push({ z: 0, vx: 0, vy: 0, vz: 0, g: 0, t: 0, life: 1, s: 1, ...p }); }
  burst(x, y, n, f) { for (let i = 0; i < n; i++) this.add({ x, y, ...f(i, Math.random) }); }
  petals(x, y, n = 26) { this.burst(x, y, n, () => { const a = Math.random() * 6.28, v = 20 + Math.random() * 60; return { z: 8, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6, vz: 30 + Math.random() * 60, g: 130, life: 1.6 + Math.random(), c: ['#c81e42', '#ff5a4a', '#ffb08a', '#7a1036'][(Math.random() * 4) | 0], s: 2, glow: 1 }; }); for (let i = 0; i < 14; i++) this.decals.push({ x: x + (Math.random() - 0.5) * 30, y: y + (Math.random() - 0.5) * 16, c: ['#7a1036', '#c81e42', '#a3173f'][i % 3] }); if (this.decals.length > 160) this.decals.splice(0, 40); }
  dust(x, y, n = 5, c = '#e8d8b0') { this.burst(x, y, n, () => ({ z: 1, vx: (Math.random() - 0.5) * 26, vy: (Math.random() - 0.5) * 10, vz: 8 + Math.random() * 10, g: 20, life: 0.45, c, s: 1 + (Math.random() > 0.6) })); }
  kick(v) { if (!calm()) this.shake = Math.max(this.shake, v); }
  bolt() { this.flash = calm() ? 0.08 : 0.55; }

  // o: people, mood, lantern lights, weather
  render(dt, o) {
    dt = Math.min(dt, 0.05); this.t += dt; const { s, gl, l, w, h, t } = this, world = this.world;
    this.mood = blend(this.mood, o.mood, 1 - Math.exp(-dt * (o.moodSpeed || 2.2))); const m = this.mood;
    this.shake = Math.max(0, this.shake - dt * 14); this.flash = Math.max(0, this.flash - dt * 1.6);
    const sx = this.shake ? Math.sin(t * 71) * this.shake : 0, sy = this.shake ? Math.cos(t * 83) * this.shake : 0;
    const X = this.cam.x + sx, Y = this.cam.y + sy, cx = Math.floor(X) - 1, cy = Math.floor(Y) - 1; this.view = { x: X, y: Y };
    s.setTransform(1, 0, 0, 1, 0, 0); s.fillStyle = world.map.theme === 'tropic' ? '#112c50' : '#0c1a34'; s.fillRect(0, 0, w, h); gl.globalCompositeOperation = 'source-over'; gl.setTransform(1, 0, 0, 1, 0, 0); gl.fillStyle = '#000'; gl.fillRect(0, 0, w, h);
    const lk = this.light.width / w; l.setTransform(1, 0, 0, 1, 0, 0); l.globalCompositeOperation = 'source-over'; l.fillStyle = `rgb(${m.amb.map((v) => Math.round(v * 255)).join()})`; l.fillRect(0, 0, this.light.width, this.light.height); l.globalCompositeOperation = 'lighter';
    const lamp = (x, y, r, c, a) => { if (x + r < cx || y + r < cy || x - r > cx + w || y - r > cy + h || a <= 0) return; l.globalAlpha = Math.min(1, a * 0.45); const d = disc(c); l.drawImage(d, (x - r - cx) * lk, (y - r * 0.86 - cy) * lk, r * 2 * lk, r * 1.72 * lk); if (a > 2.2) { l.globalAlpha = Math.min(1, (a - 2.2) * 0.45); l.drawImage(d, (x - r - cx) * lk, (y - r * 0.86 - cy) * lk, r * 2 * lk, r * 1.72 * lk); } };

    s.drawImage(this.art.base, -cx, -cy); s.drawImage(this.art.foam[calm() ? 0 : Math.floor(t * 3.4) % this.art.foam.length], -cx, -cy);
    for (const d of this.decals) { s.fillStyle = d.c; s.fillRect((d.x - cx) | 0, (d.y - cy) | 0, 2, 1); }
    // shadows first, so nothing stands under its own shade
    s.globalAlpha = m.shadow; const seen = [];
    for (const it of this.items) {
      if (it.hidden && !(o.boat && it.k === 'boat')) continue;
      if (it.wall) { const q = it.wall; if (q.x > cx + w || q.x + q.w < cx || q.y > cy + h || q.y + q.h < cy) continue; seen.push(it); s.fillStyle = '#0b1230'; s.fillRect(q.x - cx + 4, q.z - cy, q.w, 7); continue; }
      const q = it.s; if (it.x + 110 < cx || it.x - 90 > cx + w || it.y + 20 < cy || it.y - q.h > cy + h) continue; seen.push(it);
      if (q.sh) s.drawImage(q.sh.c, it.x - q.sh.ax - cx, it.y - q.sh.ay - cy);
    }
    const people = o.people.filter((p) => p.x > cx - 30 && p.x < cx + w + 30 && p.y > cy - 10 && p.y < cy + h + 40).sort((a, b) => a.y - b.y);
    for (const p of people) if (p.form !== 2) { s.globalAlpha = 0.32; s.fillStyle = '#0b1230'; const r = p.form === 1 ? 14 : 7, px = Math.round(p.x) - cx, py = Math.round(p.y) - cy; s.fillRect(px - r, py - 2, r * 2, 4); s.fillRect(px - r + 2, py - 3, r * 2 - 4, 6); }
    s.globalAlpha = 1;

    const me = o.me, draw = (it) => {
      if (it.wall) { const q = it.wall; const hide = me && me.y < q.z && me.y > q.y - 6 && me.x > q.x - 6 && me.x < q.x + q.w + 6; s.globalAlpha = hide ? 0.55 : 1; s.drawImage(q.c, q.x - cx, q.y - cy); s.globalAlpha = 1; gl.fillStyle = '#000'; gl.fillRect(q.x - cx, q.y - cy, q.w, q.h); return; }
      const q = it.s, f = q.f.length > 1 && !calm() ? Math.floor(t * q.fps + it.ph * 7) % q.f.length : 0; let x = it.x - q.ax - cx; const y = it.y - q.ay - cy;
      if (it.rustle > t) x += Math.round(Math.sin(t * 60) * 1.5);
      if (q.sh || q.h > 20) { gl.globalCompositeOperation = 'destination-out'; gl.drawImage(q.f[f], x, y); gl.globalCompositeOperation = 'destination-over'; gl.fillStyle = '#000'; gl.fillRect(x, y, q.w, q.h); gl.globalCompositeOperation = 'source-over'; }
      const cover = me && q.h > 34 && me.y < it.y - 2 && me.y > it.y - q.h + 6 && Math.abs(me.x - it.x) < q.w / 2 - 3 && it.k !== 'fire'; it.fade = lerp(it.fade ?? 1, cover ? 0.3 : 1, 0.16);
      s.globalAlpha = it.fade; s.drawImage(q.f[f], x, y); s.globalAlpha = 1;
      if (q.g?.[f]) { gl.globalAlpha = it.k === 'tower' && f === 0 ? 0.2 : 0.9; gl.drawImage(q.g[f], x, y); gl.globalAlpha = 1; }
      if (q.light) { const L = q.light, a = L.a * (L.flicker ? 0.92 + Math.sin(t * 11 + it.ph * 20) * 0.05 + Math.sin(t * 23 + it.ph * 9) * 0.04 : 1) * (L.blink ? (f ? 1 : 0.15) : 1); lamp(it.x + (L.x || 0), it.y + L.y, L.r * (it.k === 'fire' ? o.fire || 1 : 1), L.c, a * m.lamps * (it.k === 'fire' ? 1.3 : 1)); }
      if (q.emit === 'embers' && Math.random() < dt * 9) this.add({ x: it.x + (Math.random() - 0.5) * 12, y: it.y, z: 14, vx: (Math.random() - 0.5) * 10, vz: 20 + Math.random() * 26, life: 1.4 + Math.random(), c: Math.random() > 0.5 ? '#ff9a3c' : '#ffd36b', glow: 1, wob: 1 });
      if (q.emit === 'smoke' && Math.random() < dt * 7) this.add({ x: it.x + (it.k === 'engine' ? 14 : 0), y: it.y, z: q.h - 14, vx: 5 + Math.random() * 6, vz: 12 + Math.random() * 8, life: 2.6, c: Math.random() > 0.5 ? '#474d62' : '#2c2f3f', s: 3, grow: 1.6, a: 0.45 });
    };
    let i = 0; for (const it of seen) { while (i < people.length && people[i].y <= it.z) this.person(people[i++], cx, cy, o, lamp); draw(it); } while (i < people.length) this.person(people[i++], cx, cy, o, lamp);
    for (const p of o.lights || []) lamp(p.x, p.y, p.r, p.c, p.a);
    this.weather(dt, o, cx, cy, lamp); this.particles(dt, cx, cy);
    l.globalAlpha = 1;
    if (o.after) o.after(s, gl, cx, cy);
    this.post.draw({ scene: this.scene, light: this.light, glow: this.glow, fx: X - Math.floor(X), fy: Y - Math.floor(Y), cx, cy, ex: (o.eye?.x || 0) - cx, ey: (o.eye?.y || 0) - 8 - cy, clr: o.eye ? o.clear : 0, time: t, mist: (o.fog || 0) + m.mist, cloud: m.cloud, wave: calm() ? 0 : o.wave || 0, flash: this.flash, sat: m.sat, vig: m.vig + (o.dread || 0), tint: m.tint, mistc: o.mistc || (world.map.theme === 'snow' ? [0.62, 0.72, 0.82] : [m.amb[0] * 0.9 + 0.1, m.amb[1] * 0.95 + 0.11, m.amb[2] * 0.95 + 0.13]), bloom: 0.55 + m.lamps * 0.45 });
  }
  // for title and story pictures: draw(s, glow, light, w, h, t) paints the whole view
  compose(dt, draw, o = {}) {
    this.t += dt; this.flash = Math.max(0, this.flash - dt * 1.6); const { s, gl, l, w, h } = this;
    for (const g of [s, gl, l]) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
    gl.fillStyle = '#000'; gl.fillRect(0, 0, w, h); l.fillStyle = o.amb || '#808080'; l.fillRect(0, 0, this.light.width, this.light.height); l.globalCompositeOperation = 'lighter';
    draw(s, gl, l, w, h, this.t); this.post.draw({ scene: this.scene, light: this.light, glow: this.glow, fx: 0, fy: 0, cx: 0, cy: 0, time: this.t, sat: 1, vig: 0.35, bloom: 1.1, flash: this.flash, ...o });
  }
  person(p, cx, cy, o, lamp) {
    const { s, gl, t } = this, d = p.dir, moving = p.moving && !p.asleep; let set, f = 0, dy = 0;
    if (p.form === 1) { set = beastSprites()[d]; f = moving ? Math.floor(t * 11 + (p.ph || 0)) % 4 : 0; if (!moving) dy = Math.sin(t * 3 + (p.ph || 0)) > 0.4 ? 1 : 0; }
    else if (p.form === 2) { set = ghostSprites(p.look)[d]; f = Math.floor(t * 5) % 3; dy = Math.round(Math.sin(t * 2.4 + (p.ph || 0)) * 2) - 4; }
    else { set = (p.form === 3 ? hoodedSprites() : personSprites(p.look))[d]; f = p.work ? 5 + (Math.floor(t * 6) % 2) : moving ? 1 + (Math.floor(t * 9 + (p.ph || 0)) % 4) : 0; if (!moving && !p.work && Math.sin(t * 2.4 + (p.ph || 0)) > 0.75) dy = 1; }
    const x = Math.round(p.x) - set.ax - cx, y = Math.round(p.y) - set.ay - cy + dy + (p.hop ? -Math.round(Math.abs(Math.sin(t * 7 + (p.ph || 0))) * 5) : 0);
    s.globalAlpha = (p.a ?? 1) * (p.form === 2 ? 0.72 : 1); if (set.sh && p.form !== 2) { s.globalAlpha *= this.mood.shadow; s.drawImage(set.sh.c, Math.round(p.x) - set.sh.ax - cx, Math.round(p.y) - set.sh.ay - cy); s.globalAlpha = p.a ?? 1; }
    gl.globalCompositeOperation = 'destination-out'; gl.drawImage(set.f[f], x, y); gl.globalCompositeOperation = 'destination-over'; gl.fillStyle = '#000'; gl.fillRect(x, y, set.w, set.h); gl.globalCompositeOperation = 'source-over';
    s.drawImage(set.f[f], x, y); if (set.g?.[f]) { gl.globalAlpha = (p.a ?? 1) * (p.form === 2 ? 0.25 : 1); gl.drawImage(set.g[f], x, y); gl.globalAlpha = 1; } s.globalAlpha = 1;
    if (p.form === 3) lamp(p.x + (d === 3 ? -8 : 8), p.y - 8, 40, [255, 190, 100], 1); if (p.form === 1) lamp(p.x, p.y - 12, 34, [255, 60, 80], 0.8); if (p.form === 2) lamp(p.x, p.y - 12, 26, [160, 200, 255], 0.5);
    if (moving && p.form !== 2 && Math.random() < 0.09) this.dust(p.x, p.y, 1, this.world.map.theme === 'snow' ? '#ffffff' : '#d8c49a');
  }
  weather(dt, o, cx, cy, lamp) {
    const { s, gl, w, h, t } = this, quiet = calm(), th = this.world.map.theme;
    if (o.fireflies && !quiet) for (const c of this.critters) { const x = c.x + Math.sin(t * 0.5 + c.p) * 26, y = c.y + Math.cos(t * 0.4 + c.p * 2) * 18, on = Math.sin(t * 1.7 + c.p * 5); if (on > 0 && x > cx && x < cx + w && y > cy && y < cy + h && this.world.landAt(x, y) > 10 && th === 'tropic') { gl.globalAlpha = on; gl.fillStyle = '#c0de6b'; gl.fillRect(x - cx, y - cy, 1, 1); s.fillStyle = '#e8ffa0'; s.fillRect(x - cx, y - cy, 1, 1); lamp(x, y, 12, [190, 230, 110], on * 0.8); gl.globalAlpha = 1; } }
    if (o.spores && Math.random() < 0.9) this.add({ x: cx + Math.random() * w, y: cy + Math.random() * h + 20, z: 20 * Math.random(), vx: 6 + Math.random() * 10, vz: (Math.random() - 0.4) * 10, life: 2, c: Math.random() > 0.4 ? '#ff5a4a' : '#ffb08a', glow: 1, wob: 1 });
    if (th === 'snow' && !quiet) for (let i = 0; i < 2; i++) this.add({ x: cx + Math.random() * (w + 60), y: cy + h * Math.random() + 60, z: 90, vx: -16, vz: -34 - Math.random() * 20, life: 3, c: '#ffffff', s: Math.random() > 0.8 ? 2 : 1, snow: 1 });
    else if (th === 'tropic' && o.leaves && !quiet && Math.random() < dt * 1.5) this.add({ x: cx + w * Math.random(), y: cy + h * Math.random() + 40, z: 70, vx: 20, vz: -14, life: 5, c: Math.random() > 0.5 ? '#8fc655' : '#e2a02e', s: 2, wob: 1, snow: 1 });
    if (o.rain) { s.fillStyle = 'rgba(170,205,235,.42)'; const n = Math.round(o.rain * (w * h) / 900); for (let i = 0; i < n; i++) { const a = hash(i, 1, 61) * w, b = hash(i, 2, 61), v = 260 + b * 160, y = ((b * 997 + t * v) % (h + 30)) - 15, x = (((a - y * 0.22 - cx * 0.6) % w) + w) % w; s.fillRect(x | 0, y | 0, 1, 7); if (i % 6 === 0 && !quiet) s.fillRect((hash(i, (t * 9) | 0, 7) * w) | 0, (hash(i, (t * 9) | 0, 8) * h) | 0, 2, 1); } }
  }
  particles(dt, cx, cy) {
    const { s, gl, t } = this; let n = 0;
    for (const p of this.parts) {
      p.t += dt; if (p.t > p.life) continue; this.parts[n++] = p;
      p.x += (p.vx + (p.wob ? Math.sin(t * 4 + p.life * 9) * 8 : 0)) * dt; p.y += p.vy * dt; p.vz -= p.g * dt; p.z += p.vz * dt; if (p.z < 0) { p.z = 0; if (p.snow) { p.t = Math.max(p.t, p.life - 0.3); } p.vx *= 0.8; p.vy *= 0.8; p.vz = 0; }
      const k = 1 - p.t / p.life, r = Math.max(1, Math.round(p.s + (p.grow || 0) * (p.t / p.life) * 3)), x = Math.round(p.x - cx - r / 2), y = Math.round(p.y - p.z - cy - r / 2);
      s.globalAlpha = Math.min(1, k * 2) * (p.a ?? 1); s.fillStyle = p.c; s.fillRect(x, y, r, r); if (p.glow) { gl.globalAlpha = Math.min(1, k * 1.6); gl.fillStyle = p.c; gl.fillRect(x, y, r, r); }
    }
    this.parts.length = n; s.globalAlpha = gl.globalAlpha = 1;
  }
}

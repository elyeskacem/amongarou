// The living world on this device: your own movement, everyone else's, and what the camera sees.
import { Stage, MOODS, mood, calm } from './stage.js';
import { titleScene, storyScene, STORY } from './art/scenes.js';
import { icon } from './art/icons.js';
import { step } from '../shared/world.js';
import { SPEED, SIGHT, REACH, COLORS, PHASE as P } from '../shared/rules.js';
import { S, player, leftMs } from './state.js';
import { sfx, ambience } from './audio.js';

const lerp = (a, b, t) => a + (b - a) * t, dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export class Game {
  constructor(view, over, send) {
    this.stage = new Stage(view, over); this.send = send; this.over = over; this.me = { x: 0, y: 0, dir: 0, moving: false }; this.ents = new Map(); this.emotes = []; this.keys = new Set(); this.stick = null; this.lastSend = 0; this.stepT = 0; this.busy = null; this.beat = 0; this.pings = []; this.first = true; this.act = null;
    this.input(); addEventListener('resize', () => this.stage.resize()); visualViewport?.addEventListener('resize', () => this.stage.resize());
  }
  // ---------- input ----------
  input() {
    const c = this.over, map = { KeyW: 'u', ArrowUp: 'u', KeyS: 'd', ArrowDown: 'd', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r' };
    addEventListener('keydown', (e) => { if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; if (map[e.code]) { this.keys.add(map[e.code]); e.preventDefault(); } else if (!e.repeat) this.onKey?.(e); });
    addEventListener('keyup', (e) => map[e.code] && this.keys.delete(map[e.code])); addEventListener('blur', () => { this.keys.clear(); this.stick = null; });
    c.addEventListener('pointerdown', (e) => { if (!this.roaming() || this.stick) return; e.preventDefault(); this.stick = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY }; try { c.setPointerCapture(e.pointerId); } catch { /* not a live pointer */ } });
    c.addEventListener('pointermove', (e) => { const s = this.stick; if (s?.id !== e.pointerId) return; s.x = e.clientX; s.y = e.clientY; const d = Math.hypot(s.x - s.ox, s.y - s.oy), M = 52; if (d > M) { s.ox += ((s.x - s.ox) * (d - M)) / d; s.oy += ((s.y - s.oy) * (d - M)) / d; } });
    const up = (e) => { if (this.stick?.id === e.pointerId) this.stick = null; }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    for (const ev of ['gesturestart', 'contextmenu']) document.addEventListener(ev, (e) => e.target === c && e.preventDefault());
  }
  heading() {
    let x = 0, y = 0; if (this.stick) { x = this.stick.x - this.stick.ox; y = this.stick.y - this.stick.oy; const d = Math.hypot(x, y); if (d < 9) return null; const k = Math.min(1, (d - 5) / 26); return [(x / d) * k, (y / d) * k]; }
    if (this.keys.has('l')) x--; if (this.keys.has('r')) x++; if (this.keys.has('u')) y--; if (this.keys.has('d')) y++; if (!x && !y) return null; const d = Math.hypot(x, y); return [x / d, y / d];
  }
  roaming() { return [P.DAY, P.NIGHT, P.ESCAPE].includes(S.g.ph); }
  ghost() { return !S.priv.alive && !S.priv.spec; }
  // ---------- messages ----------
  snap(list) {
    const seen = new Set();
    for (const [id, x, y, dir, fl] of list) { seen.add(id); let e = this.ents.get(id); if (!e) { e = { id, x, y, a: 0, ph: (parseInt(id.slice(1), 10) * 1.7) % 6 }; this.ents.set(id, e); } if (Math.hypot(e.x - x, e.y - y) > 70) { e.x = x; e.y = y; } Object.assign(e, { tx: x, ty: y, dir, moving: !!(fl & 1), work: !!(fl & 2), beast: !!(fl & 4), dead: !!(fl & 8), mate: !!(fl & 16), asleep: !!(fl & 32), hid: !!(fl & 64), stun: !!(fl & 128), gone: false }); }
    for (const e of this.ents.values()) if (!seen.has(e.id)) e.gone = true;
  }
  place(m) { const jump = Math.hypot(m.x - this.me.x, m.y - this.me.y) > 80; this.me.x = m.x; this.me.y = m.y; if (jump) this.first = true; }
  event(m) {
    const st = this.stage;
    if (m.k === 'bite') { st.petals(m.x, m.y); st.kick(5); sfx.bite(); } if (m.k === 'turn') { st.burst(m.x, m.y, 18, () => ({ z: 10, vx: (Math.random() - 0.5) * 70, vy: (Math.random() - 0.5) * 30, vz: 20 + Math.random() * 40, g: 60, life: 0.8, c: ['#c81e42', '#37214a', '#75507e'][(Math.random() * 3) | 0], s: 3, glow: 0 })); sfx.turn(); }
    if (m.k === 'saved') { st.burst(m.x, m.y, 22, (i) => ({ z: 8, vx: Math.cos(i) * 50, vy: Math.sin(i) * 24, vz: 24, g: 30, life: 0.9, c: '#5dffe0', s: 2, glow: 1 })); sfx.saved(); } if (m.k === 'rustle') { const it = st.items.find((i) => i.id && Math.hypot(i.x - m.x, i.y - m.y) < 3); if (it) it.rustle = st.t + 0.4; st.dust(m.x, m.y, 6, '#8fc655'); sfx.rustle(); }
    if (m.k === 'shot') { sfx.shot(); st.flash = calm() ? 0.06 : 0.3; if (dist(m, this.me) < 260) st.kick(4); const n = 26; for (let i = 0; i < n; i++) st.add({ x: lerp(m.x, m.tx, i / n), y: lerp(m.y, m.ty, i / n), z: 11, life: 0.35 + i * 0.02, c: i % 2 ? '#ffd36b' : '#ff8a3c', s: 2, glow: 1, vz: 6 }); this.flare = { x: m.tx, y: m.ty, t: 1 }; }
    if (m.k === 'sab') { sfx.sab(); if (m.s === 'static') st.kick(2); } if (m.k === 'clear') sfx.clear(); if (m.k === 'board') sfx.horn();
  }
  emote(id, e) { this.emotes = this.emotes.filter((x) => x.id !== id); this.emotes.push({ id, e, t: 0 }); sfx.pop(); }
  // ---------- what can I do here? ----------
  options() {
    const m = this.stage.world.map, me = this.me, pr = S.priv, ph = S.g.ph, inf = pr.role === 'infected', near = (o, r = REACH.use) => Math.hypot(o.x - me.x, o.y - me.y) < r, o = { main: null, role: null, sab: false };
    if (!this.roaming() || pr.spec || pr.boarded || pr.stun > performance.now()) return o;
    const now = performance.now(), wait = (k) => Math.max(0, (pr[k] || 0) - now), night = ph === P.NIGHT, alive = pr.alive;
    if (pr.beast && alive) {
      const prey = [...this.ents.values()].filter((e) => !e.gone && !e.beast && !e.mate && !e.dead && !e.hid && dist(e, me) < REACH.bite + 8).sort((a, b) => dist(a, me) - dist(b, me))[0], hide = night && m.hides.find((h) => near(h, REACH.use + 4));
      if (hide && !prey) o.main = { a: 'search', id: hide.id, icon: 'search', label: 'Search', wait: wait('search'), at: hide }; else o.main = { a: 'bite', icon: 'bite', label: 'Bite', wait: wait('bite'), off: !prey || pr.prey < 1, at: prey, hot: !!prey };
      if (night) o.role = { a: 'turn', icon: 'person', label: 'Human', wait: wait('turn') }; return o;
    }
    if (pr.hidden) { o.main = { a: 'hide', icon: 'out', label: 'Leave' }; return o; }
    if (ph !== P.ESCAPE) {
      const st = !S.g.jam && pr.tasks?.map((id) => m.stations.find((s) => s.id === id)).find((s) => s && near(s)), hide = night && alive && m.hides.find((h) => near(h));
      if (S.g.jam && near(m.radio, REACH.use + 4)) o.main = { task: 'radio', icon: 'static', label: 'Clear', at: m.radio, hot: true }; else if (st) o.main = { task: st.id, icon: 'wrench', label: inf && alive ? 'Pretend' : 'Repair', at: st, hot: true }; else if (hide) o.main = { a: 'hide', id: hide.id, icon: 'hide', label: 'Hide', at: hide };
    }
    if (!alive) return o; const mate = [...this.ents.values()].some((e) => !e.gone && !e.dead && dist(e, me) < REACH.person + 4);
    if (inf && night) o.role = { a: 'turn', icon: 'beast', label: 'Turn', wait: wait('turn') }; if (inf && ph === P.DAY) o.sab = true;
    if (ph === P.DAY && !pr.used) { if (pr.role === 'seer') o.role = { a: 'role', icon: 'eye', label: 'Read', off: !mate, hot: mate }; if (pr.role === 'doctor') o.role = { a: 'role', icon: 'pill', label: mate ? 'Treat' : 'Treat self', hot: mate }; }
    if (pr.role === 'hunter' && !pr.shot && ph !== P.DAY) { const t = [...this.ents.values()].some((e) => !e.gone && !e.dead && dist(e, me) < REACH.shot); o.role = { a: 'role', icon: 'flare', label: 'Shoot', off: !t, hot: t }; }
    if (pr.role === 'mechanic' && S.g.jam) o.role = { a: 'clear', icon: 'static', label: 'Clear', hot: true }; return o;
  }
  // ---------- each frame ----------
  frame(dt) {
    const ph = S.g.ph, st = this.stage; if (this.phWas !== ph) { this.phaseChanged(this.phWas, ph); this.phWas = ph; } this.sincePh = (this.sincePh || 0) + dt;
    const g = st.ui; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, st.W, st.H); g.setTransform(st.dpr, 0, 0, st.dpr, 0, 0);
    if (!S.room || ph === 'none') { ambience('title'); return st.compose(dt, titleScene, { amb: '#7c7c84', vig: 0.4 }); }
    st.setMap(S.room.settings.map);
    if (ph === P.INTRO) { const pages = STORY[S.room.settings.map] || STORY.island, per = S.totalMs / 1000 / pages.length, t = Math.max(0, (S.totalMs - leftMs()) / 1000), i = Math.min(pages.length - 1, Math.floor(t / per)), u = t - i * per; ambience(i === 1 ? 'storm' : 'title'); if (this.page !== i) { this.page = i; this.onPage?.(i, pages.length, pages[i][1]); } const f = Math.min(1, u * 2.2, (per - u) * 3); const v = Math.round(128 * Math.max(0, f)); return st.compose(dt, (s, gl, l, w, h) => storyScene(pages[i][0], s, gl, l, w, h, u, st), { amb: `rgb(${v},${v},${v})`, bloom: 1.1 * f, tint: [f, f, f] }); }
    if (this.roaming()) this.play(dt, g); else this.camp(dt, g, ph);
  }
  phaseChanged(was, ph) {
    this.sincePh = 0; this.ents.clear(); this.stick = null; this.busy = null; this.first = true; const st = this.stage; st.rain = 0; if (ph !== P.DAY || was !== P.NIGHT) st.parts = [];
    if (ph === P.NIGHT) { sfx.howl(); ambience('night'); st.decals = []; } if (ph === P.DAY) ambience('day'); if ([P.LOBBY, P.ROLE, P.MEETING, P.VERDICT].includes(ph)) ambience('camp'); if (ph === P.ESCAPE) { ambience('storm'); sfx.howl(0.7); st.bolt(); sfx.thunder(); } if (ph === P.SIGNAL) sfx.signal(); if (ph === P.MEETING) sfx.bell(); if (ph === P.ROLE) sfx.reveal(); if (ph === P.END) { ambience('camp'); this.first = true; }
  }
  campers() { const m = this.stage.world.map, seats = m.spawns, out = []; let i = 0; for (const p of S.room.players) { if (p.spec && S.g.ph !== P.LOBBY) continue; const k = i++ % seats.length; out.push({ p, x: seats[k][0], y: seats[k][1], dir: seats[k][0] < m.fire.x - 14 ? 1 : seats[k][0] > m.fire.x + 14 ? 3 : seats[k][1] > m.fire.y ? 2 : 0 }); } return out; }
  camp(dt, g, ph) {
    const st = this.stage, m = st.world.map, t = this.sincePh, tall = st.H > st.W; let focus = { x: m.fire.x, y: m.fire.y - 4 }, md = MOODS.camp, people = [], o = { fire: 1.1, fireflies: true };
    // keep the fire in the part of the screen the panel leaves free
    const short = !tall && st.H / st.dpr < 520, off = tall ? st.h * (ph === P.LOBBY ? 0.26 : ph === P.MEETING ? 0.35 : ph === P.END && S.result?.winner === 'crew' ? 0.1 : 0.12) : short ? 0 : st.h * (ph === P.MEETING ? 0.27 : ph === P.END ? 0.055 : 0), side = tall ? 0 : ph === P.LOBBY ? (short ? 0.27 : 0.17) : short && ph === P.MEETING ? 0.36 : short && ph === P.END ? 0.26 : 0; const seats = this.campers();
    if (ph === P.SIGNAL) { focus = { x: m.radio.x + 20, y: m.radio.y - 30 }; md = MOODS.dusk; o.rings = true; if (Math.random() < dt * 0.9) { st.bolt(); sfx.thunder(); } }
    else if (ph === P.END && S.result) {
      const win = S.result.winner; md = win === 'crew' ? MOODS.dawn : MOODS.night;
      if (win === 'crew') { focus = { x: m.boat.x - 6, y: m.boat.y - 14 }; o.boat = true; o.fireflies = false; people = S.room.players.filter((p) => S.result.roles[p.id] && S.result.roles[p.id] !== 'infected' && p.alive).map((p, i) => ({ x: m.boat.x - 44 + (i % 5) * 14, y: m.boat.y - 4 + Math.floor(i / 5) * 9, dir: 0, look: p.look, form: 0, ph: i, hop: true })); }
      else { md = mood('night', 'camp', 0.4); people = seats.filter((s) => (win === 'castaway' ? s.p.id === S.result.solo : S.result.roles[s.p.id] === 'infected')).map((s, i, all) => { const a = (i / Math.max(1, all.length)) * 6.28 + 0.9; return { x: m.fire.x + Math.cos(a) * 52, y: m.fire.y + 14 + Math.sin(a) * 34, dir: Math.cos(a) > 0 ? 3 : 1, look: s.p.look, form: win === 'castaway' ? 0 : 1, ph: i, moving: false, hop: win === 'castaway' }; }); }
    } else {
      const out = ph === P.VERDICT && S.verdict?.out; people = seats.filter((s) => s.p.alive || s.p.id === out).map((s, i) => { const e = { x: s.x, y: s.y, dir: s.dir, look: s.p.look, form: 0, ph: i * 1.3, asleep: !s.p.conn && !s.p.bot }; if (s.p.id === out && t > 3) { const k = Math.min(1, (t - 3) / 4.2); e.y += k * 120; e.x += (s.x < m.fire.x ? -1 : 1) * k * 26; e.dir = 0; e.moving = true; e.a = Math.max(0, 1 - Math.max(0, k - 0.55) * 2.3); } return e; });
      if (ph === P.MEETING) md = mood('camp', 'dawn', 0.35);
    }
    st.look(focus.x + side * st.w, focus.y, dt, this.first, off, ph === P.END ? st.h : 0); this.first = false;
    st.render(dt, { ...o, people, mood: md });
    if (o.rings && !calm()) { const [x, y] = st.toScreen(m.radio.x + 52, m.radio.y - 118); g.strokeStyle = '#5dffe0'; g.lineWidth = 3; for (let i = 0; i < 4; i++) { const r = ((st.t * 90 + i * 60) % 240) + 4; g.globalAlpha = Math.max(0, 1 - r / 240); g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); } g.globalAlpha = 1; }
    if (ph !== P.END && ph !== P.SIGNAL) for (const s of seats) if (s.p.alive) { this.label(g, s.x, s.y - 28, s.p.name, S.voted.has(s.p.id) && ph === P.MEETING ? '#7dff9a' : '#fbf6e6'); this.bubble(g, s.p.id, s.x, s.y - 30, dt); }
    this.emotes = this.emotes.filter((e) => e.t < 2.4);
  }
  play(dt, g) {
    const st = this.stage, ph = S.g.ph, me = this.me, pr = S.priv, now = performance.now(), W = st.world, ghost = this.ghost(), night = ph === P.NIGHT, esc = ph === P.ESCAPE, stunned = pr.stun > now, spec = pr.spec;
    // move
    const dir = !this.busy && !pr.hidden && !pr.boarded && !stunned && !this.frozen?.() ? this.heading() : null; let sp = ghost || spec ? SPEED.ghost : pr.beast ? SPEED.beast : SPEED.human * (S.g.fx?.k === 'spores' && pr.role !== 'infected' ? SPEED.spores : 1);
    const was = me.moving; me.moving = !!dir; if (dir) { [me.x, me.y] = step(W, me.x, me.y, dir[0] * sp * dt, dir[1] * sp * dt, ghost || spec); me.dir = Math.abs(dir[0]) > Math.abs(dir[1]) * 0.8 ? (dir[0] > 0 ? 1 : 3) : dir[1] > 0 ? 0 : 2; this.stepT += dt; if (this.stepT > 0.27 && !ghost && !spec) { this.stepT = 0; sfx.step(W.map.theme === 'snow'); } }
    if (!spec && ((dir && now - this.lastSend > 95) || was !== me.moving)) { this.lastSend = now; this.send({ t: 'mv', x: Math.round(me.x * 10) / 10, y: Math.round(me.y * 10) / 10, d: me.dir, m: me.moving ? 1 : 0 }); }
    // others
    let threat = 0; const people = [], tags = [], all = ghost;
    for (const e of this.ents.values()) {
      e.a = Math.max(0, Math.min(1, e.a + (e.gone ? -dt * 5 : dt * 6))); if (e.gone && !e.a) { this.ents.delete(e.id); continue; } const k = 1 - Math.exp(-dt * 13); e.x = lerp(e.x, e.tx, k); e.y = lerp(e.y, e.ty, k);
      const p = player(e.id), form = e.dead ? 2 : e.beast ? 1 : night && !all ? 3 : 0; if (e.hid) continue; people.push({ x: e.x, y: e.y, dir: e.dir, moving: e.moving || Math.hypot(e.tx - e.x, e.ty - e.y) > 3, work: e.work, form, look: p?.look || { color: 9, hat: 0, skin: 0, hair: 0 }, a: e.a * (e.dead ? 0.8 : 1), ph: e.ph, asleep: e.asleep });
      if (e.beast && !e.mate && pr.role !== 'infected' && pr.alive) threat = Math.max(threat, 1 - dist(e, me) / 110); if (e.a > 0.5) { if (p) tags.push([e.x, e.y - (form === 1 ? 36 : 28), p.name + (e.asleep ? ' (away)' : ''), e.mate || (all && e.beast) ? '#ff8a7a' : e.dead ? '#a9c4ef' : '#fbf6e6', e.id]); else if (e.mate) tags.push([e.x, e.y - 34, 'Pack', '#ff8a7a']); }
    }
    if (!spec && !pr.boarded && !pr.hidden) people.push({ x: me.x, y: me.y, dir: me.dir, moving: me.moving, work: !!this.busy, form: ghost ? 2 : pr.beast ? 1 : 0, look: player(S.id)?.look || {}, ph: 0 });
    if (threat > 0.05 && (night || esc)) { this.beat -= dt; if (this.beat < 0) { sfx.heart(0.5 + threat * 0.5); this.beat = 1.15 - threat * 0.6; } }
    // light and mood
    let md = MOODS.day, sight = 0; const left = leftMs() / 1000; if (ph === P.DAY) md = mood('day', 'dusk', Math.max(0, Math.min(1, 1 - left / 20)) * 0.95); if (ph === P.DAY && this.sincePh < 5) md = mood('dawn', 'day', this.sincePh / 5); if (night) md = ghost ? MOODS.ghost : pr.beast ? MOODS.hunt : MOODS.night; if (esc) md = MOODS.storm; if (ghost && ph === P.DAY) md = mood('day', 'ghost', 0.75);
    const lights = []; if ((night || esc) && !ghost && !spec) { sight = esc ? SIGHT.escape : pr.beast ? SIGHT.beast : pr.role === 'scout' ? SIGHT.scout : SIGHT.night; lights.push({ x: me.x, y: me.y - 8, r: sight * 1.28 * (pr.hidden ? 0.62 : 1), c: pr.beast ? [255, 120, 130] : [255, 224, 180], a: pr.beast ? 1.1 : 1.45 }); }
    if (this.flare) { this.flare.t -= dt * 0.5; if (this.flare.t > 0) lights.push({ x: this.flare.x, y: this.flare.y, r: 170, c: [255, 110, 60], a: this.flare.t * 2.2 }); else this.flare = null; }
    if (esc && Math.random() < dt * 0.16) { st.bolt(); sfx.thunder(); }
    const fog = S.g.fx?.k === 'fog'; this.fog = lerp(this.fog || 0, fog ? (pr.role === 'infected' ? 0.45 : 1.25) : 0, 1 - Math.exp(-dt * 1.6)); if (fog && pr.role !== 'infected' && !ghost) md = mood('day', 'storm', 0.6);
    const look = dir || [0, 0]; this.lead = [lerp(this.lead?.[0] || 0, look[0] * 14, 0.05), lerp(this.lead?.[1] || 0, look[1] * 14, 0.05)]; st.look(me.x + this.lead[0], me.y - 8 + this.lead[1], dt, this.first); this.first = false;
    const spores = S.g.fx?.k === 'spores'; st.render(dt, { people, me: ghost || spec || pr.hidden ? null : me, mood: md, moodSpeed: this.sincePh < 3 ? 1.4 : 3, lights, fireflies: night, leaves: ph === P.DAY, rain: esc ? 1 : 0, boat: esc, fog: this.fog, eye: this.fog > 0.05 ? me : null, clear: SIGHT.fog, mistc: night ? undefined : [0.72, 0.78, 0.8], spores, wave: spores && pr.role !== 'infected' ? 0.9 : 0, dread: Math.max(0, threat) * 0.5 });
    this.hudMarks(g, tags, dt, ph, spec, ghost);
  }
  hudMarks(g, tags, dt, ph, spec, ghost) {
    const st = this.stage, m = st.world.map, me = this.me, pr = S.priv, night = ph === P.NIGHT; this.act = this.options();
    for (const [x, y, n, c, id] of tags) { this.label(g, x, y, n, c); if (id) this.bubble(g, id, x, y - 2, dt); } if (ph === P.DAY) this.bubble(g, S.id, me.x, me.y - 30, dt); this.emotes = this.emotes.filter((e) => e.t < 2.4);
    const aims = []; if (ph === P.ESCAPE) { if (pr.role !== 'infected') aims.push([m.boat, 'boat', '#7dff9a']); } else if (S.g.jam) aims.push([m.radio, 'static', '#ff6a5a']); else if (!spec && !pr.beast) for (const id of pr.tasks || []) { const s = m.stations.find((q) => q.id === id); if (s) aims.push([s, 'wrench', '#ffd36b']); }
    if (night && !ghost && pr.role !== 'infected' && !pr.hidden) for (const h of m.hides) if (dist(h, me) < 80) aims.push([h, 'hide', '#8fc655', true]);
    const W = st.W / st.dpr, H = st.H / st.dpr, bob = calm() ? 0 : Math.sin(st.t * 4) * 3, top = W < 641 ? 156 : 118, bot = 26;
    for (const [o, ic, c, soft] of aims) { const [x, y0] = st.toScreen(o.x, o.y - 26), y = y0 + bob, inside = x > 18 && x < W - 18 && y0 > top && y0 < H - bot; if (inside) { if (!soft) { g.fillStyle = '#14101fcc'; g.fillRect(x - 16, y - 32, 32, 32); g.fillStyle = c; g.fillRect(x - 16, y - 34, 32, 2); g.fillRect(x - 4, y, 8, 3); g.fillRect(x - 2, y + 3, 4, 3); g.imageSmoothingEnabled = false; g.drawImage(icon(ic, 2), x - 12, y - 28); } else { g.globalAlpha = 0.85; g.drawImage(icon(ic, 2), x - 12, y - 18); g.globalAlpha = 1; } } else if (!soft) { const cx = W / 2, cy = (top + H - bot) / 2, a = Math.atan2(y0 - cy, x - cx), kx = (W / 2 - 34) / Math.abs(Math.cos(a) || 1e-6), ky = ((H - top - bot) / 2 - 22) / Math.abs(Math.sin(a) || 1e-6), r = Math.min(kx, ky), ax = cx + Math.cos(a) * r, ay = cy + Math.sin(a) * r; g.fillStyle = '#14101fd9'; g.fillRect(ax - 18, ay - 18, 36, 36); g.strokeStyle = c; g.lineWidth = 2; g.strokeRect(ax - 17, ay - 17, 34, 34); g.imageSmoothingEnabled = false; g.drawImage(icon(ic, 2), ax - 12, ay - 12); g.save(); g.translate(ax + Math.cos(a) * 26, ay + Math.sin(a) * 26); g.rotate(a); g.fillStyle = c; g.beginPath(); g.moveTo(6, 0); g.lineTo(-4, -7); g.lineTo(-4, 7); g.fill(); g.restore(); } }
    if (pr.stun > performance.now() && pr.alive) this.label(g, me.x, me.y - 38, pr.beast ? 'Stunned' : '', '#5dffe0');
    const s = this.stick; if (s && matchMedia('(pointer: coarse)').matches) { g.fillStyle = 'rgba(20,16,31,.35)'; g.strokeStyle = 'rgba(251,246,230,.5)'; g.lineWidth = 3; g.beginPath(); g.arc(s.ox, s.oy, 52, 0, 7); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,211,107,.9)'; g.beginPath(); g.arc(s.x, s.y, 22, 0, 7); g.fill(); g.strokeStyle = '#1a1626'; g.stroke(); }
  }
  label(g, x, y, n, c) { const [a, b] = this.stage.toScreen(x, y); g.font = `${innerWidth >= 1100 && innerHeight >= 640 ? 21 : 17}px "Jersey 15", monospace`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = 'rgba(16,12,28,.9)'; g.strokeText(n, a, b); g.fillStyle = c; g.fillText(n, a, b); }
  bubble(g, id, x, y, dt) { const e = this.emotes.find((q) => q.id === id); if (!e) return; e.t += dt; const [a, b0] = this.stage.toScreen(x, y), k = Math.min(1, e.t * 7), s = 38 * (k < 1 ? k * 1.12 : 1), b = b0 - 20 - (calm() ? 0 : Math.sin(e.t * 5) * 2); g.globalAlpha = Math.min(1, (2.4 - e.t) * 4); g.fillStyle = '#1a1626'; g.fillRect(a - s / 2 - 3, b - s - 3, s + 6, s + 6); g.fillStyle = '#2b3760'; g.fillRect(a - s / 2, b - s, s, s); g.fillStyle = '#4a5a92'; g.fillRect(a - s / 2, b - s, s, 3); g.fillStyle = '#1a1626'; g.fillRect(a - 4, b + 3, 8, 4); g.imageSmoothingEnabled = false; g.drawImage(icon(e.e, 3), a - s * 0.4, b - s * 0.9, s * 0.8, s * 0.8); g.globalAlpha = 1; }
}

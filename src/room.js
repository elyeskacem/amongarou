// One Room is one game. It owns every decision: roles, bites, votes and wins.
// It knows nothing about sockets or hosts: give it `send(playerId, message)` and call
// `tick(now)` about 20 times a second. That keeps it testable and portable.

import {
  MIN_PLAYERS, MAX_PLAYERS, PHASE, TIME, PACE, LAST_NIGHT, SPEED, SIGHT, REACH, KILL_COOLDOWN, SEARCH_COOLDOWN, STUN, HIDE_MAX, HIDE_REST,
  TASK_MIN, TASKS_HELD, SABOTAGE, SABOTAGE_COOLDOWN, ROLES, SPECIALS, infectedFor, biteQuota, radioGoal, COLORS, EMOTES, cleanName, cleanLook,
} from '../public/shared/rules.js';
import { buildWorld, free, step, clearLine, placeName } from '../public/shared/world.js';
import { MAPS, mapById } from '../public/shared/maps/index.js';
import { think, botName, botLook, resetBrain, botMeeting, botSaw } from './bots.js';

const worlds = new Map();
export const worldFor = (id) => { if (!worlds.has(id)) worlds.set(id, buildWorld(mapById(id))); return worlds.get(id); };

const LOBBY_GRACE = 300000, HOST_GRACE = 25000, GAME_GRACE = 60000;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export class Room {
  constructor({ code, send, drop, random = Math.random, now = 0, onChange = () => {} }) {
    Object.assign(this, { code, send, drop: drop || (() => {}), random, now, onChange });
    this.players = new Map();
    this.nextId = 1;
    this.host = null;
    this.settings = { map: 'island', pace: 'normal', infected: 0, reveal: true, open: false, roles: Object.fromEntries(SPECIALS.map((r) => [r, true])) };
    this.phase = PHASE.LOBBY; this.phaseAt = now; this.phaseEnd = Infinity;
    this.chat = [];
    this.resetGame();
    this.lastSnap = 0; this.last = now;
  }
  resetGame() {
    this.day = 0; this.radio = 0; this.goal = 1; this.jam = false; this.effect = null; this.sabReady = 0; this.bites = 0; this.quota = 1;
    this.votes = new Map(); this.deaths = []; this.news = []; this.verdict = null; this.result = null; this.hideRest = new Map(); this.escapeStart = 0; this.skips = new Set();
  }

  // ---------- helpers ----------
  get world() { return worldFor(this.settings.map); }
  get list() { return [...this.players.values()]; }
  get playing() { return this.list.filter((p) => !p.spec); }
  get living() { return this.list.filter((p) => p.alive && !p.spec); }
  get beasts() { return this.living.filter((p) => p.role === 'infected'); }
  get healthy() { return this.living.filter((p) => p.role !== 'infected'); }
  get humans() { return this.list.filter((p) => !p.bot); }
  get online() { return this.humans.filter((p) => p.conn); }
  isNight() { return this.phase === PHASE.NIGHT; }
  roaming() { return this.phase === PHASE.DAY || this.phase === PHASE.NIGHT || this.phase === PHASE.ESCAPE; }
  secs(k) { return TIME[k] * 1000 * (['day', 'night', 'meeting'].includes(k) ? PACE[this.settings.pace] : 1); }
  pick(a) { return a[Math.floor(this.random() * a.length)]; }
  shuffle(a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  all(msg, except) { for (const p of this.list) if (p.conn && p.id !== except) this.send(p.id, msg); }
  near(x, y, r, msg) { for (const p of this.list) if (p.conn && (this.omniscient(p) || (!p.spec && Math.hypot(p.x - x, p.y - y) < r))) this.send(p.id, msg); }
  omniscient(p) { return !p.alive && !p.spec; }
  station(id) { return this.world.map.stations.find((s) => s.id === id); }

  // ---------- people coming and going ----------
  join({ name, look, token, newToken }) {
    const back = token && this.list.find((p) => p.token === token && !p.bot);
    if (back) {
      back.conn = true; back.lostAt = 0; back.asleep = false;
      if (name && this.phase === PHASE.LOBBY) back.name = this.uniqueName(name, back.id);
      this.welcome(back); return back;
    }
    const inLobby = this.phase === PHASE.LOBBY;
    if (this.list.filter((p) => inLobby || !p.bot).length >= MAX_PLAYERS + (inLobby ? 0 : 4)) {
      const bot = inLobby && this.list.find((p) => p.bot);
      if (!bot) return null;
      this.players.delete(bot.id);
    }
    const p = this.addPlayer({ name, look, token: newToken });
    p.conn = true;
    if (!inLobby) { p.spec = true; p.alive = false; }
    if (!this.host) this.host = p.id;
    this.welcome(p);
    if (inLobby) this.system(`${p.name} is here.`);
    return p;
  }
  addPlayer({ name, look, token, bot = false }) {
    const id = 'p' + this.nextId++;
    look = cleanLook(look); look.color = this.freeColor(look.color);
    const p = { id, token, bot, conn: bot, lostAt: 0, look, name: this.uniqueName(name, id), alive: true, spec: false, role: null, known: true, x: 0, y: 0, dir: 0, moving: false, stats: {}, said: 0, saidAt: 0 };
    this.blank(p); this.players.set(id, p); this.seat(p, this.players.size - 1);
    return p;
  }
  blank(p) {
    Object.assign(p, { alive: true, known: true, role: null, beast: false, hidden: null, hideAt: 0, busy: null, tasks: [], recent: [], usedDay: 0, shot: false, reads: [], shield: 0, biteAt: 0, searchAt: 0, turnAt: 0, stunUntil: 0, boarded: false, budget: 60, nid: null, dirty: true, stats: { repairs: 0, bites: 0, reads: 0, saves: 0, hides: 0, votes: 0, sabotages: 0 } });
  }
  seat(p, i) { const s = this.world.map.spawns[i % this.world.map.spawns.length]; p.x = s[0]; p.y = s[1]; p.dir = s[0] < this.world.map.fire.x ? 1 : 3; p.moving = false; }
  uniqueName(name, id) {
    const base = cleanName(name) || 'Passenger'; let n = base, k = 2;
    while (this.list.some((p) => p.id !== id && p.name.toLowerCase() === n.toLowerCase())) n = base.slice(0, 10) + ' ' + k++;
    return n;
  }
  freeColor(want, id) {
    const used = new Set(this.list.filter((p) => p.id !== id && !p.spec).map((p) => p.look.color));
    if (!used.has(want)) return want;
    for (let i = 0; i < COLORS.length; i++) if (!used.has(i)) return i;
    return want;
  }
  welcome(p) {
    this.send(p.id, { t: 'welcome', id: p.id, token: p.token, code: this.code });
    this.pushRoom(); this.pushState(p); p.dirty = true; this.pushMe(p);
    this.send(p.id, { t: 'pos', x: p.x, y: p.y });
    this.send(p.id, { t: 'log', chat: this.chat.filter((c) => !c.ghost || this.omniscient(p)).slice(-40) });
    if (this.phase === PHASE.MEETING || this.phase === PHASE.VERDICT) this.send(p.id, { t: 'meet', ...this.meetingInfo() });
    if (this.phase === PHASE.VERDICT) this.send(p.id, { t: 'verdict', ...this.verdict });
    if (this.phase === PHASE.END) this.send(p.id, { t: 'end', ...this.result });
  }
  lost(id) {
    const p = this.players.get(id); if (!p) return;
    p.conn = false; p.lostAt = this.now; p.moving = false; this.pushRoom();
  }
  leave(id) {
    const p = this.players.get(id); if (!p) return;
    if (this.phase !== PHASE.LOBBY && this.phase !== PHASE.END && !p.spec && p.alive) { p.conn = false; p.token = null; p.lostAt = -Infinity; this.vanish(p); }
    else if (this.phase === PHASE.LOBBY || p.spec || this.phase === PHASE.END) this.players.delete(id);
    else { p.conn = false; p.token = null; }
    if (this.phase === PHASE.LOBBY) this.system(`${p.name} left.`);
    this.moveHost(true); this.pushRoom();
  }
  moveHost(force) {
    const h = this.players.get(this.host);
    if (h && !h.bot && h.token && (h.conn || (!force && this.now - h.lostAt < HOST_GRACE))) return;
    const next = this.online.find((p) => p.id !== this.host) || (h && !h.bot && h.token ? h : null);
    if (next && next.id !== this.host) { this.host = next.id; if (this.phase === PHASE.LOBBY) this.system(`${next.name} is now the host.`); this.pushRoom(); }
    if (!next) this.host = null;
  }
  vanish(p) {
    if (!p.alive || p.spec) return;
    this.kill(p, 'vanished'); this.system(`${p.name} vanished.`); p.known = false; this.pushRoom();
    if (this.phase === PHASE.MEETING) this.checkVotes();
    if (!this.checkWin() && this.phase === PHASE.ESCAPE) this.checkBoat();
  }

  // ---------- what clients are told ----------
  pushRoom() {
    const over = this.phase === PHASE.END;
    this.all({
      t: 'room', code: this.code, host: this.host, settings: this.settings,
      players: this.list.map((p) => ({ id: p.id, name: p.name, look: p.look, bot: p.bot, conn: p.conn, spec: p.spec, alive: p.known, role: over || (p.shown && !p.spec) ? p.role : undefined })),
    });
    this.onChange();
  }
  pushState(only) {
    const m = {
      t: 'g', ph: this.phase, left: this.phaseEnd === Infinity ? -1 : Math.max(0, Math.round(this.phaseEnd - this.now)), total: this.phaseEnd === Infinity ? -1 : Math.round(this.phaseEnd - this.phaseAt),
      day: this.day, radio: Math.round(this.radio * 10) / 10, goal: this.goal, jam: this.jam, fx: this.effect && { k: this.effect.k, left: Math.max(0, Math.round(this.effect.end - this.now)) },
    };
    if (only) this.send(only.id, m); else this.all(m);
  }
  pushMe(p) {
    p.dirty = false; if (!p.conn || p.bot) return;
    const left = (t) => Math.max(0, Math.round(t - this.now)), inf = p.role === 'infected';
    this.send(p.id, {
      t: 'me', role: p.role, alive: p.alive, spec: p.spec, tasks: p.tasks, beast: p.beast, hidden: p.hidden, breath: p.hidden ? left(p.hideAt + HIDE_MAX * 1000) : 0,
      used: p.usedDay === this.day && this.day > 0, shot: p.shot, reads: p.reads, stun: left(p.stunUntil), boarded: p.boarded,
      ...(inf ? { mates: this.playing.filter((q) => q.role === 'infected' && q.id !== p.id).map((q) => q.id), bite: left(p.biteAt), search: left(p.searchAt), sab: left(this.sabReady), turn: left(p.turnAt), prey: this.phase === PHASE.ESCAPE ? 9 : Math.max(0, this.quota - this.bites) } : {}),
    });
  }
  sight(p) {
    if (this.omniscient(p)) return 1e9;
    if (this.phase === PHASE.ESCAPE) return SIGHT.escape;
    if (this.isNight()) return p.beast ? SIGHT.beast : p.role === 'scout' ? SIGHT.scout : SIGHT.night;
    return this.effect?.k === 'fog' && p.role !== 'infected' ? SIGHT.fog : SIGHT.day;
  }
  snapshot() {
    const night = this.isNight(), people = this.playing;
    for (const v of this.list) {
      if (!v.conn || v.bot) continue;
      if (v.spec && night) { this.send(v.id, { t: 's', p: [] }); continue; }
      const r = (v.spec ? SIGHT.day : this.sight(v)) + 14, all = this.omniscient(v), out = [];
      for (const p of people) {
        if (p === v || p.boarded || (!p.alive && !all) || (p.hidden && !all)) continue;
        if (Math.abs(p.x - v.x) > r || Math.abs(p.y - v.y) > r || dist(p, v) > r) continue;
        const flags = (p.moving ? 1 : 0) | (p.busy ? 2 : 0) | (p.beast ? 4 : 0) | (p.alive ? 0 : 8) | (v.role === 'infected' && p.role === 'infected' ? 16 : 0) | (p.asleep ? 32 : 0) | (p.hidden ? 64 : 0) | (p.stunUntil > this.now ? 128 : 0);
        out.push([night && !all ? p.nid : p.id, Math.round(p.x), Math.round(p.y), p.dir, flags]);
      }
      this.send(v.id, { t: 's', p: out });
    }
  }
  system(m) { this.say({ sys: true, m }); }
  say(c) { this.chat.push(c); if (this.chat.length > 120) this.chat.shift(); for (const p of this.list) if (p.conn && !p.bot && (!c.ghost || this.omniscient(p))) this.send(p.id, { t: 'chat', ...c }); }

  // ---------- phases ----------
  go(ph, secs) {
    this.phase = ph; this.phaseAt = this.now; this.phaseEnd = secs ? this.now + secs : Infinity; this.skips.clear();
    for (const p of this.list) { p.dirty = true; p.busy = null; p.moving = false; }
    this.pushState(); this.onChange();
  }
  start() {
    if (this.phase !== PHASE.LOBBY || this.list.length < MIN_PLAYERS) return false;
    this.resetGame();
    const seats = this.shuffle(this.list);
    seats.forEach((p, i) => { this.blank(p); p.spec = false; p.shown = false; this.seat(p, i); });
    this.deal(seats);
    this.chat = [];
    this.pushRoom();
    this.go(PHASE.INTRO, this.secs('intro') * (this.settings.map === 'island' ? 1 : 0.72));
    for (const p of this.list) { this.send(p.id, { t: 'pos', x: p.x, y: p.y }); if (p.bot) resetBrain(this, p); }
    return true;
  }
  deal(seats) {
    const n = seats.length, max = Math.max(1, Math.floor((n - 1) / 3));
    const bad = this.settings.infected ? Math.min(this.settings.infected, max) : infectedFor(n);
    const deck = Array(bad).fill('infected');
    const extras = SPECIALS.filter((r) => this.settings.roles[r] && n >= ROLES[r].min);
    for (const r of extras) if (deck.length < n - 1) deck.push(r);
    while (deck.length < n) deck.push('survivor');
    const roles = this.shuffle(deck);
    this.shuffle(seats).forEach((p, i) => { p.role = roles[i]; });
    this.goal = radioGoal(n, bad);
  }
  dawnOfDay() {
    this.day++;
    this.deaths = []; this.news = [];
    this.sabReady = this.now + 12000;
    for (const p of this.playing) { p.shield = p.shield && p.shield >= this.day ? p.shield : 0; this.refill(p); }
    this.playing.forEach((p, i) => { this.seat(p, i); this.send(p.id, { t: 'pos', x: p.x, y: p.y }); });
    this.go(PHASE.DAY, this.secs('day'));
  }
  nightfall() {
    if (this.day > LAST_NIGHT) return this.finish('beast', 'time');
    this.effect = null; this.bites = 0; this.quota = biteQuota(this.beasts.length, this.day);
    const ids = this.shuffle(this.playing.map((_, i) => 'n' + (this.day * 100 + i)));
    this.playing.forEach((p, i) => { p.nid = ids[i]; p.biteAt = this.now + (TIME.nightGrace + 3) * 1000; p.turnAt = this.now + TIME.nightGrace * 1000; });
    this.go(PHASE.NIGHT, this.secs('night'));
    for (const p of this.list) if (p.bot) p.brain.plan = null;
  }
  gather() {
    for (const p of this.playing) { p.beast = false; p.hidden = null; p.known = p.alive; if (!p.alive && this.settings.reveal) p.shown = true; }
    this.effect = null; this.votes.clear(); this.skips.clear();
    this.playing.forEach((p, i) => { this.seat(p, i); this.send(p.id, { t: 'pos', x: p.x, y: p.y }); });
    this.pushRoom();
    this.go(PHASE.MEETING, this.secs('meeting'));
    this.all({ t: 'meet', ...this.meetingInfo() });
    if (!this.deaths.length) this.system('Everyone made it through the night.');
    for (const d of this.deaths) this.system(`${this.players.get(d.id)?.name ?? 'Someone'} was found near ${d.place}.`);
    for (const p of this.living) if (p.bot) botMeeting(this, p);
  }
  meetingInfo() {
    return { day: this.day, dead: this.deaths.map((d) => ({ id: d.id, place: d.place, how: d.how, role: this.settings.reveal ? this.players.get(d.id)?.role : undefined })), saved: this.news.includes('saved'), voted: [...this.votes.keys()] };
  }
  checkVotes() {
    const voters = this.living.filter((p) => p.conn || p.bot);
    if (this.phase === PHASE.MEETING && voters.length && voters.every((p) => this.votes.has(p.id))) this.phaseEnd = Math.min(this.phaseEnd, this.now + 900);
  }
  count() {
    const tally = new Map();
    for (const [, v] of this.votes) tally.set(v, (tally.get(v) || 0) + 1);
    const ranked = [...tally].filter(([v]) => v !== 'skip').sort((a, b) => b[1] - a[1]);
    let out = null;
    if (ranked.length && ranked[0][1] > (ranked[1]?.[1] || 0) && ranked[0][1] > (tally.get('skip') || 0)) out = this.players.get(ranked[0][0]);
    const tie = !out && ranked.length > 0 && ranked[0][1] >= (tally.get('skip') || 0);
    if (out) { this.kill(out, 'voted'); out.known = false; if (this.settings.reveal) out.shown = true; }
    this.verdict = { out: out?.id ?? null, role: out && this.settings.reveal ? out.role : undefined, tie, votes: [...this.votes] };
    this.go(PHASE.VERDICT, this.secs('verdict'));
    this.pushRoom();
    this.all({ t: 'verdict', ...this.verdict });
  }
  afterVerdict() {
    const out = this.verdict?.out && this.players.get(this.verdict.out);
    if (out?.role === 'castaway') return this.finish('castaway', 'voted', out.id);
    if (!this.checkWin()) this.dawnOfDay();
  }
  signal() {
    this.effect = null; this.jam = false;
    for (const p of this.playing) { p.beast = false; p.hidden = null; }
    this.go(PHASE.SIGNAL, this.secs('signal'));
  }
  boatArrives() {
    this.escapeStart = this.healthy.length;
    for (const p of this.beasts) { p.beast = true; p.stunUntil = this.now + 5000; p.biteAt = this.now + 6000; }
    this.go(PHASE.ESCAPE, this.secs('escape'));
    for (const p of this.list) if (p.bot) p.brain.plan = null;
  }
  checkBoat(force) {
    if (this.phase !== PHASE.ESCAPE) return;
    const waiting = this.healthy.filter((p) => !p.boarded), safe = this.healthy.length - waiting.length;
    if (!force && waiting.length) return;
    const need = Math.ceil(this.escapeStart / 2);
    this.finish(safe >= need && safe > 0 ? 'crew' : 'beast', 'boat', null, { safe, of: this.escapeStart });
  }
  checkWin() {
    if (this.phase === PHASE.END || this.phase === PHASE.LOBBY || this.phase === PHASE.ESCAPE) return this.phase === PHASE.END;
    const b = this.beasts.length, h = this.healthy.length;
    if (!b) return this.finish('crew', 'purged'), true;
    if (b >= h) return this.finish('beast', 'numbers'), true;
    return false;
  }
  finish(winner, why, solo = null, extra = {}) {
    if (this.phase === PHASE.END) return;
    const best = (k) => { const t = this.playing.filter((p) => p.stats[k] > 0).sort((a, b) => b.stats[k] - a.stats[k])[0]; return t && { id: t.id, n: t.stats[k] }; };
    this.result = { winner, why, solo, ...extra, day: this.day, radio: Math.min(1, this.radio / this.goal), roles: Object.fromEntries(this.playing.map((p) => [p.id, p.role])), awards: { repairs: best('repairs'), bites: best('bites'), hides: best('hides'), saves: best('saves'), sabotages: best('sabotages') } };
    for (const p of this.playing) { p.beast = false; p.hidden = null; p.shown = true; p.known = p.alive; }
    this.go(PHASE.END);
    this.pushRoom();
    this.all({ t: 'end', ...this.result });
  }
  toLobby() {
    for (const p of this.list) if (!p.bot && !p.conn && (!p.token || this.now - p.lostAt > HOST_GRACE)) this.players.delete(p.id);
    while (this.players.size > MAX_PLAYERS) { const b = this.list.find((p) => p.bot) || this.list[this.list.length - 1]; this.players.delete(b.id); if (!b.bot) this.drop(b.id, 'full'); }
    this.resetGame(); this.chat = [];
    this.list.forEach((p, i) => { this.blank(p); p.spec = false; p.shown = false; const c = p.look.color; p.look.color = this.freeColor(c, p.id); this.seat(p, i); });
    this.go(PHASE.LOBBY); this.moveHost(); this.pushRoom();
  }

  // ---------- things that happen on the island ----------
  refill(p) {
    if (p.spec) return;
    const all = this.world.map.stations.map((s) => s.id);
    while (p.tasks.length < TASKS_HELD) {
      let pool = all.filter((s) => !p.tasks.includes(s) && !p.recent.includes(s));
      if (!pool.length) { p.recent = []; continue; }
      const s = this.pick(pool); p.tasks.push(s); p.recent.push(s); if (p.recent.length > 5) p.recent.shift();
    }
    p.dirty = true;
  }
  kill(p, how) {
    if (!p.alive) return;
    p.alive = false; p.beast = false; p.hidden = null; p.busy = null; p.dirty = true;
    const place = placeName(this.world.map, p.x, p.y);
    if (how !== 'voted') this.deaths.push({ id: p.id, place, how });
    this.send(p.id, { t: 'died', how });
  }
  bite(b, target) {
    b.biteAt = this.now + KILL_COOLDOWN * 1000; b.dirty = true;
    if (target.shield) {
      target.shield = 0; b.stunUntil = this.now + STUN * 1000; this.news.push('saved');
      for (const d of this.playing) if (d.role === 'doctor') { d.stats.saves++; this.send(d.id, { t: 'note', m: 'Your medicine just saved a life.', good: true }); }
      this.send(target.id, { t: 'note', m: 'The medicine held. Run!', good: true });
      this.near(b.x, b.y, 260, { t: 'ev', k: 'saved', x: Math.round(target.x), y: Math.round(target.y) });
      return;
    }
    this.near(target.x, target.y, 260, { t: 'ev', k: 'bite', x: Math.round(target.x), y: Math.round(target.y) });
    b.stats.bites++; this.kill(target, 'bitten');
    for (const w of this.living) if (w.bot && w !== b) botSaw(this, w, b, 'bite');
    if (this.isNight()) {
      this.bites++;
      for (const q of this.beasts) q.dirty = true;
      if (!this.checkWin() && this.bites >= this.quota) { this.phaseEnd = Math.min(this.phaseEnd, this.now + TIME.packFed * 1000); this.pushState(); for (const q of this.beasts) this.send(q.id, { t: 'note', m: 'The pack has fed. Get back to human form.' }); }
    } else this.checkBoat();
  }
  repair(p, amount) {
    if (p.role === 'infected' && p.alive) return;
    const by = amount * (p.role === 'mechanic' ? 2 : 1) * (this.isNight() ? 2 : 1) * (p.alive ? 1 : 0.5);
    this.radio = Math.min(this.goal, this.radio + by); p.stats.repairs++;
    if (this.radio >= this.goal - 0.01 && (this.phase === PHASE.DAY || this.isNight())) this.signal(); else this.pushState();
  }

  // ---------- messages from players ----------
  message(id, m) {
    const p = this.players.get(id); if (!p || !m || typeof m !== 'object') return;
    const host = id === this.host, lobby = this.phase === PHASE.LOBBY;
    switch (m.t) {
      case 'mv': return this.move(p, m);
      case 'ping': return this.send(id, { t: 'pong', n: m.n });
      case 'chat': return this.chatFrom(p, m.m);
      case 'emote': if (EMOTES.includes(m.e) && !p.spec && p.alive && !this.isNight() && this.now - (p.emoteAt || 0) > 900) { p.emoteAt = this.now; const msg = { t: 'emote', id, e: m.e }; if (this.phase === PHASE.DAY) this.near(p.x, p.y, SIGHT.day, msg); else this.all(msg); } return;
      case 'look': if (lobby) { const l = cleanLook(m.look); l.color = this.freeColor(l.color, id); p.look = l; if (m.name) p.name = this.uniqueName(m.name, id); this.pushRoom(); } return;
      case 'set': if (lobby && host) this.configure(m); return;
      case 'bot': if (lobby && host) { if (m.n > 0) this.addBot(); else { const b = this.list.filter((q) => q.bot).pop(); if (b) this.players.delete(b.id); } this.pushRoom(); } return;
      case 'kick': if (lobby && host && m.p !== id && this.players.has(m.p)) { const q = this.players.get(m.p); this.players.delete(m.p); if (!q.bot) this.drop(q.id, 'kicked'); this.system(`${q.name} was removed.`); this.pushRoom(); } return;
      case 'start': if (lobby && host && !this.start()) this.send(id, { t: 'note', m: `You need at least ${MIN_PLAYERS} passengers.` }); return;
      case 'again': if (host && this.phase === PHASE.END) this.toLobby(); return;
      case 'skip': if (this.phase === PHASE.INTRO || this.phase === PHASE.ROLE) { this.skips.add(id); if (this.online.filter((q) => !q.spec).every((q) => this.skips.has(q.id))) this.phaseEnd = this.now; } return;
      case 'vote': return this.vote(p, m.p);
      case 'leave': return this.leave(id);
      case 'act': return this.act(p, m);
    }
  }
  configure(m) {
    const s = this.settings;
    if (Object.hasOwn(MAPS, m.map) && m.map !== s.map) { s.map = m.map; this.list.forEach((p, i) => this.seat(p, i)); }
    if (Object.hasOwn(PACE, m.pace)) s.pace = m.pace;
    if ([0, 1, 2, 3].includes(m.infected)) s.infected = m.infected;
    if (typeof m.reveal === 'boolean') s.reveal = m.reveal;
    if (typeof m.open === 'boolean') s.open = m.open;
    if (m.roles) for (const r of SPECIALS) if (typeof m.roles[r] === 'boolean') s.roles[r] = m.roles[r];
    this.pushRoom();
  }
  addBot() {
    if (this.players.size >= MAX_PLAYERS) return null;
    const b = this.addPlayer({ name: botName(this), look: botLook(this), bot: true });
    resetBrain(this, b); return b;
  }
  chatFrom(p, text) {
    text = String(text ?? '').replace(/[\u0000-\u001f\u200b-\u200f\u2028-\u202e]/g, ' ').trim().slice(0, 120);
    if (!text || p.spec) return;
    if (this.now - p.saidAt > 6000) p.said = 0;
    if (++p.said > 5) return this.send(p.id, { t: 'note', m: 'Slow down a little.' });
    p.saidAt = this.now;
    if (!p.alive && this.phase !== PHASE.END) return this.say({ id: p.id, m: text, ghost: true });
    if ([PHASE.LOBBY, PHASE.MEETING, PHASE.VERDICT, PHASE.END].includes(this.phase)) this.say({ id: p.id, m: text });
  }
  vote(p, target) {
    if (this.phase !== PHASE.MEETING || !p.alive || p.spec || this.votes.has(p.id)) return;
    if (target !== 'skip') { const q = this.players.get(target); if (!q || !q.alive || q.spec) return; }
    this.votes.set(p.id, target); p.stats.votes++;
    this.all({ t: 'voted', id: p.id }); this.checkVotes();
  }
  move(p, m) {
    if (p.bot || p.spec && this.phase === PHASE.LOBBY) return;
    const x = +m.x, y = +m.y; if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const back = () => this.send(p.id, { t: 'pos', x: p.x, y: p.y });
    if (!this.roaming() || p.boarded || (p.alive && (p.hidden || p.stunUntil > this.now + 150))) return back();
    const ghost = !p.alive, d = Math.hypot(x - p.x, y - p.y);
    if (d > p.budget + 6) return back();
    if (!ghost && (!free(this.world, x, y) || (d > 14 && !clearLine(this.world, p.x, p.y, x, y)))) return back();
    if (ghost && (x < 0 || y < 0 || x > this.world.w || y > this.world.h)) return back();
    p.budget -= d; p.x = x; p.y = y; p.dir = [0, 1, 2, 3].includes(m.d) ? m.d : 0; p.moving = !!m.m;
    if (d > 2 && p.busy) p.busy = null;
  }
  speed(p) {
    if (!p.alive) return SPEED.ghost;
    if (p.beast) return SPEED.beast;
    return SPEED.human * (this.effect?.k === 'spores' && p.role !== 'infected' ? SPEED.spores : 1);
  }
  act(p, m) {
    if (!this.roaming() || p.spec || p.boarded) return;
    const inf = p.role === 'infected', day = this.phase === PHASE.DAY, night = this.isNight(), escape = this.phase === PHASE.ESCAPE;
    const stunned = p.stunUntil > this.now, map = this.world.map;
    switch (m.a) {
      case 'task': {
        const s = m.id === 'radio' ? map.radio : this.station(m.id);
        if (!s || escape || p.beast || p.hidden || dist(s, p) > REACH.use + 10) return;
        if (m.id === 'radio' ? !this.jam : !p.tasks.includes(m.id)) return;
        if (m.id !== 'radio' && this.jam) return this.send(p.id, { t: 'note', m: 'The radio is jammed. Clear it first.' });
        p.busy = { id: m.id, at: this.now }; return;
      }
      case 'stop': p.busy = null; return;
      case 'done': {
        const b = p.busy; if (!b || b.id !== m.id || this.now - b.at < TASK_MIN * 1000) return;
        p.busy = null;
        if (b.id === 'radio') return this.clearJam(p);
        if (!p.tasks.includes(b.id) || this.jam) return;
        p.tasks = p.tasks.filter((t) => t !== b.id); this.refill(p); this.send(p.id, { t: 'fixed', id: b.id }); this.repair(p, 1); return;
      }
      case 'clear': if (p.role === 'mechanic' && p.alive && this.jam) this.clearJam(p); return;
      case 'hide': {
        if (!p.alive || !night || p.beast) return;
        if (p.hidden) return this.unhide(p);
        const h = map.hides.find((q) => q.id === m.id);
        if (!h || dist(h, p) > REACH.use + 8) return;
        if (this.living.some((q) => q.hidden === h.id)) return this.send(p.id, { t: 'note', m: 'Someone is already in there.' });
        if ((this.hideRest.get(h.id) || 0) > this.now) return this.send(p.id, { t: 'note', m: 'Too soon. Find another spot.' });
        p.hidden = h.id; p.hideAt = this.now; p.x = h.x; p.y = h.y + 4; p.moving = false; p.busy = null; p.dirty = true; p.stats.hides++;
        this.near(h.x, h.y, this.omniscient(p) ? 0 : 130, { t: 'ev', k: 'rustle', x: h.x, y: h.y }); return;
      }
      case 'turn': {
        if (!p.alive || !inf || !night || p.hidden || p.turnAt > this.now || stunned) return;
        p.beast = !p.beast; p.turnAt = this.now + 2500; p.stunUntil = this.now + 500; p.dirty = true; p.busy = null;
        if (p.beast) { p.biteAt = Math.max(p.biteAt, this.now + 1500); for (const w of this.living) if (w.bot && w !== p) botSaw(this, w, p, 'turn'); }
        this.near(p.x, p.y, 200, { t: 'ev', k: 'turn', x: Math.round(p.x), y: Math.round(p.y) }); return;
      }
      case 'bite': {
        if (!p.alive || !p.beast || stunned || p.biteAt > this.now || (night && this.bites >= this.quota)) return;
        const t = this.closest(p, REACH.bite + 10, (q) => q.role !== 'infected' && !q.hidden && !q.boarded);
        if (t) this.bite(p, t); return;
      }
      case 'search': {
        if (!p.alive || !p.beast || stunned || p.searchAt > this.now) return;
        const h = map.hides.find((q) => q.id === m.id); if (!h || dist(h, p) > REACH.use + 8) return;
        p.searchAt = this.now + SEARCH_COOLDOWN * 1000; p.dirty = true;
        this.near(h.x, h.y, 200, { t: 'ev', k: 'rustle', x: h.x, y: h.y });
        const t = this.healthy.find((q) => q.hidden === h.id);
        if (!t) return this.send(p.id, { t: 'note', m: 'Nobody in here.' });
        if (this.bites < this.quota) { t.hidden = null; this.bite(p, t); } return;
      }
      case 'role': return this.useRole(p, day, night, escape);
      case 'sab': {
        const s = Object.hasOwn(SABOTAGE, m.k) && SABOTAGE[m.k]; if (!s || !inf || !p.alive || !day || this.sabReady > this.now) return;
        this.sabReady = this.now + SABOTAGE_COOLDOWN * 1000; p.stats.sabotages++;
        if (m.k === 'static') { if (this.jam) return; this.jam = true; for (const q of this.playing) q.busy = null; } else this.effect = { k: m.k, end: this.now + s.secs * 1000 };
        for (const q of this.beasts) q.dirty = true;
        this.all({ t: 'ev', k: 'sab', s: m.k }); this.pushState(); return;
      }
    }
  }
  clearJam(p) { if (!this.jam) return; this.jam = false; this.all({ t: 'ev', k: 'clear' }); this.pushState(); }
  unhide(p) {
    const h = p.hidden; if (!h) return;
    p.hidden = null; p.dirty = true; this.hideRest.set(h, this.now + HIDE_REST * 1000);
    const s = this.world.map.hides.find((q) => q.id === h); [p.x, p.y] = this.openSpot(s.x, s.y + 10);
    this.send(p.id, { t: 'pos', x: p.x, y: p.y });
  }
  openSpot(x, y) { for (let r = 0; r < 40; r += 4) for (let a = 0; a < 8; a++) { const nx = x + [0, 1, -1, 0, 1, -1, 1, -1][a] * r, ny = y + [1, 0, 0, -1, 1, 1, -1, -1][a] * r; if (free(this.world, nx, ny)) return [nx, ny]; } return [x, y]; }
  closest(p, r, ok) { let best = null, bd = r; for (const q of this.living) if (q !== p && ok(q)) { const d = dist(p, q); if (d <= bd) { bd = d; best = q; } } return best; }
  useRole(p, day, night, escape) {
    if (!p.alive || p.hidden) return;
    if (p.role === 'seer' && day && p.usedDay !== this.day) {
      const t = this.closest(p, REACH.person + 8, () => true); if (!t) return this.send(p.id, { t: 'note', m: 'Stand next to someone first.' });
      p.usedDay = this.day; p.dirty = true; p.stats.reads++; const inf = t.role === 'infected'; p.reads.push({ id: t.id, inf });
      return this.send(p.id, { t: 'read', id: t.id, inf });
    }
    if (p.role === 'doctor' && day && p.usedDay !== this.day) {
      const t = this.closest(p, REACH.person + 8, () => true) || p; p.usedDay = this.day; p.dirty = true; t.shield = this.day + 0.5;
      return this.send(p.id, { t: 'note', m: t === p ? 'You took the medicine. You are safe tonight.' : `${t.name} is protected tonight.`, good: true });
    }
    if (p.role === 'hunter' && (night || escape) && !p.shot) {
      const t = this.closest(p, REACH.shot, (q) => !q.hidden && !q.boarded && clearLine(this.world, p.x, p.y, q.x, q.y)); if (!t) return this.send(p.id, { t: 'note', m: 'Nobody in range.' });
      p.shot = true; p.dirty = true;
      this.all({ t: 'ev', k: 'shot', x: Math.round(p.x), y: Math.round(p.y), tx: Math.round(t.x), ty: Math.round(t.y) });
      if (t.role === 'infected') { this.kill(t, 'shot'); this.send(p.id, { t: 'note', m: 'Direct hit. That was a beast.', good: true }); } else { this.kill(p, 'guilt'); }
      if (!this.checkWin()) this.checkBoat();
    }
  }

  // ---------- time ----------
  tick(now) {
    const dt = Math.min(0.25, Math.max(0, (now - this.last) / 1000)); this.last = now; this.now = now;
    this.housekeeping();
    if (this.roaming()) {
      for (const p of this.playing) {
        const s = this.speed(p) * 1.18; p.budget = Math.min(s * 0.7, p.budget + s * dt);
        if (p.hidden && now - p.hideAt > HIDE_MAX * 1000) { this.unhide(p); this.send(p.id, { t: 'note', m: 'You ran out of breath.' }); }
      }
      for (const p of this.playing) { if (!this.roaming()) break; if (p.bot) think(this, p, dt); }
      if (this.phase === PHASE.ESCAPE) {
        const b = this.world.map.boat; let any = false;
        for (const p of this.healthy) if (!p.boarded && dist(p, b) < REACH.board) { p.boarded = true; p.dirty = true; any = true; this.all({ t: 'ev', k: 'board', id: p.id, n: this.healthy.filter((q) => q.boarded).length, of: this.escapeStart }); }
        if (any) this.checkBoat();
      }
    } else for (const p of this.living) if (p.bot) think(this, p, dt);
    if (this.effect && now > this.effect.end) { this.effect = null; this.pushState(); }
    if (now >= this.phaseEnd) this.advance();
    if (now - this.lastSnap >= 95 && this.roaming()) { this.lastSnap = now; this.snapshot(); }
    for (const p of this.list) if (p.dirty) this.pushMe(p);
  }
  advance() {
    switch (this.phase) {
      case PHASE.INTRO: return this.go(PHASE.ROLE, this.secs('role'));
      case PHASE.ROLE: return this.dawnOfDay();
      case PHASE.DAY: return this.nightfall();
      case PHASE.NIGHT: return this.gather();
      case PHASE.MEETING: return this.count();
      case PHASE.VERDICT: return this.afterVerdict();
      case PHASE.SIGNAL: return this.boatArrives();
      case PHASE.ESCAPE: return this.checkBoat(true);
    }
  }
  housekeeping() {
    const lobby = this.phase === PHASE.LOBBY;
    for (const p of this.humans) {
      if (p.conn) continue;
      const gone = this.now - p.lostAt;
      if (lobby && gone > LOBBY_GRACE) { this.leave(p.id); continue; }
      if (!lobby && !p.asleep && gone > 1500 && p.alive) { p.asleep = true; }
      if (!lobby && this.phase !== PHASE.END && gone > GAME_GRACE && p.alive && !p.spec) this.vanish(p);
    }
    this.moveHost();
  }
}

// Bots fill empty seats. They only act on what a player in their place could know.
import { PHASE, SPEED, REACH, HATS, SKINS, HAIRS, COLORS } from '../public/shared/rules.js';
import { step, clearLine, distanceField, placeName, CELL } from '../public/shared/world.js';

const NAMES = ['Milo', 'Inès', 'Otis', 'Yara', 'Bruno', 'Lina', 'Théo', 'Nour', 'Gus', 'Selma', 'Felix', 'Amira', 'Hugo', 'Maya', 'Rami', 'Zoé'];
export const botName = (room) => { const used = new Set(room.list.map((p) => p.name)); return room.pick(NAMES.filter((n) => !used.has(n))) || 'Drifter'; };
export const botLook = (room) => { const r = (n) => Math.floor(room.random() * n); return { color: r(COLORS.length), hat: r(HATS.length), skin: r(SKINS.length), hair: r(HAIRS.length) }; };
export function resetBrain(room, b) { b.brain = { plan: null, sus: new Map(), sure: new Map(), lines: [], voteAt: 0, wait: 0, field: null, goal: null, dusk: null }; }

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const bump = (b, id, n) => b.brain.sus.set(id, (b.brain.sus.get(id) || 0) + n);

// A bot that is close enough may recognise who just turned.
export function botSaw(room, w, culprit, what) {
  if (w.role === 'infected' || w.hidden || dist(w, culprit) > (w.role === 'scout' ? 118 : 66)) return;
  const early = room.now - room.phaseAt < 14000;
  if (what === 'turn' && early && room.random() < 0.6) w.brain.sure.set(culprit.id, 'turn'); else bump(w, culprit.id, 0.6 * room.random());
}

function fieldTo(room, x, y, keep) {
  const w = room.world, key = `${Math.round(x / 8)},${Math.round(y / 8)}`;
  if (w.fields.has(key)) return w.fields.get(key);
  const f = distanceField(w, x, y); if (keep) w.fields.set(key, f); return f;
}
function walk(room, b, f, dt) {
  const w = room.world, { cols } = w, k = (x, y) => Math.floor(y / CELL) * cols + Math.floor(x / CELL);
  let i = Math.floor(b.x / CELL), j = Math.floor(b.y / CELL), cur = f[k(b.x, b.y)], tx = b.x, ty = b.y;
  if (cur === 65535) { for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) if (f[(j + c) * cols + i + a] < cur) { cur = f[(j + c) * cols + i + a]; tx = (i + a) * CELL + 4; ty = (j + c) * CELL + 4; } }
  else for (let n = 0; n < 7; n++) {
    let best = cur, bi = i, bj = j;
    for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const v = f[(j + c) * cols + i + a]; if (v < best) { best = v; bi = i + a; bj = j + c; } }
    if (best >= cur) break; i = bi; j = bj; cur = best;
    const nx = i * CELL + 4, ny = j * CELL + 4; if (n === 0 || clearLine(w, b.x, b.y, nx, ny)) { tx = nx; ty = ny; } else break;
  }
  toward(room, b, tx, ty, dt);
}
function toward(room, b, tx, ty, dt) {
  const dx = tx - b.x, dy = ty - b.y, d = Math.hypot(dx, dy); if (d < 1) { b.moving = false; return; }
  const s = Math.min(d, room.speed(b) * (b.brain.pace || 0.94) * dt), ox = b.x, oy = b.y;
  [b.x, b.y] = step(room.world, b.x, b.y, (dx / d) * s, (dy / d) * s, !b.alive);
  b.dir = Math.abs(dx) > Math.abs(dy) * 0.8 ? (dx > 0 ? 1 : 3) : dy > 0 ? 0 : 2; b.moving = true; b.busy = null;
  if (Math.hypot(b.x - ox, b.y - oy) < s * 0.2) { b.brain.stuck = (b.brain.stuck || 0) + dt; if (b.brain.stuck > 0.6) { b.brain.stuck = 0; b.brain.plan = null; const a = room.random() * 6.28; [b.x, b.y] = step(room.world, b.x, b.y, Math.cos(a) * 6, Math.sin(a) * 6); } } else b.brain.stuck = 0;
}
const arrive = (room, b, t, dt, r = 14) => { if (dist(b, t) < r) { b.moving = false; return true; } walk(room, b, fieldTo(room, t.x, t.y + 6, true), dt); return false; };

function workPlan(room, b) {
  const st = b.tasks.map((id) => room.station(id)); if (!st.length) return null;
  st.sort((p, q) => dist(p, b) - dist(q, b)); return { k: 'work', s: st[room.random() < 0.75 ? 0 : st.length - 1] };
}
export function think(room, b, dt) {
  const br = b.brain; if (!br) return;
  if (room.phase === PHASE.MEETING) return talk(room, b);
  if (!room.roaming() || b.boarded || b.stunUntil > room.now) { b.moving = false; return; }
  if (room.phase === PHASE.ESCAPE) return escape(room, b, dt);
  if (!b.alive) return work(room, b, dt);
  if (room.phase === PHASE.DAY) return daytime(room, b, dt);
  return b.role === 'infected' ? hunt(room, b, dt) : night(room, b, dt);
}
function work(room, b, dt) {
  const br = b.brain; if (room.jam && b.alive) { if (br.plan?.k !== 'jam' && (b.role === 'mechanic' || room.random() < 0.004)) br.plan = { k: 'jam' }; }
  if (br.plan?.k === 'jam') { if (!room.jam) br.plan = null; else if (b.role === 'mechanic') return room.act(b, { a: 'clear' }); else return job(room, b, 'radio', room.world.map.radio, dt, 4); }
  if (br.plan?.k !== 'work' || !b.tasks.includes(br.plan.s.id)) br.plan = workPlan(room, b);
  if (br.plan) job(room, b, br.plan.s.id, br.plan.s, dt, 6.5);
}
function job(room, b, id, s, dt, secs) {
  const br = b.brain; if (!b.busy && !arrive(room, b, s, dt, 18)) return;
  b.moving = false; if (!b.busy || b.busy.id !== id) { room.act(b, { a: 'task', id }); br.until = room.now + (secs + room.random() * 3) * 1000; if (!b.busy) return; }
  if (room.now > br.until) { room.act(b, { a: 'done', id }); br.plan = null; }
}
function daytime(room, b, dt) {
  const br = b.brain;
  if ((b.role === 'seer' || b.role === 'doctor') && b.usedDay !== room.day && room.now - room.phaseAt > 6000) {
    const t = room.closest(b, REACH.person, (q) => !b.reads.some((r) => r.id === q.id) && !(b.role === 'doctor' && br.sure.has(q.id)));
    if (t && room.random() < 0.05) { const n = b.reads.length; room.act(b, { a: 'role' }); if (b.reads.length > n) { const r = b.reads[n]; if (r.inf) br.sure.set(r.id, 'read'); else br.sus.set(r.id, -9); } }
  }
  if (b.role === 'infected' && room.sabReady < room.now && !room.effect && !room.jam && room.random() < 0.0035) room.act(b, { a: 'sab', k: room.pick(['fog', 'static', 'spores']) });
  br.dusk = { x: b.x, y: b.y }; for (const q of room.living) if (q !== b && dist(q, b) < 120) (br.seen ||= new Map()).set(q.id, placeName(room.world.map, q.x, q.y));
  work(room, b, dt);
}
function night(room, b, dt) {
  const br = b.brain, sight = b.role === 'scout' ? 118 : 66;
  const beast = room.beasts.find((q) => q.beast && dist(q, b) < sight);
  if (beast && b.role === 'hunter' && !b.shot && !b.hidden) return room.act(b, { a: 'role' });
  if (b.hidden) { if (room.now - b.hideAt > 9000 + room.random() * 6000 && !beast) room.act(b, { a: 'hide' }); return; }
  if (beast) br.fear = room.now + 1800;
  if (br.fear > room.now) { const from = beast || br.from || b; br.from = { x: from.x, y: from.y }; const a = Math.atan2(b.y - from.y, b.x - from.x) + (br.swerve ||= room.random() - 0.5); return toward(room, b, b.x + Math.cos(a) * 40, b.y + Math.sin(a) * 40, dt); }
  if (!br.plan) br.plan = room.random() < 0.42 ? { k: 'hide', h: [...room.world.map.hides].sort((p, q) => dist(p, b) - dist(q, b))[Math.floor(room.random() * 3)] } : workPlan(room, b);
  if (br.plan?.k === 'hide') { if (arrive(room, b, br.plan.h, dt, 16)) { room.act(b, { a: 'hide', id: br.plan.h.id }); br.plan = b.hidden ? { k: 'work', s: { id: '' } } : null; } return; }
  work(room, b, dt);
}
function hunt(room, b, dt) {
  const br = b.brain, t = room.now - room.phaseAt, left = room.phaseEnd - room.now, fed = room.bites >= room.quota;
  if (!b.beast) {
    const seen = room.living.some((q) => q !== b && q.role !== 'infected' && !q.hidden && dist(q, b) < 72);
    if (!fed && left > 7000 && t > 5000 && b.turnAt < room.now && (!seen || t > 13000)) return room.act(b, { a: 'turn' });
    if (fed || left < 7000) return work(room, b, dt);
    const away = room.closest(b, 90, (q) => q.role !== 'infected' && !q.hidden); if (away) return toward(room, b, 2 * b.x - away.x, 2 * b.y - away.y, dt); return;
  }
  if ((fed || left < 6000) && b.turnAt < room.now) return room.act(b, { a: 'turn' });
  const prey = room.closest(b, 118, (q) => q.role !== 'infected' && !q.hidden);
  if (prey) { br.plan = null; if (dist(prey, b) < REACH.bite) { if (b.biteAt < room.now) room.act(b, { a: 'bite' }); return; } if (clearLine(room.world, b.x, b.y, prey.x, prey.y)) return toward(room, b, prey.x, prey.y, dt); if (!br.chase || room.now > br.chaseAt) { br.chase = fieldTo(room, prey.x, prey.y); br.chaseAt = room.now + 700; } return walk(room, b, br.chase, dt); }
  if (br.plan?.k !== 'roam') { const spots = [...room.world.map.stations, ...room.world.map.hides].filter((s) => dist(s, b) > 60).sort((p, q) => dist(p, b) - dist(q, b)); br.plan = { k: 'roam', s: spots[Math.floor(room.random() * 6)] }; }
  if (arrive(room, b, br.plan.s, dt, 18)) { if (br.plan.s.k && b.searchAt < room.now) room.act(b, { a: 'search', id: br.plan.s.id }); br.plan = null; }
}
function escape(room, b, dt) {
  if (!b.alive) { b.moving = false; return; }
  const boat = room.world.map.boat;
  if (b.role !== 'infected') { if (b.role === 'hunter' && !b.shot && room.beasts.some((q) => dist(q, b) < 60)) room.act(b, { a: 'role' }); return void arrive(room, b, boat, dt, 10); }
  const prey = room.closest(b, 200, (q) => q.role !== 'infected' && !q.boarded);
  if (prey) { if (dist(prey, b) < REACH.bite) { if (b.biteAt < room.now) room.act(b, { a: 'bite' }); return; } if (clearLine(room.world, b.x, b.y, prey.x, prey.y)) return toward(room, b, prey.x, prey.y, dt); }
  arrive(room, b, boat, dt, 50);
}

// ---------- campfire ----------
export function botMeeting(room, b) {
  const br = b.brain, others = room.living.filter((q) => q !== b), name = (id) => room.players.get(id)?.name, L = [];
  if (b.role === 'infected') { const t = room.pick(others.filter((q) => q.role !== 'infected')); if (t && room.random() < 0.55) { L.push(room.pick([`${t.name} was acting strange.`, `I don't trust ${t.name}.`, `Did anyone see ${t.name} do a repair?`])); br.pick = t.id; } else br.pick = null; }
  else {
    for (const id of [...br.sure.keys()]) if (!room.players.get(id)?.alive) br.sure.delete(id);
    const sure = [...br.sure][0];
    if (sure) { br.pick = sure[0]; L.push(sure[1] === 'read' ? `I'm the Seer. ${name(sure[0])} is infected.` : `I saw ${name(sure[0])} turn. I'm certain.`, `Vote ${name(sure[0])}.`); }
    else {
      for (const d of room.deaths) for (const [id, pl] of br.seen || []) if (pl === d.place && room.players.get(id)?.alive) bump(b, id, 0.7);
      for (const q of others) bump(b, q.id, room.random() * 0.5);
      const top = others.map((q) => [q, br.sus.get(q.id) || 0]).sort((p, q) => q[1] - p[1])[0];
      br.pick = top && top[1] > 0.85 ? top[0].id : null;
      const seen = [...(br.seen || [])].filter(([id]) => room.players.get(id)?.alive);
      if (br.pick) L.push(room.pick([`I'm not sure about ${name(br.pick)}.`, `${name(br.pick)}, where were you last night?`]));
      else if (seen.length && room.random() < 0.7) { const [id, pl] = room.pick(seen); L.push(`I saw ${name(id)} near ${pl} before dark.`); }
      else L.push(room.pick(['I was working all night. Saw nothing.', 'I hid. I heard something outside.', 'No idea. I say we skip.', `I was at ${placeName(room.world.map, br.dusk?.x || b.x, br.dusk?.y || b.y)} at dusk.`]));
    }
  }
  br.seen = new Map(); br.lines = L.map((m, i) => ({ m, at: room.now + 2500 + room.random() * 9000 + i * 3500 })); br.voteAt = room.now + 14000 + room.random() * 12000;
}
function talk(room, b) {
  const br = b.brain; if (!b.alive) return;
  while (br.lines[0] && br.lines[0].at < room.now) room.chatFrom(b, br.lines.shift().m);
  if (room.now > br.voteAt && !room.votes.has(b.id)) {
    // An accusation from the Seer or an eyewitness sways bots that have nothing better.
    if (!br.pick && b.role !== 'infected') { const heard = room.chat.filter((c) => c.id && c.id !== b.id && /is infected|I'm certain/.test(c.m)).pop(); if (heard && room.random() < 0.75) { const t = room.living.find((q) => q !== b && heard.m.includes(q.name)); if (t) br.pick = t.id; } }
    room.vote(b, br.pick && room.players.get(br.pick)?.alive ? br.pick : 'skip');
  }
}

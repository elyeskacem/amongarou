import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Room } from '../src/room.js';
import { MAPS } from '../public/shared/maps/index.js';
import { buildWorld, distanceField, free, rng, CELL } from '../public/shared/world.js';
import { TIME, MIN_PLAYERS, REACH } from '../public/shared/rules.js';
import { play } from './sim.mjs';

function table(n, { bots = 0, seed = 5, set } = {}) {
  let now = 1000; const box = {}; const room = new Room({ code: 'ABCD', now, random: rng(seed), send: (id, m) => (box[id] ||= []).push(structuredClone(m)) });
  const ids = Array.from({ length: n }, (_, i) => room.join({ name: 'P' + i, look: { color: 0 }, newToken: 'tok' + i }).id); for (let i = 0; i < bots; i++) room.addBot(); set?.(room);
  return { room, box, ids, run: (s) => { for (let i = 0; i < s * 20; i++) { now += 50; room.tick(now); } }, until: (ph, max = 400) => { for (let i = 0; i < max * 20 && room.phase !== ph; i++) { now += 50; room.tick(now); } assert.equal(room.phase, ph); } };
}
const last = (box, id, t) => box[id].filter((m) => m.t === t).pop();
const force = (room, roles) => room.list.forEach((p, i) => { p.role = roles[i]; p.dirty = true; });

for (const map of Object.values(MAPS)) test(`${map.name}: every place can be reached and has art`, () => {
  const w = buildWorld(map), f = distanceField(w, ...map.spawns[0]);
  for (const [x, y] of map.spawns) assert.ok(free(w, x, y), `spawn ${x},${y}`);
  for (const s of [...map.stations, ...map.hides, map.radio, map.boat]) { let best = 65535; for (let j = 0; j < w.rows; j++) for (let i = 0; i < w.cols; i++) if (Math.hypot(i * CELL + 4 - s.x, j * CELL + 4 - s.y) < REACH.use - 3) best = Math.min(best, f[j * w.cols + i]); assert.ok(best < 160, `${s.id || 'radio or boat'} is ${best} cells away`); }
  const art = readFileSync(new URL('../public/js/art/props.js', import.meta.url), 'utf8'); for (const k of new Set([...w.props.map((p) => p.k), ...map.hides.map((h) => h.k), ...map.stations.map((s) => 'st_' + s.task)])) assert.ok(art.includes(`B.${k} = `), `no art for ${k}`);
});
test('games always end, on every map and at every size', () => { for (const map of Object.keys(MAPS)) for (let n = 4; n <= 10; n++) for (let g = 0; g < 4; g++) { const r = play(n, g * 97 + n, map); assert.equal(r.room.phase, 'end'); assert.ok(r.secs < 900); } });
test('nobody is ever sent another player\'s secret role', () => {
  for (let seed = 1; seed < 9; seed++) {
    const { room, box, ids } = table(6, { bots: 2, seed }); room.message(ids[0], { t: 'start' }); let t = 1000; while (room.phase !== 'end' && t < 900000) { t += 50; room.tick(t); }
    const roles = Object.fromEntries(room.list.map((p) => [p.id, p.role]));
    for (const id of ids) for (const m of box[id]) {
      if (m.t === 'g' && m.ph === 'end') break; if (m.t === 'room') for (const p of m.players) if (p.role) assert.ok(!p.alive, 'only the dead are revealed'); if (m.t === 'me' && m.mates) assert.equal(m.role, 'infected'); if (m.t === 'read') assert.equal(roles[id], 'seer');
      assert.ok(!JSON.stringify(m).includes('tok') || m.t === 'welcome', 'tokens stay private');
    }
  }
});
test('at night the living only get nameless figures inside their light', () => {
  const { room, box, ids, until, run } = table(6); room.message(ids[0], { t: 'start' }); until('night'); for (const id of ids) box[id].length = 0; run(1);
  for (const id of ids) for (const m of box[id].filter((x) => x.t === 's')) for (const [who, x, y] of m.p) { assert.match(who, /^n\d+$/); const p = room.players.get(id); assert.ok(Math.hypot(x - p.x, y - p.y) < 135); }
});
test('a client cannot teleport, walk through walls or finish repairs it never did', () => {
  const { room, box, ids, until } = table(4); room.message(ids[0], { t: 'start' }); until('day'); const p = room.players.get(ids[1]), x = p.x, y = p.y;
  room.message(p.id, { t: 'mv', x: x + 300, y }); assert.deepEqual([p.x, p.y], [x, y]); assert.equal(last(box, p.id, 'pos').x, x);
  room.message(p.id, { t: 'mv', x: NaN, y: {} }); assert.deepEqual([p.x, p.y], [x, y]); const before = room.radio; room.message(p.id, { t: 'act', a: 'done', id: p.tasks[0] }); room.message(p.id, { t: 'act', a: 'task', id: p.tasks[0] }); room.message(p.id, { t: 'act', a: 'done', id: p.tasks[0] }); assert.equal(room.radio, before);
  for (const bad of [null, 5, 'x', [], { t: 'act' }, { t: 'act', a: 'sab', k: '__proto__' }, { t: 'set', map: 'constructor', pace: 'toString' }, { t: 'vote', p: {} }, { t: 'look', look: { color: 1e9 } }, { t: 'chat', m: { a: 1 } }]) room.message(p.id, bad);
});
test('bites, medicine, the flare gun and both kinds of vote', () => {
  const s = table(6); const { room, ids, box } = s, [a, b, c, d] = ids.map((id) => room.players.get(id)); room.message(ids[0], { t: 'start' }); force(room, ['infected', 'doctor', 'hunter', 'survivor', 'survivor', 'castaway']); s.until('day'); b.x = d.x; b.y = d.y; for (const q of room.list) if (q !== b && q !== d) q.x = 60; room.act(b, { a: 'role' }); assert.ok(d.shield);
  s.until('night'); s.run(TIME.nightGrace + 0.5); room.act(a, { a: 'turn' }); assert.ok(a.beast); s.run(4); a.x = d.x; a.y = d.y; room.act(a, { a: 'bite' }); assert.ok(d.alive, 'the medicine held'); s.run(10); a.x = d.x; a.y = d.y; room.act(a, { a: 'bite' }); assert.ok(!d.alive, 'the second bite lands'); assert.equal(last(box, ids[4], 'room').players.find((p) => p.id === d.id).alive, true, 'a death stays secret until dawn');
  s.until('meeting'); assert.equal(last(box, ids[4], 'meet').dead[0].id, d.id); room.message(d.id, { t: 'vote', p: 'skip' }); assert.equal(room.votes.size, 0, 'the dead do not vote'); for (const id of [ids[0], ids[1], ids[2], ids[4]]) room.message(id, { t: 'vote', p: ids[5] }); room.message(ids[5], { t: 'vote', p: 'skip' }); s.until('end', 30); assert.equal(room.result.winner, 'castaway');
});
test('the hunter pays for shooting a healthy survivor', () => { const s = table(5); const { room, ids } = s; room.message(ids[0], { t: 'start' }); force(room, ['infected', 'hunter', 'survivor', 'survivor', 'survivor']); s.until('night'); const h = room.players.get(ids[1]), t = room.players.get(ids[2]); for (const q of room.list) if (q !== h) { q.x = 900; } t.x = h.x + 8; t.y = h.y; room.act(h, { a: 'role' }); assert.ok(!h.alive && t.alive); });
test('reconnecting keeps your seat, a new host takes over, and latecomers watch', () => {
  const s = table(5); const { room, ids, box } = s; room.message(ids[0], { t: 'start' }); s.until('day'); const role = room.players.get(ids[0]).role; room.lost(ids[0]); s.run(30); assert.notEqual(room.host, ids[0]); const back = room.join({ name: 'P0', token: 'tok0', newToken: 'x' }); assert.equal(back.id, ids[0]); assert.equal(back.role, role); assert.equal(last(box, ids[0], 'me').role, role);
  const late = room.join({ name: 'Late', look: {}, newToken: 'late' }); assert.ok(late.spec); room.message(late.id, { t: 'vote', p: 'skip' }); assert.equal(last(box, late.id, 'me').role, null); s.until('night'); box[late.id].length = 0; s.run(1); assert.ok(box[late.id].filter((m) => m.t === 's').every((m) => m.p.length === 0), 'a spectator cannot scout the night');
});
test('someone who never comes back does not block the game', () => { const s = table(5); const { room, ids } = s; room.message(ids[0], { t: 'start' }); s.until('day'); room.lost(ids[3]); s.run(65); assert.ok(room.phase === 'end' || !room.players.get(ids[3]).alive); });
test('only the host runs the lobby, and names are cleaned', () => { const { room, ids } = table(MIN_PLAYERS - 1); room.message(ids[1], { t: 'bot', n: 1 }); room.message(ids[1], { t: 'start' }); assert.equal(room.list.length, MIN_PLAYERS - 1); room.message(ids[0], { t: 'start' }); assert.equal(room.phase, 'lobby', 'too few players'); const p = room.join({ name: ' <b>\u202eEvil\u200b name that is long', newToken: 'z' }); assert.equal(p.name, 'bEvil name t'); assert.equal(new Set(room.list.map((q) => q.look.color)).size, room.list.length, 'colors are unique'); });
test('the room can be played again', () => { const s = table(4, { bots: 3 }); const { room, ids } = s; for (let i = 0; i < 2; i++) { room.message(ids[0], { t: 'start' }); s.until('end', 900); room.message(ids[0], { t: 'again' }); assert.equal(room.phase, 'lobby'); assert.ok(room.list.every((p) => !p.role && p.alive)); } });

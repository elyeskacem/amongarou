// Plays many full games between bots on a fake clock and prints how they end.
//   node test/sim.mjs [games] [players] [map]
import { Room } from '../src/room.js';
import { rng } from '../public/shared/world.js';
export function play(n, seed, map = 'island', inspect) {
  let now = 1000; const random = rng(seed);
  const room = new Room({ code: 'TEST', send: (id, m) => inspect?.(room, id, m), random, now });
  room.settings.map = map; for (let i = 0; i < n; i++) room.addBot();
  room.start(); const t0 = now;
  while (room.phase !== 'end' && now < t0 + 1200000) { now += 50; room.tick(now); }
  return { room, secs: (now - t0) / 1000 };
}
if (process.argv[1]?.endsWith('sim.mjs')) {
  const games = +process.argv[2] || 100, map = process.argv[4] || 'island';
  for (const n of process.argv[3] ? [+process.argv[3]] : [4, 5, 6, 7, 8, 9, 10]) {
    const wins = {}; let secs = 0, radio = 0, t = performance.now();
    for (let g = 0; g < games; g++) { const r = play(n, g * 31 + n, map); const k = r.room.phase === 'end' ? r.room.result.winner + ':' + r.room.result.why : 'STUCK'; wins[k] = (wins[k] || 0) + 1; secs += r.secs; radio += r.room.result?.radio || 0; }
    console.log(n, 'players', JSON.stringify(wins), 'avg', Math.round(secs / games) + 's', 'radio', (radio / games).toFixed(2), Math.round((performance.now() - t) / games) + 'ms/game');
  }
}

// The repair mini-games. Each one takes about six seconds with a thumb.
// Every game draws on a 180x130 pixel canvas and calls win() once.
import { prop } from './art/props.js';
import { sfx } from './audio.js';

const W = 180, H = 130, K = '#1a1626';
const text = (g, s, x, y, c = '#fbf6e6', size = 13, al = 'center') => { g.font = `${size}px "Jersey 15", monospace`; g.textAlign = al; g.textBaseline = 'middle'; g.fillStyle = K; g.fillText(s, x + 1, y + 1); g.fillStyle = c; g.fillText(s, x, y); };
const box = (g, x, y, w, h, c, hi, lo) => { g.fillStyle = K; g.fillRect(x - 2, y - 1, w + 4, h + 2); g.fillRect(x - 1, y - 2, w + 2, h + 4); g.fillStyle = c; g.fillRect(x, y, w, h); if (hi) { g.fillStyle = hi; g.fillRect(x, y, w, 2); } if (lo) { g.fillStyle = lo; g.fillRect(x, y + h - 2, w, 2); } };
const rnd = (n) => Math.floor(Math.random() * n), hit = (x, y, a, b, w, h) => x >= a && y >= b && x < a + w && y < b + h;

export const HOW = {
  lights: 'Watch the lights, then repeat them.', fill: 'Hold to fill. Let go between the lines.', tune: 'Drag until the two waves match.', herbs: 'Pick the 5 green herbs. Leave the red flowers.',
  hammer: 'Tap when the marker is in the gold.', crank: 'Turn the crank in circles.', circuit: 'Tap the pieces to join the wire.', gather: 'Grab 5 planks before they drift away.', static: 'Drag both dials to clear the noise.',
};
const G = {
  lights(win) {
    const cols = [['#d7263d', '#ff9a8a'], ['#e2a02e', '#fff0a8'], ['#358a4b', '#a8ff9a'], ['#2f67b5', '#a8dcff']], seq = [rnd(4)]; while (seq.length < 4) { const n = rnd(4); if (n !== seq[seq.length - 1]) seq.push(n); }
    let mode = 'show', t = -0.5, at = 0, lit = -1, off = 0; const pos = [[22, 34], [92, 34], [22, 80], [92, 80]];
    return {
      draw(g, dt) {
        t += dt; if (mode === 'show') { const k = Math.floor(t / 0.48); const on = t > 0 && t % 0.48 < 0.34 && k < 4; const n = on ? seq[k] : -1; if (n !== lit && n >= 0) sfx.tone(n); lit = n; if (k >= 4) { mode = 'play'; lit = -1; } } else if (t > off) lit = -1;
        text(g, mode === 'show' ? 'Watch' : `Repeat ${at}/4`, 90, 18, mode === 'show' ? '#ffd36b' : '#5fdcc9', 15);
        pos.forEach(([x, y], i) => box(g, x, y + (lit === i ? 2 : 0), 64, 36, cols[i][lit === i ? 1 : 0], lit === i ? '#ffffff' : cols[i][1], '#00000055'));
      },
      down(x, y) { if (mode !== 'play') return; const i = pos.findIndex(([a, b]) => hit(x, y, a, b, 64, 36)); if (i < 0) return; lit = i; off = t + 0.18; sfx.tone(i); if (seq[at] === i) { if (++at === 4) win(); } else { at = 0; mode = 'show'; t = -0.7; lit = -1; sfx.no(); return 'shake'; } },
    };
  },
  fill(win) {
    let level = 0, hold = false, done = false, bub = []; const lo = 0.62 + Math.random() * 0.12, hi = lo + 0.16;
    return {
      draw(g, dt) {
        if (hold && !done) { level += dt * 0.42; bub.push([90 + rnd(50) - 25, 1]); if (level > 1) { level = 0; hold = false; sfx.no(); } }
        box(g, 56, 24, 68, 92, '#262b42', '#474d62'); const h = 88 * level; g.fillStyle = '#e2702e'; g.fillRect(58, 114 - h, 64, h); g.fillStyle = '#ffb45e'; if (h > 2) g.fillRect(58, 114 - h, 64, 2);
        bub = bub.filter((b) => (b[1] -= dt * 1.6) > 0); g.fillStyle = '#ffd36b'; for (const b of bub) if (h * (1 - b[1]) < h) g.fillRect(b[0], 112 - h * (1 - b[1]), 2, 2);
        g.fillStyle = '#7dff9a'; for (const v of [lo, hi]) { g.fillRect(50, 114 - 88 * v, 80, 2); } g.fillStyle = '#7dff9a33'; g.fillRect(58, 114 - 88 * hi, 64, 88 * (hi - lo));
        g.fillStyle = '#98a3b3'; g.fillRect(84, 6, 12, 14); g.fillRect(80, 6, 20, 4); if (hold) { g.fillStyle = '#ff9a3c'; g.fillRect(87, 20, 6, 94 - h); }
        text(g, hold ? 'Filling' : 'Hold', 152, 66, hold ? '#ffd36b' : '#fbf6e6', 14);
      },
      down() { if (!done) { hold = true; sfx.pour(true); } }, up() { sfx.pour(false); if (!hold) return; hold = false; if (level >= lo && level <= hi) { done = true; win(); } else if (level > hi) { level = 0; sfx.no(); return 'shake'; } }, end() { sfx.pour(false); },
    };
  },
  tune(win, dials = 1) {
    const goal = [0.15 + Math.random() * 0.7, 0.2 + Math.random() * 0.6], v = [goal[0] > 0.5 ? 0.05 : 0.95, dials > 1 ? (goal[1] > 0.5 ? 0.05 : 0.95) : goal[1]]; let grab = -1, ok = 0, t = 0, done = false;
    const wave = (g, a, b, c, th, noise) => { g.fillStyle = c; for (let x = 0; x < 152; x++) { const y = 46 + Math.sin(x * (0.06 + a * 0.16) + t * 3) * (7 + b * 20) + (noise ? (Math.random() - 0.5) * noise : 0); g.fillRect(14 + x, Math.round(y), 1, th); } };
    return {
      draw(g, dt) {
        t += dt; const off = Math.abs(v[0] - goal[0]) + (dials > 1 ? Math.abs(v[1] - goal[1]) : 0), near = off < 0.075 * dials; ok = near ? ok + dt : 0; if (ok > 0.55 && !done) { done = true; win(); }
        box(g, 12, 14, 156, 64, '#0d2a2e', '#1f6a74'); g.fillStyle = '#14444a'; for (let x = 24; x < 168; x += 16) g.fillRect(x, 14, 1, 64); wave(g, goal[0], goal[1], '#2f8f8c', 3); wave(g, v[0], v[1], near ? '#7dff9a' : '#ffd36b', 2, Math.min(26, off * 30));
        for (let i = 0; i < dials; i++) { const y = dials > 1 ? 92 + i * 22 : 102; box(g, 16, y, 148, 6, '#474d62', '#262b42'); box(g, 16 + v[i] * 136, y - 6, 12, 18, near ? '#7dff9a' : '#ff8a3c', '#fff3c8', '#7a3a28'); }
      },
      down(x, y) { grab = dials > 1 && y > 103 ? 1 : 0; this.move(x, y); }, move(x) { if (grab >= 0 && !done) { v[grab] = Math.max(0, Math.min(1, (x - 22) / 136)); sfx.tick(); } }, up() { grab = -1; },
    };
  },
  herbs(win) {
    let left = 5, items = []; const cells = []; for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) cells.push([26 + i * 42, 40 + j * 38]);
    const deal = () => { const c = [...cells].sort(() => Math.random() - 0.5); left = 5; items = c.slice(0, 9).map(([x, y], i) => ({ x: x + rnd(9) - 4, y: y + rnd(7) - 3, good: i < 5, gone: 0, p: Math.random() * 6 })); }; deal(); let t = 0; const good = prop('fern', 0.5), bush = prop('flower', 0.2);
    return {
      draw(g, dt) { t += dt; g.fillStyle = '#2a5a3a'; g.fillRect(4, 4, W - 8, H - 8); g.fillStyle = '#2f6641'; for (let i = 0; i < 40; i++) g.fillRect(6 + ((i * 47) % 166), 6 + ((i * 31) % 116), 4, 2);
        for (const o of items) { if (o.gone) { o.gone += dt; if (o.gone > 0.35) continue; } const s = o.good ? good : bush, f = s.f[o.good ? 0 : Math.floor(t * 2 + o.p) % s.f.length]; g.globalAlpha = o.gone ? 1 - o.gone * 2.8 : 1; const k = o.good ? 1.35 : 1.15; g.drawImage(f, Math.round(o.x - s.ax * k), Math.round(o.y - s.ay * k - o.gone * 40), s.w * k, s.h * k); g.globalAlpha = 1; } text(g, `${5 - left}/5`, 162, 14, '#ffd36b', 14); },
      down(x, y) { let b = null, bd = 20; for (const o of items) if (!o.gone) { const d = Math.hypot(o.x - x, o.y - 10 - y); if (d < bd) { bd = d; b = o; } } if (!b) return; if (!b.good) { deal(); sfx.no(); return 'shake'; } b.gone = 0.01; sfx.pop(); if (--left === 0) win(); },
    };
  },
  hammer(win) {
    let n = 0, t = Math.random() * 3, zone = 0.3 + Math.random() * 0.3, hitT = 0, w = 0.2; const at = () => 0.5 + 0.5 * Math.sin(t * (2.9 + n * 0.5));
    return {
      draw(g, dt) { t += dt; hitT = Math.max(0, hitT - dt * 5); box(g, 52, 26, 76, 40, '#566782', '#c2d0d6', '#33405a'); for (let i = 0; i < 3; i++) { const x = 66 + i * 24, up = i < n ? 0 : 9; g.fillStyle = K; g.fillRect(x - 4, 22 - up + 6, 10, 5); g.fillRect(x - 1, 26 - up + 6, 4, up + 2); g.fillStyle = '#c2d0d6'; g.fillRect(x - 3, 23 - up + 6, 8, 3); }
        const hx = 66 + Math.min(2, n) * 24, a = hitT > 0 ? 0 : -14; g.fillStyle = K; g.fillRect(hx - 7, 2 + a + 10, 18, 11); g.fillStyle = '#98a3b3'; g.fillRect(hx - 6, 3 + a + 10, 16, 9); g.fillStyle = '#b98552'; g.fillRect(hx + 10, 6 + a + 10, 26, 4);
        box(g, 16, 88, 148, 18, '#262b42'); g.fillStyle = '#e2a02e'; g.fillRect(16 + zone * 148, 88, w * 148, 18); g.fillStyle = '#ffe9a0'; g.fillRect(16 + zone * 148, 88, w * 148, 3); g.fillStyle = K; g.fillRect(13 + at() * 148, 83, 7, 28); g.fillStyle = '#fbf6e6'; g.fillRect(14 + at() * 148, 84, 5, 26); text(g, 'Tap', 90, 120, '#98a3b3', 12); },
      down() { const a = at(); hitT = 1; if (a > zone - 0.02 && a < zone + w + 0.02) { n++; sfx.clang(); zone = 0.1 + Math.random() * 0.65; w = 0.19 - n * 0.02; if (n === 3) win(); } else { sfx.no(); return 'shake'; } },
    };
  },
  crank(win) {
    let turn = 0, last = null, ang = 0, done = false; const cx = 64, cy = 68, need = Math.PI * 2 * 4;
    return {
      draw(g) { box(g, 128, 18, 26, 98, '#262b42', '#474d62'); const h = 94 * Math.min(1, turn / need); g.fillStyle = '#2f8fa6'; g.fillRect(130, 114 - h, 22, h); g.fillStyle = '#a6ecdf'; if (h > 1) g.fillRect(130, 114 - h, 22, 2);
        for (let r = 46; r > 0; r -= 1) { g.fillStyle = r > 43 ? K : r > 38 ? '#7a2230' : r > 34 ? '#c23b3b' : r > 31 ? '#7a2230' : '#33405a'; g.beginPath(); g.arc(cx, cy, r, 0, 6.3); if (r > 30 || r === 30) g.fill(); if (r === 30) break; }
        for (let i = 0; i < 26; i++) { g.fillStyle = K; g.fillRect(cx + Math.cos(ang) * i * 1.35 - 4, cy + Math.sin(ang) * i * 1.35 - 4, 9, 9); } for (let i = 0; i < 26; i++) { g.fillStyle = '#c2d0d6'; g.fillRect(cx + Math.cos(ang) * i * 1.35 - 2, cy + Math.sin(ang) * i * 1.35 - 2, 5, 5); } const x = cx + Math.cos(ang) * 36, y = cy + Math.sin(ang) * 36; g.fillStyle = K; g.fillRect(x - 9, y - 9, 19, 19); g.fillStyle = '#e2a02e'; g.fillRect(x - 7, y - 7, 15, 15); g.fillStyle = '#ffd75e'; g.fillRect(x - 7, y - 7, 15, 4); },
      down(x, y) { last = Math.atan2(y - cy, x - cx); ang = last; }, move(x, y) { if (last === null || done) return; const a = Math.atan2(y - cy, x - cx); let d = a - last; if (d > Math.PI) d -= 6.2832; if (d < -Math.PI) d += 6.2832; last = a; ang = a; const was = Math.floor(turn / 1.05); turn += Math.min(0.9, Math.abs(d)); if (Math.floor(turn / 1.05) !== was) sfx.tick(); if (turn >= need) { done = true; win(); } }, up() { last = null; },
    };
  },
  circuit(win) {
    // carve a path left to right through a 4x3 board, then spin the pieces
    const C = 4, Rr = 3, dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]]; let path;
    for (;;) { let x = 0, y = rnd(Rr); path = [[x, y]]; const seen = new Set([x + ',' + y]); let ok = true; while (x < C - 1 || Math.random() < 0.15) { const opts = dirs.map(([a, b]) => [x + a, y + b]).filter(([a, b]) => a >= 0 && b >= 0 && a < C && b < Rr && !seen.has(a + ',' + b) && a >= x); if (!opts.length) { ok = x === C - 1; break; } [x, y] = opts[rnd(opts.length)]; seen.add(x + ',' + y); path.push([x, y]); } if (ok && path.length >= 5) break; }
    const grid = Array.from({ length: C * Rr }, () => ({ e: Math.random() < 0.5 ? [0, 2] : [0, 1], r: rnd(4), a: 0 })); const side = (a, b) => dirs.findIndex(([x, y]) => b[0] - a[0] === x && b[1] - a[1] === y);
    path.forEach((c, i) => { const p = i ? side(c, path[i - 1]) : 3, n = i < path.length - 1 ? side(c, path[i + 1]) : 1, diff = (n - p + 4) % 4; const o = grid[c[1] * C + c[0]]; o.e = diff === 2 ? [0, 2] : [0, 1]; const right = diff === 2 ? p % 2 : diff === 1 ? p : n; do o.r = rnd(4); while (o.r === right || (diff === 2 && o.r % 2 === right)); });
    const [sy, ey] = [path[0][1], path[path.length - 1][1]], S = 32, ox = 26, oy = 20; let done = false, on = new Set();
    const flow = () => { on = new Set(); let x = 0, y = sy, from = 3; for (let n = 0; n < 14; n++) { const o = grid[y * C + x]; if (!o) return false; const e = o.e.map((v) => (v + o.r) % 4); if (!e.includes(from)) return false; on.add(y * C + x); const to = e[0] === from ? e[1] : e[0]; if (x === C - 1 && y === ey && to === 1) return true; x += dirs[to][0]; y += dirs[to][1]; if (x < 0 || y < 0 || x >= C || y >= Rr) return false; from = (to + 2) % 4; } return false; }; flow();
    return {
      draw(g, dt) { g.fillStyle = '#ffd36b'; g.fillRect(8, oy + sy * S + 13, 18, 6); g.fillStyle = done ? '#7dff9a' : '#d7263d'; g.fillRect(ox + C * S, oy + ey * S + 13, 18, 6); g.fillRect(ox + C * S + 14, oy + ey * S + 8, 8, 16);
        grid.forEach((o, i) => { const x = ox + (i % C) * S, y = oy + Math.floor(i / C) * S; o.a = Math.max(0, o.a - dt * 8); g.fillStyle = K; g.fillRect(x, y, S, S); g.fillStyle = '#2b3760'; g.fillRect(x + 1, y + 1, S - 2, S - 2); g.fillStyle = '#374675'; g.fillRect(x + 1, y + 1, S - 2, 2); g.save(); g.translate(x + S / 2, y + S / 2); g.rotate((o.r - o.a) * Math.PI / 2); for (const [c, w] of [[K, 10], [on.has(i) ? '#ffd36b' : '#98a3b3', 6]]) { g.fillStyle = c; g.fillRect(-w / 2, -S / 2 + 1, w, S / 2 + w / 2 - 1); if (o.e[1] === 2) g.fillRect(-w / 2, 0, w, S / 2 - 1); else g.fillRect(-w / 2, -w / 2, S / 2 + w / 2 - 1, w); } g.restore(); }); },
      down(x, y) { if (done) return; const i = Math.floor((x - ox) / S), j = Math.floor((y - oy) / S); if (i < 0 || j < 0 || i >= C || j >= Rr) return; const o = grid[j * C + i]; o.r = (o.r + 1) % 4; o.a = 1; sfx.tick(); if (flow()) { done = true; win(); } },
    };
  },
  gather(win) {
    let left = 5, t = 0; const make = (i) => ({ x: i === undefined ? -30 : 20 + i * 34, y: 34 + rnd(76), v: 14 + rnd(16), p: Math.random() * 6, c: rnd(3), gone: 0 }), ps = [0, 1, 2, 3].map(make);
    return {
      draw(g, dt) { t += dt; for (let y = 4; y < H - 4; y += 4) { g.fillStyle = ['#1b527e', '#1f5c88', '#237395'][(y >> 2) % 3 === 0 ? 1 : y > 90 ? 2 : 0]; g.fillRect(4, y, W - 8, 4); } g.fillStyle = '#7fdcd6'; for (let i = 0; i < 22; i++) g.fillRect(4 + ((i * 53 + t * 12) % 168), 10 + ((i * 29) % 112), 8, 1);
        for (const p of ps) { if (p.gone) { p.gone += dt * 3; } else p.x += p.v * dt; const y = p.y + Math.sin(t * 2 + p.p) * 3 - p.gone * 22; g.globalAlpha = Math.max(0, 1 - p.gone); g.fillStyle = '#a6ecdf'; if (!p.gone) g.fillRect(p.x - 21, y + 6, 42, 2); g.fillStyle = K; g.fillRect(p.x - 20, y - 6, 40, 12); g.fillStyle = ['#b98552', '#a08c74', '#8a5a3a'][p.c]; g.fillRect(p.x - 19, y - 5, 38, 10); g.fillStyle = '#dcb27a'; g.fillRect(p.x - 19, y - 5, 38, 2); g.fillStyle = '#5e3a2b'; g.fillRect(p.x - 10, y, 14, 1); g.globalAlpha = 1; if (p.x > W + 24 || p.gone > 1) Object.assign(p, make()); } text(g, `${5 - left}/5`, 162, 14, '#ffd36b', 14); },
      down(x, y) { const p = ps.find((q) => !q.gone && Math.abs(q.x - x) < 26 && Math.abs(q.y - y) < 15); if (!p) return; p.gone = 0.01; sfx.pop(); if (--left === 0) win(); },
    };
  },
};
G.static = (win) => G.tune(win, 2);

// Runs one mini-game on a canvas. Returns a function that stops it.
export function play(kind, cv, onWin) {
  const g = cv.getContext('2d'), S = 4; cv.width = W * S; cv.height = H * S; let alive = true, won = 0, shake = 0, last = performance.now();
  const game = G[kind](() => { if (won) return; won = 0.001; sfx.done(); setTimeout(() => alive && onWin(), 620); });
  const at = (e) => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H]; }, react = (r) => { if (r === 'shake') shake = 1; };
  const down = (e) => { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch { /* not a live pointer */ } if (!won) react(game.down?.(...at(e))); }, move = (e) => { if (!won) game.move?.(...at(e)); }, up = () => { react(game.up?.()); };
  cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  const loop = (now) => {
    if (!alive) return; const dt = Math.min(0.05, (now - last) / 1000); last = now; shake = Math.max(0, shake - dt * 4);
    g.setTransform(S, 0, 0, S, Math.round(Math.sin(now / 14) * shake * 3) * S, 0); g.imageSmoothingEnabled = false; g.fillStyle = '#1b2342'; g.fillRect(-9, 0, W + 18, H); game.draw(g, dt);
    if (won) { won += dt; const k = Math.min(1, won * 5); g.fillStyle = `rgba(20,16,31,${0.55 * k})`; g.fillRect(-9, 0, W + 18, H); g.fillStyle = '#7dff9a'; [[-16, 0], [-12, 4], [-8, 8], [-4, 12], [0, 8], [4, 4], [8, 0], [12, -4], [16, -8]].forEach(([x, y], i) => { if (i / 9 < k) g.fillRect(90 + x - 3, 62 + y - 3, 8, 8); }); }
    requestAnimationFrame(loop);
  }; requestAnimationFrame(loop);
  return () => { alive = false; game.end?.(); for (const [n, f] of [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up]]) cv.removeEventListener(n, f); };
}

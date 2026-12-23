// Paints a whole map's ground once, plus a few frames of moving water.
import { canvas, col, bayer } from './px.js';
import { T, hash, noise } from '../../shared/world.js';

const THEMES = {
  tropic: {
    water: ['#112c50', '#163c66', '#1b527e', '#237395', '#36a0ad', '#68cfc2'], foam: '#e9fff4', glint: '#7fdcd6',
    shore: ['#c39763', '#dcb67c', '#ecd098', '#f8e6b8'], ground: ['#3b8447', '#46944a', '#55a54e', '#6bb856'], dense: ['#27603f', '#2e6d42', '#377a46', '#438a49'], path: ['#8a6b4e', '#a5845f', '#b89871', '#cbb08a'], edge: '#24583b', lip: '#8fce62',
  },
  snow: {
    water: ['#0d2038', '#13304e', '#1b4568', '#2a6488', '#4d92ad', '#93cbd8'], foam: '#f4fdff', glint: '#8fc7dc',
    shore: ['#7fa6c4', '#a3c6dc', '#c3deec', '#dff0f7'], ground: ['#c3d9e8', '#d5e6f0', '#e6f1f7', '#f6fbfd'], dense: ['#a9c5da', '#bbd3e4', '#cde0ec', '#deebf3'], path: ['#93b0c8', '#a5bfd3', '#b5ccdc', '#c4d8e5'], edge: '#8aa9c4', lip: '#ffffff',
  },
  sea: {
    water: ['#0c1a34', '#102444', '#153257', '#1c4570', '#2b648c', '#5aa3b4'], foam: '#d8f2f4', glint: '#5a93b0',
    shore: ['#2c2f3f', '#474d62', '#6b748a', '#98a3b3'], ground: ['#474d62', '#474d62', '#474d62', '#474d62'], dense: ['#474d62', '#474d62', '#474d62', '#474d62'], path: ['#474d62', '#474d62', '#474d62', '#474d62'], edge: '#1a1626', lip: '#98a3b3',
  },
};
const FLOORS = {
  pier: (x, y) => { const r = Math.floor(y / 6), k = y % 6; return k === 5 ? '#4a2f24' : ['#8a5a3a', '#99683f', '#a87848', '#7d5034'][Math.floor(hash(r, Math.floor((x + r * 13) / 24), 3) * 4)]; },
  deck: (x, y) => { const r = Math.floor(x / 7); if (x % 7 === 6) return '#5e3a2b'; if ((y + r * 37) % 58 === 0) return '#5e3a2b'; return ['#a87848', '#b3834f', '#9c6e42', '#ad7d4b'][Math.floor(hash(r, Math.floor((y + r * 37) / 58), 4) * 4)]; },
  metal: (x, y) => { const a = x % 16, b = y % 16; if (a === 0 || b === 0) return '#3b4660'; if (a === 1 || b === 1) return '#6b7a96'; if ((a === 3 || a === 14) && (b === 3 || b === 14)) return '#3b4660'; return hash(Math.floor(x / 16), Math.floor(y / 16), 6) > 0.7 ? '#566582' : '#5d6c89'; },
  tile: (x, y) => { const a = x % 12, b = y % 12; return a === 0 || b === 0 ? '#8fa8b4' : (Math.floor(x / 12) + Math.floor(y / 12)) % 2 ? '#c5d5da' : '#b3c7cf'; },
  carpet: (x, y) => (((x + y) % 12 === 0 || (x - y + 1200) % 12 === 0) ? '#a33040' : (x + y) % 2 ? '#7f2134' : '#8a2539'),
  ice: (x, y) => (noise(x, y, 18, 9) > 0.72 ? '#d6f0fa' : hash(x, y, 1) > 0.985 ? '#ffffff' : '#9cc8dd'),
  grate: (x, y) => (x % 4 === 0 || y % 4 === 0 ? '#4c566e' : '#20283c'),
};
const FRAMES = 6;

export function paintGround(world) {
  const { w, h } = world, th = THEMES[world.map.theme], base = canvas(w, h), g = base.getContext('2d'), im = g.createImageData(w, h), d = new Uint32Array(im.data.buffer);
  const pick = (r, l) => col(r[Math.max(0, Math.min(r.length - 1, Math.floor(l)))]);
  const water = [], C = {}; for (const k in th) C[k] = Array.isArray(th[k]) ? th[k].map(col) : col(th[k]);
  const floors = world.floors, foamC = C.foam;
  const kinds = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = y * w + x, l = world.landAt(x, y), b = bayer(x, y);
    if (l < 0) {
      const q = l + b * 9 + (noise(x, y, 22, 77) - 0.5) * 10; let i = q < -78 ? 0 : q < -52 ? 1 : q < -31 ? 2 : q < -16 ? 3 : q < -7 ? 4 : 5;
      d[k] = C.water[i]; kinds[k] = 1; if (l > -26 || hash(x, y >> 1, 5) > 0.994) water.push(k); continue;
    }
    const p = world.pathAt(x, y), n = noise(x, y, 26, 12), n2 = hash(x, y, 13);
    if (p < 0) { let i = 1.6 + (n - 0.5) * 2.4 + b * 0.9; if (p > -2.5) i = 0; if (n2 > 0.985) i = 3; if (n2 < 0.012) i = 0; d[k] = pick(th.path, i); kinds[k] = 3; continue; }
    if (l < (world.map.shore ?? 26)) { let i = l < 5 + b * 3 ? 0 : 1.7 + (n - 0.5) * 2 + b * 0.8; if (n2 > 0.99) i = 3.5; if (n2 < 0.006) i = 0; d[k] = pick(th.shore, i); kinds[k] = 2; continue; }
    const z = world.denseAt(x, y) + b * 10, r = z > 0 ? th.dense : th.ground; let i = 1.5 + (n - 0.5) * 3.2 + (noise(x, y, 7, 15) - 0.5) * 1.3 + b * 0.7; if (n2 > 0.992) i += 1.5;
    d[k] = pick(r, i); kinds[k] = 4;
  }
  // grass overhangs the sand and paths below it
  if (world.map.theme !== 'sea') for (let y = 1; y < h - 3; y++) for (let x = 0; x < w; x++) {
    const k = y * w + x; if (kinds[k] !== 4) continue; const under = kinds[k + w], over = kinds[k - w];
    if (under === 2 || under === 3) { d[k] = C.edge; const t = hash(x, y, 19); if (t > 0.45) d[k + w] = C.edge; if (t > 0.8) d[k + w * 2] = C.edge; } else if (over === 2 || over === 3) d[k] = C.lip;
  }
  for (const f of floors) for (let y = f.y; y < f.y + f.h; y++) for (let x = f.x; x < f.x + f.w; x++) if (x >= 0 && y >= 0 && x < w && y < h) { d[y * w + x] = col((FLOORS[f.kind] || FLOORS.metal)(x, y)); kinds[y * w + x] = 9; }
  // piers and decks stand above the water
  for (const f of floors) if (!f.room) for (let x = f.x; x < f.x + f.w; x++) for (let j = 0; j < 7; j++) { const y = f.y + f.h + j, k = y * w + x; if (y < h && kinds[k] === 1) d[k] = col(j < 2 ? '#3b2320' : (x - f.x) % 20 < 4 ? '#5e3a2b' : '#0d2038'); }
  g.putImageData(im, 0, 0);

  const foam = [];
  for (let f = 0; f < FRAMES; f++) {
    const c = canvas(w, h), q = c.getContext('2d'), m = q.createImageData(w, h), e = new Uint32Array(m.data.buffer), t = f / FRAMES;
    for (const k of water) {
      if (kinds[k] !== 1) continue; const x = k % w, y = (k / w) | 0, l = -world.landAt(x, y);
      if (l > 26) { if (((hash(x, y, 7) + t) % 1) < 0.35) { e[k] = C.glint; if (x < w - 1) e[k + 1] = C.glint; } continue; }
      const s = noise(x, y, 16, 31) * 9, a = (l + s) / 11 + t, v = a - Math.floor(a), w1 = l < 2.2 + Math.sin(t * 6.283 + s) * 1.3;
      if (w1 || (v < 0.12 * (1 - l / 28) + 0.03 && hash(x >> 1, y, 3) > 0.25)) e[k] = w1 ? foamC : l < 12 ? foamC : C.glint;
    }
    q.putImageData(m, 0, 0); foam.push(c);
  }
  return { base, foam };
}

// Walls of indoor maps, drawn as raised blocks and sorted with everything else.
export function paintWalls(world) {
  const H = 18, snow = world.map.theme === 'snow', top = snow ? ['#eef6fb', '#c9dceb'] : ['#e8e0cc', '#b9ae98'], face = snow ? ['#5b7ea0', '#486886', '#37516c'] : ['#c9bfa8', '#a89d86', '#7d7362'];
  return world.walls.map((r) => {
    const c = canvas(r.w, r.h + H), g = c.getContext('2d');
    g.fillStyle = top[0]; g.fillRect(0, 0, r.w, r.h); g.fillStyle = top[1]; g.fillRect(0, r.h - 1, r.w, 1); g.fillRect(r.w - 1, 0, 1, r.h);
    g.fillStyle = face[1]; g.fillRect(0, r.h, r.w, H); g.fillStyle = face[0]; g.fillRect(0, r.h, r.w, 2); g.fillStyle = face[2]; g.fillRect(0, r.h + H - 3, r.w, 3);
    for (let x = 12; x < r.w; x += 24) g.fillRect(x, r.h + 2, 1, H - 2);
    g.fillStyle = snow ? '#c23b3b' : '#1c3a72'; g.fillRect(0, r.h + 8, r.w, 2);
    return { c, x: r.x, y: r.y - H, z: r.y + r.h, w: r.w, h: r.h + H };
  });
}

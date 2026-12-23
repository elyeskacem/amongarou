// Turns a map's data into a world: terrain, props and a collision grid.
// Runs on the server and in the browser and must give the same answer in both,
// so it uses integer hashing and never Math.random or Math.sin.

export const CELL = 8;
const F = 4; // terrain fields are sampled every 4 px and blended between

export function hash(x, y, s = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
export function noise(x, y, scale, s) {
  const fx = x / scale, fy = y / scale, ix = Math.floor(fx), iy = Math.floor(fy);
  let u = fx - ix, v = fy - iy;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  const a = hash(ix, iy, s), b = hash(ix + 1, iy, s), c = hash(ix, iy + 1, s), d = hash(ix + 1, iy + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function rng(seed) {
  let a = seed | 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export const T = { DEEP: 0, SHALLOW: 1, SHORE: 2, GROUND: 3, DENSE: 4, PATH: 5, FLOOR: 6 };

const blobDist = (b, x, y) => { const dx = (x - b[0]) / b[2], dy = (y - b[1]) / b[3]; return (1 - Math.sqrt(dx * dx + dy * dy)) * Math.min(b[2], b[3]); };
const segDist = (x, y, ax, ay, bx, by) => {
  const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1;
  let t = ((x - ax) * dx + (y - ay) * dy) / l; t = t < 0 ? 0 : t > 1 ? 1 : t;
  const px = x - ax - dx * t, py = y - ay - dy * t; return Math.sqrt(px * px + py * py);
};

// Solid footprint of each prop, in px, centred on x and ending at y.
export const FOOT = {
  palm: [8, 6], palm2: [8, 6], tree: [10, 7], pine: [10, 7], bush: null, fern: null, rock: [16, 9], rock2: [24, 13], flower: null, grass: null,
  hut: [52, 30], hut2: [44, 26], well: [22, 12], totem: [12, 7], crate: [14, 9], barrel: [11, 7], tent: [36, 18], bones: null, grave: [10, 5],
  fuselage: [118, 34], tail: [54, 24], wing: [84, 16], engine: [28, 14], seat: [12, 7], suitcase: null, tower: [26, 14], radiohut: [48, 26],
  cave: [84, 26], fire: [18, 10], torch: [6, 4], pole: [6, 4], log: [28, 9], driftwood: null, boat: null, statue: [22, 12],
  drum: [11, 7], console: [26, 10], bunk: [30, 14], table: [30, 12], locker: [18, 8], server: [18, 9], tank: [26, 14], antenna: [20, 10],
  snowcat: [58, 24], icicle: [14, 8], specimen: [18, 9], container: [54, 24], lifeboat: [50, 16], winch: [24, 12], funnel: [44, 22], pipe: [30, 8], vent: [16, 8], sofa: [30, 10], plant: [10, 6], heli: [70, 26], crane: [22, 14], lamp: [6, 4],
};

export function buildWorld(map) {
  const { w, h, seed } = map;
  const cols = Math.ceil(w / CELL), rows = Math.ceil(h / CELL);
  const fw = Math.ceil(w / F) + 2, fh = Math.ceil(h / F) + 2;
  const land = new Float32Array(fw * fh), path = new Float32Array(fw * fh), dense = new Float32Array(fw * fh);

  for (let j = 0; j < fh; j++) for (let i = 0; i < fw; i++) {
    const x = i * F, y = j * F, k = j * fw + i;
    let d = -999;
    for (const b of map.land || []) d = Math.max(d, blobDist(b, x, y));
    d += (noise(x, y, 70, seed) - 0.5) * 46 + (noise(x, y, 24, seed + 1) - 0.5) * 18;
    for (const b of map.water || []) d = Math.min(d, -blobDist(b, x, y) + (noise(x, y, 30, seed + 2) - 0.5) * 14);
    land[k] = d;
    let p = 999;
    for (const line of map.paths || []) for (let n = 2; n < line.length - 1; n += 2) p = Math.min(p, segDist(x, y, line[n - 1], line[n], line[n + 1], line[n + 2]) - line[0]);
    for (const c of map.clearings || []) p = Math.min(p, -blobDist(c, x, y));
    path[k] = p + (noise(x, y, 14, seed + 3) - 0.5) * 9;
    let z = -999;
    for (const b of map.dense || []) z = Math.max(z, blobDist(b, x, y));
    dense[k] = z + (noise(x, y, 40, seed + 4) - 0.5) * 34;
  }
  const field = (a) => (x, y) => {
    const fx = x / F, fy = y / F;
    let ix = fx | 0, iy = fy | 0; if (ix < 0) ix = 0; if (iy < 0) iy = 0; if (ix > fw - 2) ix = fw - 2; if (iy > fh - 2) iy = fh - 2;
    const u = fx - ix, v = fy - iy, k = iy * fw + ix;
    return a[k] * (1 - u) * (1 - v) + a[k + 1] * u * (1 - v) + a[k + fw] * (1 - u) * v + a[k + fw + 1] * u * v;
  };
  const landAt = field(land), pathAt = field(path), denseAt = field(dense);

  // Rooms become a floor and four walls with gaps for doors.
  const floors = [...(map.floors || [])], walls = [...(map.walls || [])];
  const W = 8;
  for (const r of map.rooms || []) {
    floors.push({ ...r, room: true });
    const side = (vertical, fixed, from, to, tag) => {
      let cur = from;
      for (const [, at, size] of (r.doors || []).filter((d) => d[0] === tag).sort((a, b) => a[1] - b[1])) {
        const s = from + at;
        if (s > cur) walls.push(vertical ? { x: fixed, y: cur, w: W, h: s - cur } : { x: cur, y: fixed, w: s - cur, h: W });
        cur = s + size;
      }
      if (to > cur) walls.push(vertical ? { x: fixed, y: cur, w: W, h: to - cur } : { x: cur, y: fixed, w: to - cur, h: W });
    };
    side(false, r.y, r.x, r.x + r.w, 'n');
    side(false, r.y + r.h - W, r.x, r.x + r.w, 's');
    side(true, r.x, r.y + W, r.y + r.h - W, 'w');
    side(true, r.x + r.w - W, r.y + W, r.y + r.h - W, 'e');
  }
  const inRect = (r, x, y) => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;

  const terrainAt = (x, y) => {
    for (const f of floors) if (inRect(f, x, y)) return T.FLOOR;
    const d = landAt(x, y);
    if (d < -13) return T.DEEP;
    if (d < 0) return T.SHALLOW;
    if (pathAt(x, y) < 0) return T.PATH;
    if (d < (map.shore ?? 26)) return T.SHORE;
    return denseAt(x, y) > 0 ? T.DENSE : T.GROUND;
  };

  const kind = new Uint8Array(cols * rows), solid = new Uint8Array(cols * rows);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const t = terrainAt(i * CELL + 4, j * CELL + 4);
    kind[j * cols + i] = t;
    if (t === T.DEEP || t === T.SHALLOW || i === 0 || j === 0 || i === cols - 1 || j === rows - 1) solid[j * cols + i] = 1;
  }
  const block = (x0, y0, x1, y1) => {
    for (let j = Math.floor(y0 / CELL); j < Math.ceil(y1 / CELL); j++) for (let i = Math.floor(x0 / CELL); i < Math.ceil(x1 / CELL); i++) {
      if (i < 0 || j < 0 || i >= cols || j >= rows) continue;
      const cx = i * CELL + 4, cy = j * CELL + 4;
      if (cx > x0 - 1 && cx < x1 + 1 && cy > y0 - 1 && cy < y1 + 1) solid[j * cols + i] = 1;
    }
  };
  for (const r of walls) block(r.x, r.y, r.x + r.w, r.y + r.h);

  const props = [];
  const place = (p) => { const f = FOOT[p.k]; if (f) block(p.x - f[0] / 2, p.y - f[1], p.x + f[0] / 2, p.y); props.push(p); };
  for (const [k, x, y, o] of map.props) place({ k, x, y, ...(o || {}) });

  // Keep greenery away from anything a player has to reach.
  const tall = new Set(['pine', 'tree', 'palm', 'palm2', 'icicle']);
  const keep = [...map.stations, ...map.hides, ...map.spawns.map(([x, y]) => ({ x, y })), map.fire, map.radio, map.boat].map((s) => [s.x, s.y, 36]);
  for (const p of map.props) { const f = FOOT[p[0]]; keep.push([p[1], p[2] - 6, f ? f[0] / 2 + 24 : 12]); }
  const R = rng(seed * 7 + 5), placed = [];
  for (const s of map.scatter || []) {
    for (let n = 0, tries = 0; n < s.n && tries < s.n * 30; tries++) {
      const x = Math.round(20 + R() * (w - 40)), y = Math.round(28 + R() * (h - 44)), v = R();
      const t = terrainAt(x, y);
      if (!s.on.includes(t) || terrainAt(x, y - 6) < T.SHORE) continue;
      const gap = s.gap ?? 14;
      if (FOOT[s.k] && pathAt(x, y) < 10) continue;
      if (tall.has(s.k) && Math.abs(x - map.fire.x) < 96 && y > map.fire.y && y < map.fire.y + 116) continue; // nothing in front of the campfire
      if (keep.some(([a, b, r]) => (a - x) * (a - x) + (b - y) * (b - y) < r * r)) continue;
      if (placed.some(([a, b, g]) => { const q = Math.max(g, gap); return (a - x) * (a - x) + (b - y) * (b - y) * 1.6 < q * q; })) continue;
      placed.push([x, y, FOOT[s.k] ? gap : gap * 0.6]);
      place({ k: s.k, x, y, v }); n++;
    }
  }
  // Anything a player could never reach is closed off, so nobody can end up in a pocket.
  const seen = new Uint8Array(cols * rows), q = [];
  const start = Math.floor(map.spawns[0][1] / CELL) * cols + Math.floor(map.spawns[0][0] / CELL);
  seen[start] = 1; q.push(start);
  for (let n = 0; n < q.length; n++) for (const d of [1, -1, cols, -cols]) { const c = q[n] + d; if (!solid[c] && !seen[c]) { seen[c] = 1; q.push(c); } }
  for (let n = 0; n < solid.length; n++) if (!seen[n]) solid[n] = 1;

  return { map, w, h, cols, rows, solid, kind, props, floors, walls, landAt, pathAt, denseAt, terrainAt, fields: new Map() };
}

const BODY = 4; // half-width of a player's feet
export function free(world, x, y) {
  const { cols, solid } = world;
  const x0 = Math.floor((x - BODY) / CELL), x1 = Math.floor((x + BODY) / CELL), y0 = Math.floor((y - 3) / CELL), y1 = Math.floor((y + 2) / CELL);
  for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) if (i < 0 || j < 0 || i >= cols || j >= world.rows || solid[j * cols + i]) return false;
  return true;
}
// Moves with sliding along walls, and rounds corners when a player only clips one.
export function step(world, x, y, dx, dy, ghost = false) {
  if (ghost) return [Math.max(12, Math.min(world.w - 12, x + dx)), Math.max(16, Math.min(world.h - 12, y + dy))];
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 3));
  dx /= n; dy /= n;
  for (let i = 0; i < n; i++) {
    const okX = dx && free(world, x + dx, y), okY = dy && free(world, x, y + dy);
    if (okX) x += dx;
    if (okY && free(world, x, y + dy)) y += dy;
    if (dx && !okX && Math.abs(dy) < Math.abs(dx) * 0.5) { const s = Math.abs(dx) * 0.8; if (free(world, x + dx, y - 6)) { if (free(world, x, y - s)) y -= s; } else if (free(world, x + dx, y + 6) && free(world, x, y + s)) y += s; }
    if (dy && !okY && Math.abs(dx) < Math.abs(dy) * 0.5) { const s = Math.abs(dy) * 0.8; if (free(world, x - 6, y + dy)) { if (free(world, x - s, y)) x -= s; } else if (free(world, x + 6, y + dy) && free(world, x + s, y)) x += s; }
  }
  return [x, y];
}
export function clearLine(world, ax, ay, bx, by) {
  const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 4) || 1;
  for (let i = 1; i <= n; i++) if (!free(world, ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n)) return false;
  return true;
}
// Walking distance, in cells, from every cell to a point. Used by bots and by tests.
export function distanceField(world, tx, ty) {
  const { cols, rows, solid } = world, out = new Uint16Array(cols * rows).fill(65535), q = [];
  const ci = Math.floor(tx / CELL), cj = Math.floor(ty / CELL);
  for (let r = 0; r < 6 && !q.length; r++) for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) {
    const k = j * cols + i; if (i >= 0 && j >= 0 && i < cols && j < rows && !solid[k] && out[k] === 65535) { out[k] = 0; q.push(k); }
  }
  for (let n = 0; n < q.length; n++) { const k = q[n], d = out[k] + 1; for (const s of [1, -1, cols, -cols]) if (!solid[k + s] && out[k + s] > d) { out[k + s] = d; q.push(k + s); } }
  return out;
}
export function placeName(map, x, y) {
  let best = null, bd = 1e9;
  for (const p of map.places) { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = p; } }
  return best.name;
}

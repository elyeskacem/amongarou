// A tiny pixel canvas. All art in the game is drawn with it at load time.
import { hash } from '../../shared/world.js';

const cache = new Map();
export function col(hex) {
  let v = cache.get(hex); if (v !== undefined) return v;
  let h = hex.slice(1); if (h.length === 3) h = [...h].map((c) => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16), a = h.length === 8 ? parseInt(h.slice(6), 16) : 255;
  v = ((a << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0; cache.set(hex, v); return v;
}
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16 - 0.5);
export const bayer = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
export function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

export class Px {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint32Array(w * h); }
  set(x, y, c) { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c ? col(c) : 0; return this; }
  get(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.d[(y | 0) * this.w + (x | 0)] : 0; }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); return this; }
  // rows of characters, each mapped to a colour
  map(x, y, rows, pal) { rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (pal[r[i]]) this.set(x + i, y + j, pal[r[i]]); }); return this; }
  line(x0, y0, x1, y1, c, t = 1) { const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); for (let i = 0; i <= n; i++) { const x = Math.round(x0 + ((x1 - x0) * i) / n), y = Math.round(y0 + ((y1 - y0) * i) / n); this.rect(x - ((t - 1) >> 1), y - ((t - 1) >> 1), t, t, c); } return this; }
  // a lit ball: ramp goes dark to light, light comes from the upper left
  ball(cx, cy, rx, ry, ramp, o = {}) {
    const { rough = 0, seed = 1, lx = -0.45, ly = -0.7, gain = 1, dither = 0.5, over = false } = o;
    for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++) for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
      const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry, r = nx * nx + ny * ny, n = rough ? (hash(x, y, seed) - 0.5) * rough : 0;
      if (r + n > 1 || (over && !this.get(x, y))) continue;
      const nz = Math.sqrt(Math.max(0, 1 - r)), l = (nx * lx + ny * ly + nz * 0.62) * 0.62 * gain + 0.42 + n * 0.4;
      const k = l * ramp.length + bayer(x, y) * dither; this.set(x, y, ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(k)))]);
    }
    return this;
  }
  // fill from a function of the pixel
  paint(x, y, w, h, f) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const c = f(i, j); if (c) this.set(x + i, y + j, c); } return this; }
  blit(s, x, y, flip) { for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) { const v = s.d[j * s.w + (flip ? s.w - 1 - i : i)]; if (v) { const a = x + i, b = y + j; if (a >= 0 && b >= 0 && a < this.w && b < this.h) this.d[b * this.w + a] = v; } } return this; }
  flip() { const o = new Px(this.w, this.h); return o.blit(this, 0, 0, true); }
  outline(c = '#1a1626', corners = false) {
    const v = col(c), s = this.d.slice(), w = this.w, at = (x, y) => (x >= 0 && y >= 0 && x < w && y < this.h ? s[y * w + x] : 0);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < w; x++) if (!at(x, y) && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1) || (corners && (at(x - 1, y - 1) || at(x + 1, y - 1) || at(x - 1, y + 1) || at(x + 1, y + 1))))) this.d[y * w + x] = v;
    return this;
  }
  // darken an existing drawing's own edge, softer than a black outline
  tint(f) { for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) { const v = this.d[y * this.w + x]; if (v) { const c = f(x, y, v); if (c) this.set(x, y, c); } } return this; }
  toCanvas() { const c = canvas(this.w, this.h), g = c.getContext('2d'), im = new ImageData(new Uint8ClampedArray(this.d.buffer, 0, this.d.length * 4), this.w, this.h); g.putImageData(im, 0, 0); return c; }
  // keep only some colours, used for things that glow in the dark
  only(cols) { const s = new Set(cols.map(col)), o = new Px(this.w, this.h); let n = 0; for (let i = 0; i < this.d.length; i++) if (s.has(this.d[i])) { o.d[i] = this.d[i]; n++; } return n ? o : null; }
  // a shadow cast down and to the right
  shadow(ax, ay, len = 0.42, lean = 0.55) {
    const H = Math.ceil(ay * len) + 4, W = this.w + Math.ceil(ay * lean) + 4, o = new Px(W, H), v = col('#0b1230');
    for (let y = 0; y < ay; y++) for (let x = 0; x < this.w; x++) if (this.d[y * this.w + x]) { const up = ay - y, a = x + Math.floor(up * lean), b = H - 2 - Math.floor(up * len); if (a < W && b >= 0) { o.d[b * W + a] = v; if (a + 1 < W) o.d[b * W + a + 1] = v; } }
    return { px: o, ax, ay: H - 2 };
  }
}
// Finish a drawing: frames, anchor, glow and shadow.
export function sprite(frames, ax, ay, o = {}) {
  frames = Array.isArray(frames) ? frames : [frames];
  const glow = o.glow ? frames.map((f) => f.only(o.glow)) : null, sh = o.shadow === false ? null : frames[0].shadow(ax, ay, o.len, o.lean);
  return { f: frames.map((f) => f.toCanvas()), g: glow && glow.map((f) => f && f.toCanvas()), sh: sh && { c: sh.px.toCanvas(), ax: sh.ax, ay: sh.ay }, ax, ay, w: frames[0].w, h: frames[0].h, fps: o.fps || 0, light: o.light, flat: o.flat };
}

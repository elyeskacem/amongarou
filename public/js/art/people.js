import { Px, sprite, col } from './px.js';
import { COLORS, HATS, SKINS, HAIRS } from '../../shared/rules.js';

const INK = '#1a1626';
const mix = (a, b, t) => { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
export const W = 24, H = 30, AX = 12, AY = 27;

// dir: 0 facing us, 1 right, 2 away (left is a flip of right). f: 0 stand, 1-4 walk, 5-6 work
function person(look, dir, f) {
  const p = new Px(W, H), J = COLORS[look.color].c, sk = SKINS[look.skin], sd = mix(sk, '#7a2f3a', 0.3), sl = mix(sk, '#ffffff', 0.3), hr = HAIRS[look.hair], hd = mix(hr, '#0c0a1a', 0.45), hl = mix(hr, '#ffe9b8', 0.28);
  const pants = '#39405c', pd = '#262b42', boot = '#4a3027', hat = HATS[look.hat];
  const walk = f >= 1 && f <= 4, bob = walk && (f === 2 || f === 4) ? 1 : 0, workUp = f === 5 ? -3 : f === 6 ? -1 : 0;
  const y0 = 3 + bob; // top of head
  const lA = f === 1 ? 2 : f === 3 ? -1 : 0, lB = f === 3 ? 2 : f === 1 ? -1 : 0;
  if (dir === 1) {
    // legs
    const s = f === 1 ? 3 : f === 3 ? -3 : 0;
    const leg = (x, c, up) => { p.rect(x, 21, 3, 4 - up, c); p.rect(x, 25 - up, 4, 2, boot); };
    leg(10 - s, pd, s > 0 ? 1 : 0); leg(10 + s, pants, s < 0 ? 1 : 0);
    // backpack, body
    p.rect(6, y0 + 12, 3, 7, '#6b4a2c').rect(6, y0 + 12, 3, 1, '#9c7038').rect(6, y0 + 16, 3, 1, '#4a321f');
    p.rect(8, y0 + 11, 8, 9, J[1]).rect(8, y0 + 11, 1, 9, J[0]).rect(8, y0 + 18, 8, 2, J[0]).rect(13, y0 + 11, 2, 6, J[2]);
    // arm
    const a = walk ? (f === 1 ? -2 : f === 3 ? 2 : 0) : 0;
    if (f >= 5) { p.rect(12, y0 + 13 + (workUp >> 1), 6, 3, J[0]).rect(17, y0 + 12 + workUp, 3, 3, sk); } else { p.rect(10 + a, y0 + 13, 3, 5, J[0]).rect(10 + a, y0 + 13, 1, 4, J[1]).rect(10 + a, y0 + 18, 3, 2, sk); }
    // head
    p.rect(7, y0 + 2, 11, 8, sk).rect(8, y0 + 1, 9, 10, sk).rect(8, y0 + 9, 9, 2, sd).rect(15, y0 + 5, 2, 3, sl);
    p.rect(18, y0 + 6, 1, 2, sk).rect(15, y0 + 5, 2, 3, INK).set(15, y0 + 5, '#ffffff').rect(14, y0 + 9, 2, 1, sd);
    p.rect(7, y0, 10, 3, hr).rect(6, y0 + 1, 4, 8, hr).rect(6, y0 + 7, 3, 3, hd).rect(9, y0 + 3, 2, 2, hr).rect(9, y0, 6, 1, hl).rect(10, y0 + 5, 2, 3, sd).rect(16, y0 + 1, 2, 2, hr);
  } else {
    const back = dir === 2;
    p.rect(8, 21, 3, 4 - Math.max(0, lA), pants).rect(7, 25 - Math.max(0, lA), 4, 2, boot);
    p.rect(13, 21, 3, 4 - Math.max(0, lB), pd).rect(13, 25 - Math.max(0, lB), 4, 2, boot);
    p.rect(7, y0 + 11, 10, 9, J[1]).rect(7, y0 + 11, 2, 7, J[2]).rect(15, y0 + 11, 2, 9, J[0]).rect(7, y0 + 18, 10, 2, J[0]);
    if (back) { p.rect(8, y0 + 11, 8, 8, '#8a5f36').rect(8, y0 + 11, 8, 2, '#b98552').rect(8, y0 + 15, 8, 1, '#5e3a2b').rect(11, y0 + 14, 2, 3, '#e2a02e').rect(14, y0 + 13, 2, 6, '#6b4a2c'); }
    else { p.rect(11, y0 + 11, 2, 7, mix(J[2], '#ffffff', 0.45)).rect(10, y0 + 11, 1, 3, '#6b4a2c').rect(13, y0 + 11, 1, 3, '#6b4a2c').rect(7, y0 + 17, 10, 1, '#4a321f').rect(11, y0 + 17, 2, 1, '#ffd75e'); }
    const arm = (x, c, d) => { if (f >= 5) p.rect(x, y0 + 13 + workUp, 3, 4, c).rect(x, y0 + 10 + workUp, 3, 3, sk); else p.rect(x, y0 + 12 + d, 3, 5, c).rect(x, y0 + 17 + d, 3, 2, sk); };
    arm(4, J[1], walk ? lB >> 1 : 0); arm(17, J[0], walk ? lA >> 1 : 0);
    p.rect(6, y0 + 2, 12, 8, sk).rect(7, y0 + 1, 10, 10, sk);
    if (back) { p.rect(6, y0 + 1, 12, 9, hr).rect(7, y0, 10, 10, hr).rect(8, y0, 6, 2, hl).rect(6, y0 + 7, 12, 2, hd).rect(8, y0 + 9, 8, 1, hd).rect(9, y0 + 10, 6, 1, sd); }
    else {
      p.rect(7, y0 + 9, 10, 2, sd).rect(8, y0 + 9, 8, 1, sk).rect(7, y0 + 5, 2, 2, sl);
      p.rect(8, y0 + 5, 2, 3, INK).rect(14, y0 + 5, 2, 3, INK).set(8, y0 + 5, '#ffffff').set(14, y0 + 5, '#ffffff').rect(11, y0 + 8, 2, 1, sd);
      p.rect(7, y0 + 8, 1, 1, mix(sk, '#ff6a6a', 0.4)).rect(16, y0 + 8, 1, 1, mix(sk, '#ff6a6a', 0.4));
      p.rect(6, y0 + 1, 12, 2, hr).rect(7, y0, 10, 2, hr).rect(6, y0 + 2, 2, 4, hr).rect(16, y0 + 2, 2, 4, hd).rect(8, y0 + 3, 4, 1, hr).rect(8, y0, 6, 1, hl).rect(13, y0 + 3, 3, 1, hr);
    }
  }
  headwear(p, hat, dir, y0, { J, hr, hd, hl });
  return p.outline(INK);
}
function headwear(p, hat, dir, y, { J, hr, hd, hl }) {
  const side = dir === 1, back = dir === 2, x = side ? 6 : 6;
  if (hat === 'pilot') { p.rect(x + 1, y - 2, 10, 4, '#2c3557').rect(x + 1, y - 2, 6, 1, '#4c5a8c').rect(x, y + 1, 12, 1, '#e2a02e'); if (!back) p.rect(side ? x + 8 : x + 1, y + 2, side ? 6 : 10, 1, '#141828').rect(side ? x + 9 : x + 5, y - 1, 2, 2, '#ffd75e'); }
  if (hat === 'beanie') p.rect(x + 1, y - 2, 10, 4, J[1]).rect(x + 2, y - 2, 5, 1, J[2]).rect(x, y + 1, 12, 2, J[0]).rect(x + 5, y - 4, 3, 2, '#fbf6e6');
  if (hat === 'cap') { p.rect(x + 1, y - 1, 10, 3, J[0]).rect(x + 2, y - 2, 7, 1, J[1]); if (side) p.rect(x + 9, y + 2, 6, 1, J[2]); else if (!back) p.rect(x + 1, y + 2, 10, 1, J[2]); }
  if (hat === 'bandana') { p.rect(x, y + 1, 12, 2, '#c23b3b').rect(x + 1, y + 1, 5, 1, '#ff7a6b'); if (side) p.rect(x - 2, y + 2, 2, 3, '#a3173f'); if (back) p.rect(x + 5, y + 3, 1, 3, '#a3173f').rect(x + 7, y + 3, 1, 4, '#c23b3b'); }
  if (hat === 'straw') p.rect(x - 2, y + 1, 16, 2, '#e9c56b').rect(x - 2, y + 2, 16, 1, '#c99a48').rect(x + 1, y - 3, 10, 4, '#e9c56b').rect(x + 2, y - 3, 5, 1, '#fbe8bd').rect(x + 1, y, 10, 1, '#c23b3b');
  if (hat === 'goggles') { p.rect(x, y + 1, 12, 1, '#4a321f'); if (side) p.rect(x + 8, y, 4, 3, '#98a3b3').rect(x + 9, y + 1, 2, 1, '#5fdcc9'); else if (!back) p.rect(x + 1, y, 4, 3, '#98a3b3').rect(x + 7, y, 4, 3, '#98a3b3').rect(x + 2, y + 1, 2, 1, '#5fdcc9').rect(x + 8, y + 1, 2, 1, '#5fdcc9'); }
  if (hat === 'bun') p.rect(x + (side ? 1 : 4), y - 3, 4, 3, hr).rect(x + (side ? 1 : 4), y - 3, 2, 1, hl);
  if (hat === 'curls') for (const [a, b] of side ? [[-1, 2], [-1, 5], [0, -1], [3, -2], [6, -1], [-1, 8]] : [[-1, 2], [10, 2], [-1, 5], [10, 5], [1, -2], [4, -2], [7, -2]]) p.rect(x + a, y + b, 3, 3, hr).set(x + a, y + b, hl).set(x + a + 2, y + b + 2, hd);
  if (hat === 'long') { if (side) p.rect(x - 1, y + 3, 4, 12, hr).rect(x - 1, y + 13, 4, 2, hd); else if (back) p.rect(x, y + 6, 12, 9, hr).rect(x, y + 13, 12, 2, hd).rect(x + 3, y + 5, 1, 8, hl); else p.rect(x - 1, y + 3, 2, 11, hr).rect(x + 11, y + 3, 2, 11, hd); }
}

const FUR = ['#150d22', '#241534', '#37214a', '#513262', '#75507e'], EYE = '#ffe066', PETAL = ['#7a1036', '#c81e42', '#ff5a4a', '#ffb08a'];
export const BW = 40, BH = 34, BAX = 20, BAY = 30;
function flower(p, x, y, s = 2) { p.rect(x - s, y, s * 2 + 1, 1, PETAL[1]).rect(x, y - s, 1, s * 2 + 1, PETAL[1]).rect(x - s + 1, y - s + 1, s * 2 - 1, s * 2 - 1, PETAL[2]).set(x, y, PETAL[3]).set(x + s, y, PETAL[0]).set(x, y + s, PETAL[0]); }
// The beast: a thorned wolf with the island's flowers growing along its spine.
function beast(dir, f) {
  const p = new Px(BW, BH), g = [0, 1, 0, -1][f % 4], up = f % 2, leg = (x, y, h, c) => p.rect(x, y, 3, h, c).rect(x - 1, y + h - 2, 5, 2, FUR[0]).set(x - 1, y + h - 1, '#cbb9a8').set(x + 1, y + h - 1, '#cbb9a8').set(x + 3, y + h - 1, '#cbb9a8');
  if (dir === 1) {
    leg(8 - g * 3, 22, 8, FUR[1]); leg(25 + g * 3, 21, 9, FUR[1]);
    p.line(3, 13 - up, 9, 18, FUR[2], 3).line(1, 9 - up, 4, 14, FUR[1], 2);
    p.ball(13, 18 - up, 8, 7, FUR, { rough: 0.3, seed: 3 }).ball(23, 15 - up, 10, 9, FUR, { rough: 0.3, seed: 4 });
    leg(11 + g * 3, 22, 8, FUR[2]); leg(28 - g * 3, 21, 9, FUR[2]);
    p.ball(32, 14 - up, 6, 6, FUR, { rough: 0.2, seed: 5 }).rect(35, 14 - up, 5, 4, FUR[2]).rect(35, 14 - up, 4, 1, FUR[3]).rect(35, 18 - up, 4, 1, '#5c1030').set(36, 18 - up, '#fff3d6').set(38, 18 - up, '#fff3d6').rect(39, 14 - up, 1, 1, FUR[0]);
    p.line(28, 3 - up, 30, 9 - up, FUR[2], 2).line(33, 4 - up, 33, 9 - up, FUR[3], 2);
    p.rect(33, 12 - up, 3, 2, EYE).set(35, 12 - up, '#ffffff');
    p.line(18, 6 - up, 19, 2 - up, FUR[4]).line(24, 5 - up, 26, 1 - up, FUR[4]);
    flower(p, 9, 11 - up, 2); flower(p, 16, 9 - up, 3); flower(p, 23, 6 - up, 2);
  } else {
    const back = dir === 2;
    leg(9, 23 - Math.max(0, g) * 2, 7, FUR[1]); leg(28, 23 - Math.max(0, -g) * 2, 7, FUR[1]);
    p.ball(20, 16 - up, 13, 10, FUR, { rough: 0.28, seed: 6 });
    p.ball(9, 17 - up, 5, 7, FUR, { rough: 0.3, seed: 7 }).ball(31, 17 - up, 5, 7, FUR, { rough: 0.3, seed: 8 });
    leg(13, 24 - Math.max(0, -g) * 2, 6, FUR[2]); leg(24, 24 - Math.max(0, g) * 2, 6, FUR[2]);
    if (back) { p.ball(20, 9 - up, 7, 6, FUR, { rough: 0.2, seed: 9 }).line(14, 1 - up, 16, 6 - up, FUR[2], 2).line(25, 1 - up, 23, 6 - up, FUR[2], 2).line(20, 22, 20, 28, FUR[2], 3); flower(p, 20, 11 - up, 3); flower(p, 13, 15 - up, 2); flower(p, 27, 16 - up, 2); flower(p, 20, 20 - up, 2); }
    else {
      flower(p, 9, 8 - up, 2); flower(p, 31, 9 - up, 2);
      p.ball(20, 16 - up, 8, 8, FUR, { rough: 0.15, seed: 9 }).line(13, 3 - up, 15, 10 - up, FUR[2], 3).line(27, 3 - up, 25, 10 - up, FUR[2], 3).rect(14, 6 - up, 1, 3, '#7a3a5a').rect(26, 6 - up, 1, 3, '#7a3a5a');
      p.rect(17, 18 - up, 7, 6, FUR[3]).rect(18, 18 - up, 5, 1, FUR[4]).rect(19, 18 - up, 3, 2, FUR[0]).rect(17, 22 - up, 7, 2, '#5c1030').set(18, 22 - up, '#fff3d6').set(20, 23 - up, '#fff3d6').set(22, 22 - up, '#fff3d6');
      p.rect(14, 14 - up, 4, 2, EYE).rect(23, 14 - up, 4, 2, EYE).set(17, 15 - up, '#ffffff').set(23, 15 - up, '#ffffff').rect(14, 13 - up, 4, 1, FUR[0]).rect(23, 13 - up, 4, 1, FUR[0]);
      flower(p, 20, 6 - up, 2);
    }
  }
  return p.outline('#0c0716');
}
const cache = new Map();
const pack = (a) => [a[0], a[1], a[2], a[1].map((s) => s.flip())].map((fr) => fr.map((p) => p));
export function personSprites(look) {
  const key = [look.color, look.hat, look.skin, look.hair].join();
  if (!cache.has(key)) {
    const a = [0, 1, 2].map((d) => [0, 1, 2, 3, 4, 5, 6].map((f) => person(look, d, f)));
    cache.set(key, pack(a).map((fr) => sprite(fr, AX, AY, { len: 0.36, lean: 0.5 })));
  }
  return cache.get(key);
}
let shade, wolves, ghosts = new Map();
// By night everyone is the same hooded figure with a lantern.
export function hoodedSprites() {
  if (shade) return shade;
  const C = ['#10142a', '#1b2342', '#2b3760', '#42537f'];
  const draw = (d, f) => {
    const p = new Px(W, H), s = f === 1 ? 2 : f === 3 ? -2 : 0, b = f === 2 || f === 4 ? 1 : 0;
    p.rect(9 - (d === 1 ? s : 0), 22, 3, 5 - (d !== 1 && s > 0 ? 1 : 0), C[0]).rect(13 + (d === 1 ? s : 0), 22, 3, 5 - (d !== 1 && s < 0 ? 1 : 0), C[0]);
    p.ball(12, 17 + b, 7, 8, C, { gain: 0.9 }).ball(12, 9 + b, 6.5, 7, C, { gain: 1 }).rect(11, 1 + b, 3, 2, C[1]);
    if (d === 0) p.ball(12, 10 + b, 4, 4, ['#070914', '#0a0d1c']).rect(10, 10 + b, 1, 2, '#c8d6ff').rect(14, 10 + b, 1, 2, '#c8d6ff');
    if (d === 1) p.ball(15, 10 + b, 3.2, 4, ['#070914', '#0a0d1c']).rect(16, 10 + b, 1, 2, '#c8d6ff');
    const work = f >= 5, lx = d === 1 ? 18 : 18, ly = work ? 12 : 16 + b;
    p.rect(lx, ly, 3, 1, '#8a5a3a').rect(lx, ly + 1, 3, 4, '#ffd36b').rect(lx + 1, ly + 2, 1, 2, '#fff3c8').rect(lx, ly + 5, 3, 1, '#8a5a3a');
    return p.outline('#070914');
  };
  return (shade = pack([0, 1, 2].map((d) => [0, 1, 2, 3, 4, 5, 6].map((f) => draw(d, f)))).map((fr) => sprite(fr, AX, AY, { glow: ['#ffd36b', '#fff3c8', '#c8d6ff'], shadow: false })));
}
export function beastSprites() {
  return (wolves ||= pack([0, 1, 2].map((d) => [0, 1, 2, 3].map((f) => beast(d, f)))).map((fr) => sprite(fr, BAX, BAY, { glow: [EYE, ...PETAL.slice(1), '#ffffff'], shadow: false })));
}
export function ghostSprites(look) {
  if (!ghosts.has(look.color)) {
    const c = COLORS[look.color].c[2], a = mix(c, '#dff2ff', 0.55), b = mix(c, '#6a86c8', 0.5);
    const draw = (d, f) => { const p = new Px(W, H); p.ball(12, 11, 7.5, 8, [b, a, '#f4fbff']).rect(5, 11, 15, 9, a).rect(5, 11, 2, 9, '#f4fbff').rect(17, 11, 3, 10, b); for (let i = 0; i < 5; i++) p.rect(5 + i * 3, 20, 3, 2 + ((i + f) % 3), i > 3 ? b : a); if (d !== 2) { const o = d === 1 ? 3 : 0; p.rect(8 + o, 9, 2, 4, INK).rect(14 + (o ? 2 : 0), 9, 2, 4, INK).rect(11 + o, 14, 2, 2, INK); } return p; };
    ghosts.set(look.color, pack([0, 1, 2].map((d) => [0, 1, 2].map((f) => draw(d, f)))).map((fr) => sprite(fr, AX, AY, { shadow: false, glow: [a, '#f4fbff'] })));
  }
  return ghosts.get(look.color);
}
// Head and shoulders, for lists and votes.
export function portrait(look, scale = 3, frame = 0) {
  const s = personSprites(look)[0].f[frame], c = document.createElement('canvas'); c.width = 20 * scale; c.height = 19 * scale;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(s, 2, 0, 20, 19, 0, 0, 20 * scale, 19 * scale); return c;
}

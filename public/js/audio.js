// All sound is made on the spot with WebAudio. Nothing to download.
let ac, master, music, noiseBuf, on = true, amb = null, pourNode = null, lastTick = 0;
try { on = localStorage.getItem('tlf:sound') !== 'off'; } catch { /* private mode */ }
export const soundOn = () => on;
export function setSound(v) { on = v; try { localStorage.setItem('tlf:sound', v ? 'on' : 'off'); } catch { /* private mode */ } if (master) master.gain.setTargetAtTime(v ? 0.8 : 0, ac.currentTime, 0.05); }
export function unlock() {
  if (ac) { if (ac.state !== 'running') ac.resume(); return; }
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ac = new C();
  master = ac.createGain(); master.gain.value = on ? 0.8 : 0; const lim = ac.createDynamicsCompressor(); master.connect(lim); lim.connect(ac.destination); music = ac.createGain(); music.gain.value = 0.5; music.connect(master);
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const want = amb; amb = null; if (want) ambience(want.k);
}
const env = (g, t, a, peak, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
function note(f, d = 0.2, o = {}) { if (!ac || !on) return; const t = ac.currentTime + (o.at || 0), s = ac.createOscillator(), g = ac.createGain(); s.type = o.type || 'square'; s.frequency.setValueAtTime(f, t); if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + d); env(g, t, o.a || 0.005, o.v || 0.08, d); s.connect(g); g.connect(o.out || master); s.start(t); s.stop(t + d + (o.a || 0) + 0.05); }
function hiss(d = 0.2, o = {}) { if (!ac || !on) return; const t = ac.currentTime + (o.at || 0), s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; s.loop = true; f.type = o.type || 'bandpass'; f.Q.value = o.q || 1; f.frequency.setValueAtTime(o.f || 1000, t); if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + d); env(g, t, o.a || 0.005, o.v || 0.15, d); s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random()); s.stop(t + d + (o.a || 0) + 0.05); }
const run = (fs, gap, d, o = {}) => fs.forEach((f, i) => note(f, d, { ...o, at: (o.at || 0) + i * gap }));

export const sfx = {
  click() { note(520, 0.05, { v: 0.05 }); note(780, 0.05, { v: 0.04, at: 0.03 }); }, tick() { const n = performance.now(); if (n - lastTick < 45) return; lastTick = n; note(900, 0.02, { v: 0.03 }); }, pop() { note(420, 0.09, { to: 900, v: 0.08, type: 'triangle' }); },
  tone(i) { note([262, 330, 392, 523][i], 0.25, { type: 'triangle', v: 0.16 }); }, no() { note(170, 0.16, { to: 90, v: 0.1, type: 'sawtooth' }); }, done() { run([523, 659, 784, 1047], 0.07, 0.16, { v: 0.08 }); }, clang() { note(1240, 0.2, { v: 0.06 }); note(1870, 0.15, { v: 0.04 }); hiss(0.06, { f: 3000, v: 0.2 }); },
  pour(v) { if (!ac) return; if (v && !pourNode && on) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; s.loop = true; f.type = 'bandpass'; f.frequency.value = 700; g.gain.value = 0.12; s.connect(f); f.connect(g); g.connect(master); s.start(); pourNode = s; } else if (!v && pourNode) { pourNode.stop(); pourNode = null; } },
  step(snow) { hiss(0.05, { f: snow ? 2400 : 500, v: 0.035, q: 0.8 }); }, rustle() { hiss(0.3, { f: 2600, to: 1200, v: 0.12 }); hiss(0.2, { f: 1800, v: 0.1, at: 0.12 }); },
  turn() { note(90, 0.7, { to: 45, type: 'sawtooth', v: 0.2 }); hiss(0.6, { f: 300, to: 1400, v: 0.2 }); }, howl(v = 1) { for (const k of [1, 1.01]) { if (!ac || !on) return; const t = ac.currentTime, s = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter(); s.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 900; s.frequency.setValueAtTime(190 * k, t); s.frequency.linearRampToValueAtTime(430 * k, t + 0.6); s.frequency.linearRampToValueAtTime(400 * k, t + 1.5); s.frequency.linearRampToValueAtTime(210 * k, t + 2.4); env(g, t, 0.35, 0.09 * v, 2.2); s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + 2.8); } },
  bite() { hiss(0.12, { f: 900, v: 0.45, q: 0.6 }); note(130, 0.35, { to: 40, type: 'sawtooth', v: 0.28 }); hiss(0.25, { f: 2200, to: 500, v: 0.25, at: 0.08 }); }, shot() { hiss(0.5, { f: 1600, to: 200, v: 0.6, q: 0.4 }); note(220, 0.3, { to: 50, type: 'sawtooth', v: 0.25 }); }, saved() { run([784, 988, 1319], 0.06, 0.3, { type: 'triangle', v: 0.13 }); },
  thunder() { hiss(2.4, { type: 'lowpass', f: 420, to: 60, v: 0.75, a: 0.02, q: 0.3 }); }, sab() { run([330, 247, 330, 247], 0.13, 0.12, { type: 'sawtooth', v: 0.09 }); }, clear() { run([392, 523, 659], 0.08, 0.2, { v: 0.08 }); }, heart(v) { note(62, 0.13, { type: 'sine', v: 0.5 * v, to: 40 }); note(56, 0.16, { type: 'sine', v: 0.4 * v, to: 38, at: 0.17 }); },
  bell() { for (const [f, v] of [[440, 0.16], [881, 0.08], [1190, 0.05]]) note(f, 2.2, { type: 'sine', v }); }, drum() { note(110, 0.35, { to: 45, type: 'sine', v: 0.5 }); hiss(0.1, { f: 300, v: 0.2 }); }, vote() { note(300, 0.06, { v: 0.08 }); hiss(0.08, { f: 900, v: 0.25 }); }, chat() { note(740, 0.05, { type: 'triangle', v: 0.05 }); },
  reveal() { run([196, 233, 294, 392], 0.13, 0.5, { type: 'triangle', v: 0.13 }); }, signal() { for (let i = 0; i < 3; i++) run([880, 1175], 0.09, 0.09, { at: i * 0.34, v: 0.08 }); }, win() { run([392, 523, 659, 784, 1047], 0.13, 0.45, { type: 'triangle', v: 0.16 }); run([196, 262, 330, 392, 523], 0.13, 0.5, { v: 0.05 }); }, lose() { run([330, 311, 262, 196, 147], 0.22, 0.6, { type: 'sawtooth', v: 0.09 }); }, horn() { for (const f of [147, 185]) note(f, 1.4, { type: 'sawtooth', v: 0.08, a: 0.1 }); },
};

// Background: waves or wind, plus a slow pad that changes with the mood.
const SCENES = {
  title: { wind: [420, 0.05], pad: [[110, 165, 220, 262], [98, 147, 196, 247]] }, camp: { wind: [380, 0.035], crackle: 1, pad: [[131, 196, 247, 294], [110, 165, 220, 277]] }, day: { wind: [520, 0.045], birds: 1, pad: [[147, 220, 294, 370], [131, 196, 262, 330], [165, 247, 330, 392]] },
  night: { wind: [240, 0.055], crickets: 1, pad: [[73, 110, 131], [69, 104, 123]] }, storm: { wind: [700, 0.13], thunder: 1, pad: [[82, 123, 165], [78, 117, 156]], pulse: 1 }, none: {},
};
export function ambience(k) {
  if (amb?.k === k) return; if (amb?.stop) amb.stop(); amb = { k }; if (!ac) return;
  const S = SCENES[k] || {}, bus = ac.createGain(); bus.gain.value = 0; bus.gain.linearRampToValueAtTime(1, ac.currentTime + 1.6); bus.connect(music); const kill = [];
  if (S.wind) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain(); s.buffer = noiseBuf; s.loop = true; f.type = 'lowpass'; f.frequency.value = S.wind[0]; g.gain.value = S.wind[1] * 2; lfo.frequency.value = 0.13; lg.gain.value = S.wind[1] * 1.3; lfo.connect(lg); lg.connect(g.gain); s.connect(f); f.connect(g); g.connect(bus); s.start(); lfo.start(); kill.push(s, lfo); }
  let i = 0; const chord = () => { if (!on || !S.pad) return; const c = S.pad[i++ % S.pad.length], t = ac.currentTime; for (const f of c) { const o = ac.createOscillator(), g = ac.createGain(), q = ac.createBiquadFilter(); o.type = 'triangle'; o.frequency.value = f * (1 + (Math.random() - 0.5) * 0.004); q.type = 'lowpass'; q.frequency.value = 700; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05, t + 2.5); g.gain.linearRampToValueAtTime(0.0001, t + 8.5); o.connect(q); q.connect(g); g.connect(bus); o.start(t); o.stop(t + 9); } if (k === 'day' || k === 'title' || k === 'camp') { const m = c[1 + Math.floor(Math.random() * (c.length - 1))] * 2; [0, 1.5, 3].forEach((at, n) => { if (Math.random() > 0.35) note(m * [1, 1.125, 1.5][(n + i) % 3], 0.9, { type: 'triangle', v: 0.035, at: at + Math.random() * 0.4, out: bus }); }); } };
  chord(); const T = [setInterval(chord, 6000)];
  if (S.crickets) T.push(setInterval(() => { if (Math.random() < 0.6) for (let n = 0; n < 4; n++) note(4100 + Math.random() * 200, 0.03, { type: 'sine', v: 0.012, at: n * 0.06, out: bus }); }, 700));
  if (S.birds) T.push(setInterval(() => { if (Math.random() < 0.4) { const f = 1700 + Math.random() * 1200; for (let n = 0; n < 3; n++) note(f, 0.09, { to: f * 1.3, type: 'sine', v: 0.018, at: n * 0.13, out: bus }); } }, 2600));
  if (S.crackle) T.push(setInterval(() => { if (Math.random() < 0.6) hiss(0.03, { f: 1500 + Math.random() * 2500, v: 0.08 }); }, 160));
  if (S.thunder) T.push(setInterval(() => { if (Math.random() < 0.45) sfx.thunder(); }, 6000)); if (S.pulse) T.push(setInterval(() => sfx.drum(), 900));
  amb = { k, stop() { T.forEach(clearInterval); const t = ac.currentTime; bus.gain.cancelScheduledValues(t); bus.gain.setValueAtTime(bus.gain.value, t); bus.gain.linearRampToValueAtTime(0, t + 1.2); setTimeout(() => { kill.forEach((n) => { try { n.stop(); } catch { /* stopped */ } }); bus.disconnect(); }, 1400); } };
}
document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : ac.resume(); });

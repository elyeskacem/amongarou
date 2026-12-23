// Connects a Room to live sockets. Both hosts (Cloudflare and Node) use this.
import { Room } from './room.js';
import { cleanName, MAX_PLAYERS } from '../public/shared/rules.js';

const TICK = 50, MAX_BYTES = 1024, MAX_PER_SECOND = 45;
const secureRandom = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;

export class Session {
  constructor({ code, announce = () => {}, onEmpty = () => {} }) {
    this.code = code; this.announce = announce; this.onEmpty = onEmpty;
    this.sockets = new Map(); this.timer = null; this.lastPost = 0; this.dirty = true; this.wasOpen = false;
    this.room = new Room({ code, now: Date.now(), random: secureRandom, send: (id, m) => this.send(id, m), drop: (id, why) => this.drop(id, why), onChange: () => { this.dirty = true; } });
    this.emptySince = Date.now(); this.run();
  }
  run() { if (!this.timer) this.timer = setInterval(() => this.tick(), TICK); }
  tick() {
    const now = Date.now();
    try { this.room.tick(now); } catch (e) { console.error('tick failed', e?.stack || e); }
    if ((this.dirty && now - this.lastPost > 1500) || now - this.lastPost > 20000) this.post(now);
    if (this.sockets.size) this.emptySince = now;
    const wait = this.room.humans.some((p) => p.token) ? 300000 : 30000;
    if (now - this.emptySince > wait) this.close();
  }
  post(now) {
    this.lastPost = now; this.dirty = false;
    const r = this.room, open = r.settings.open && r.phase === 'lobby' && r.online.length > 0;
    if (!open && !this.wasOpen) return; this.wasOpen = open;
    this.announce(open ? { code: this.code, host: r.players.get(r.host)?.name || '', n: r.list.length, max: MAX_PLAYERS, map: r.settings.map } : { code: this.code, gone: true });
  }
  close() { clearInterval(this.timer); this.timer = null; this.closed = true; if (this.wasOpen) this.announce({ code: this.code, gone: true }); this.onEmpty(); }
  send(id, m) { const s = this.sockets.get(id); if (s) try { s.send(JSON.stringify(m)); } catch { /* the close event will follow */ } }
  drop(id, why) { const s = this.sockets.get(id); if (!s) return; this.sockets.delete(id); try { s.send(JSON.stringify({ t: 'bye', why })); s.close(4001, why); } catch { /* already gone */ } }

  // `sock` needs send(text) and close(code, reason). Returns handlers for its events.
  attach(sock, { name, look, token }) {
    const p = this.room.phase && this.room.join({ name: cleanName(name), look, token, newToken: crypto.randomUUID() });
    if (!p) { sock.send(JSON.stringify({ t: 'bye', why: 'full' })); sock.close(4002, 'full'); return null; }
    const old = this.sockets.get(p.id); this.sockets.set(p.id, sock);
    if (old && old !== sock) try { old.send(JSON.stringify({ t: 'bye', why: 'elsewhere' })); old.close(4003, 'elsewhere'); } catch { /* already gone */ }
    this.room.welcome(p); this.run();
    let count = 0, since = Date.now();
    return {
      message: (raw) => {
        if (typeof raw !== 'string' || raw.length > MAX_BYTES || this.sockets.get(p.id) !== sock) return;
        const now = Date.now(); if (now - since > 1000) { since = now; count = 0; }
        if (++count > MAX_PER_SECOND) return;
        let m; try { m = JSON.parse(raw); } catch { return; }
        this.room.now = Math.max(this.room.now, now);
        this.room.message(p.id, m);
        if (m?.t === 'leave') { this.sockets.delete(p.id); sock.close(1000, 'left'); }
      },
      close: () => { if (this.sockets.get(p.id) === sock) { this.sockets.delete(p.id); this.room.lost(p.id); } },
    };
  }
}
export function newCode(letters) { const b = crypto.getRandomValues(new Uint8Array(4)); return [...b].map((v) => letters[v % letters.length]).join(''); }
export function readHello(url) {
  let look; try { look = JSON.parse(url.searchParams.get('look') || '{}'); } catch { look = {}; }
  return { name: url.searchParams.get('name') || '', look, token: url.searchParams.get('token') || '' };
}

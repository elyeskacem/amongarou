// One socket to one room, with quiet reconnects.
import { store } from './dom.js';
export class Net {
  constructor(on) { this.on = on; this.ws = null; this.code = null; this.tries = 0; }
  join(code, me) { this.close(); this.code = code; this.me = me; this.stopped = false; this.tries = 0; this.open(); }
  open() {
    const u = new URL('/ws/' + this.code, location.href); u.protocol = u.protocol.replace('http', 'ws'); u.searchParams.set('name', this.me.name); u.searchParams.set('look', JSON.stringify(this.me.look)); const tk = store.get('seat:' + this.code); if (tk) u.searchParams.set('token', tk);
    const ws = (this.ws = new WebSocket(u)); let greeted = false; clearTimeout(this.slow); this.slow = setTimeout(() => !greeted && ws.close(), 9000);
    ws.onmessage = (e) => { if (this.ws !== ws) return; let m; try { m = JSON.parse(e.data); } catch { return; } this.seen = performance.now(); if (m.t === 'welcome') { greeted = true; this.tries = 0; store.set('seat:' + this.code, m.token); this.on({ t: 'online' }); } if (m.t === 'bye') { this.stopped = true; store.del('seat:' + this.code); } this.on(m); };
    ws.onclose = () => { if (this.ws !== ws) return; this.ws = null; if (this.stopped) return; this.on({ t: 'offline', tries: this.tries }); if (this.tries++ > 40) { this.stopped = true; return this.on({ t: 'bye', why: 'network' }); } clearTimeout(this.timer); this.timer = setTimeout(() => this.open(), Math.min(4000, 350 * this.tries)); };
  }
  nudge() { if (!this.stopped && this.code && !this.ws) { clearTimeout(this.timer); this.open(); } else if (this.ws?.readyState === 1) { const w = this.ws, t = performance.now(); this.send({ t: 'ping' }); setTimeout(() => { if (this.ws === w && (this.seen || 0) < t) w.close(), w.onclose(); }, 2500); } }
  send(m) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)); }
  leave() { this.send({ t: 'leave' }); store.del('seat:' + this.code); this.close(); }
  close() { this.stopped = true; clearTimeout(this.timer); clearTimeout(this.slow); const w = this.ws; this.ws = null; this.code = null; try { w?.close(); } catch { /* closed */ } }
}

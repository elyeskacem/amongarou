// Cloudflare host. Each room is one Durable Object, so everyone in it talks to the same place.
import { DurableObject } from 'cloudflare:workers';
import { Session, newCode, readHello } from './session.js';
import { CODE_LETTERS, cleanCode } from '../public/shared/rules.js';

const json = (v, status = 200) => new Response(JSON.stringify(v), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export class GameRoom extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.session = null; }
  async open(code) {
    if (this.session && !this.session.closed) return false;
    const directory = this.env.DIRECTORY.get(this.env.DIRECTORY.idFromName('all'));
    this.session = new Session({ code, announce: (row) => this.ctx.waitUntil(directory.put(row).catch(() => {})), onEmpty: () => { this.session = null; } });
    return true;
  }
  async fetch(request) {
    const { 0: client, 1: server } = new WebSocketPair();
    server.accept();
    if (!this.session) { server.send(JSON.stringify({ t: 'bye', why: 'missing' })); server.close(4004, 'missing'); return new Response(null, { status: 101, webSocket: client }); }
    const h = this.session.attach(server, readHello(new URL(request.url)));
    if (h) {
      server.addEventListener('message', (e) => h.message(e.data));
      server.addEventListener('close', () => { h.close(); try { server.close(); } catch { /* closed */ } });
      server.addEventListener('error', () => h.close());
    }
    return new Response(null, { status: 101, webSocket: client });
  }
}

// The list of open rooms on the home screen. Rows expire unless a room keeps renewing them.
export class Directory extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.rows = new Map(); }
  async put(row) { if (row.gone) this.rows.delete(row.code); else this.rows.set(row.code, { ...row, at: Date.now() }); }
  async list() { const now = Date.now(); for (const [k, r] of this.rows) if (now - r.at > 45000) this.rows.delete(k); return [...this.rows.values()].slice(0, 30).map(({ at, ...r }) => r); }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const room = (code) => env.ROOMS.get(env.ROOMS.idFromName(code));
    if (url.pathname === '/api/rooms') return json(await env.DIRECTORY.get(env.DIRECTORY.idFromName('all')).list());
    if (url.pathname === '/api/new' && request.method === 'POST') {
      for (let i = 0; i < 8; i++) { const code = newCode(CODE_LETTERS); if (await room(code).open(code)) return json({ code }); }
      return json({ error: 'busy' }, 503);
    }
    if (url.pathname.startsWith('/ws/')) {
      const code = cleanCode(url.pathname.slice(4)), origin = request.headers.get('Origin');
      if (request.headers.get('Upgrade') !== 'websocket' || code.length !== 4) return json({ error: 'bad request' }, 400);
      if (origin && new URL(origin).host !== url.host) return json({ error: 'forbidden' }, 403);
      return room(code).fetch(request);
    }
    return env.ASSETS ? env.ASSETS.fetch(request) : json({ error: 'not found' }, 404);
  },
};

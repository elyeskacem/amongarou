// Plain Node host, for playing on a home network or any server that runs Node 20+.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { Session, newCode, readHello } from '../src/session.js';
import { CODE_LETTERS, cleanCode } from '../public/shared/rules.js';

const root = fileURLToPath(new URL('../public/', import.meta.url)), port = Number(process.env.PORT) || 8787;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
const rooms = new Map(), open = new Map();

export const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x'), json = (v, s = 200) => { res.writeHead(s, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(v)); };
  if (url.pathname === '/api/rooms') return json([...open.values()].slice(0, 30));
  if (url.pathname === '/api/new' && req.method === 'POST') {
    let code; do code = newCode(CODE_LETTERS); while (rooms.has(code));
    rooms.set(code, new Session({ code, announce: (r) => (r.gone ? open.delete(r.code) : open.set(r.code, r)), onEmpty: () => rooms.delete(code) }));
    return json({ code });
  }
  let path; try { path = normalize(decodeURIComponent(url.pathname)); } catch { return json({ error: 'bad path' }, 400); }
  const file = join(root, path === '/' ? 'index.html' : path);
  if (!file.startsWith(root)) return json({ error: 'forbidden' }, 403);
  const give = async (f) => { const body = await readFile(f); res.writeHead(200, { 'content-type': types[extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' }); res.end(body); };
  try { await give(file); } catch { if (extname(path)) return json({ error: 'not found' }, 404); await give(join(root, 'index.html')); }
});
const wss = new WebSocketServer({ noServer: true, maxPayload: 4096 });
server.on('upgrade', (req, socket, head) => {
  const url = new URL(req.url, 'http://x'), code = cleanCode(url.pathname.slice(4));
  let from = null; try { from = req.headers.origin && new URL(req.headers.origin).host; } catch { from = 'bad'; }
  if (!url.pathname.startsWith('/ws/') || (from && from !== req.headers.host)) return socket.destroy();
  wss.handleUpgrade(req, socket, head, (ws) => {
    const s = rooms.get(code);
    if (!s) { ws.send(JSON.stringify({ t: 'bye', why: 'missing' })); return ws.close(4004, 'missing'); }
    const h = s.attach(ws, readHello(url)); if (!h) return;
    ws.on('message', (d, bin) => !bin && h.message(d.toString())); ws.on('close', h.close); ws.on('error', h.close);
  });
});
server.listen(port, () => console.log(`The Last Flight is ready on http://localhost:${port}`));

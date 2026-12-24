import { Game } from './game.js';
import { Net } from './net.js';
import { S, reset, player } from './state.js';
import { h, toast, hush, closeSheet, swap, $, store } from './dom.js';
import * as V from './screens.js';
import { sfx, unlock } from './audio.js';
import { cleanCode, ROLES, PHASE as P } from '../shared/rules.js';

let view = null, bar = null; const game = new Game($('view'), $('over'), (m) => net.send(m)), net = new Net(receive);
const app = {
  send: (m) => net.send(m),
  async create() { try { const r = await (await fetch('/api/new', { method: 'POST' })).json(); if (!r.code) throw 0; app.join(r.code); } catch { toast('The server did not answer. Try again.'); } },
  join(code) { S.code = code; history.replaceState(null, '', '/r/' + code); net.join(code, V.me); },
  leave() { net.leave(); go(null); },
};
V.attach(app);
function go(code) { reset(); view?.end?.(); view = null; closeSheet(); swap(document.querySelector('.offline')?.parentNode === document.body ? h('i') : h('i')); bar?.remove(); bar = null; history.replaceState(null, '', code ? '/r/' + code : '/'); V.home(code || ''); }
const SCREEN = { [P.LOBBY]: V.lobby, [P.INTRO]: V.story, [P.ROLE]: V.role, [P.DAY]: V.hud, [P.NIGHT]: V.hud, [P.ESCAPE]: V.hud, [P.MEETING]: V.meeting, [P.VERDICT]: V.verdict, [P.SIGNAL]: V.signal, [P.END]: V.ending };
let shown = '';
function show() { const key = S.g.ph + S.g.day; if (!S.room || !SCREEN[S.g.ph] || key === shown) return; shown = key; view?.end?.(); closeSheet(); document.activeElement?.blur?.(); view = SCREEN[S.g.ph](game); game.onPage = view.page; game.page = -1; }
const soon = (m, ks) => { const n = performance.now(); for (const k of ks) m[k] = m[k] ? n + m[k] : 0; return m; };

function receive(m) {
  switch (m.t) {
    case 'welcome': S.id = m.id; S.code = m.code; if (S.g.ph === 'none') shown = ''; break;
    case 'online': S.offline = false; bar?.remove(); bar = null; break;
    case 'offline': S.offline = true; if (S.room && !bar) bar = document.body.appendChild(h('div.offline', { role: 'status' }, 'Connection lost. Getting you back in.')); else if (!S.room && m.tries === 0) toast('Can\'t reach the room yet. Still trying.'); break;
    case 'bye': { const why = { missing: 'That room does not exist any more.', full: 'That room is full.', kicked: 'The host removed you from the room.', elsewhere: 'You opened this game in another tab.', network: 'The connection could not be restored.' }[m.why] || 'You left the room.'; net.close(); shown = ''; go(null); toast(why); break; }
    case 'room': S.room = m; show(); view?.room?.(); break;
    case 'g': { const was = S.g.ph; S.g = m; const n = performance.now(); S.endAt = m.left < 0 ? n + 1e9 : n + m.left; S.totalMs = m.total; if (was !== m.ph) { if (m.ph === P.MEETING) { S.voted.clear(); S.myVote = null; S.verdict = null; S.chat = []; } if (m.ph === P.LOBBY) { S.priv = {}; S.chat = was === P.END ? [] : S.chat; S.result = null; } if (m.ph === P.INTRO) { S.result = null; S.chat = []; } } show(); view?.state?.(); break; }
    case 'me': S.priv = soon(m, ['bite', 'search', 'sab', 'turn', 'stun', 'breath']); view?.priv?.(); break;
    case 's': game.snap(m.p); break;
    case 'pos': game.place(m); break;
    case 'ev': game.event(m); if (m.k === 'board') toast(`${player(m.id)?.name} is on board. ${m.n} of ${m.of} safe.`, true); if (m.k === 'clear') toast('The static is gone.', true); break;
    case 'emote': game.emote(m.id, m.e); break;
    case 'chat': S.chat.push(m); if (S.chat.length > 150) S.chat.shift(); view?.chat?.(m); break;
    case 'log': S.chat = m.chat; view?.chat?.(); break;
    case 'meet': S.meet = m; S.voted = new Set(m.voted); if (S.voted.has(S.id) && S.myVote === null) S.myVote = 'skip'; shown = ''; show(); break;
    case 'voted': S.voted.add(m.id); view?.voted?.(); break;
    case 'verdict': S.verdict = m; view?.verdict?.(); break;
    case 'end': S.result = m; hush(); view?.end && S.g.ph === P.END && view.end(); break;
    case 'note': toast(m.m, m.good); if (!m.good) sfx.no(); break;
    case 'read': toast(m.inf ? `${player(m.id)?.name} is infected.` : `${player(m.id)?.name} is clean.`, !m.inf); sfx.reveal(); break;
    case 'fixed': game.stage.burst(game.me.x, game.me.y - 8, 16, (i) => ({ z: 10, vx: Math.cos(i) * 40, vy: Math.sin(i) * 18, vz: 34, g: 60, life: 0.8, c: i % 2 ? '#5dffe0' : '#ffd36b', s: 2, glow: 1 })); toast(S.priv.role === 'infected' && S.priv.alive ? 'Nobody noticed. That repair did nothing.' : S.g.ph === P.NIGHT ? 'Repair done. It counts double.' : 'Repair done.', true); break;
    case 'died': closeSheet(); game.busy = null; game.stage.kick(8); toast({ bitten: 'You were bitten. You are a ghost now.', guilt: 'They were healthy. The guilt was too much.', shot: 'You were shot.', voted: 'They voted you out.', vanished: 'You vanished.' }[m.how] || 'You are out.'); break;
  }
}
// keep the interface above an on-screen keyboard
const fit = () => { const v = window.visualViewport; document.documentElement.style.setProperty('--vh', (v ? v.height : innerHeight) + 'px'); if (v && v.offsetTop) scrollTo(0, 0); }; fit(); window.visualViewport?.addEventListener('resize', fit); addEventListener('resize', fit);
document.addEventListener('visibilitychange', () => { if (!document.hidden) net.nudge(); }); addEventListener('online', () => net.nudge()); addEventListener('pointerdown', unlock, { passive: true }); addEventListener('keydown', unlock);
document.addEventListener('dblclick', (e) => e.preventDefault());

const invited = cleanCode((location.pathname.match(/^\/r\/([A-Za-z]{4})/) || [])[1]);
if (invited && store.get('seat:' + invited) && V.me.name) { V.home(invited); app.join(invited); } else go(invited || null);
let last = performance.now(); (function loop(now) { requestAnimationFrame(loop); if (document.hidden) return; const dt = Math.max(0, Math.min(0.1, (now - last) / 1000 || 0.016)); last = now; try { game.frame(dt); view?.frame?.(); } catch (e) { if (!loop.told) { loop.told = true; console.error(e); } } })(last);
window.__tlf = { S, game, net };

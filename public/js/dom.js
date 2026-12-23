// Small helpers for the interface. Text always goes in as text, never as HTML.
import { iconEl } from './art/icons.js';
import { sfx, unlock } from './audio.js';
export function h(tag, props, ...kids) {
  const [name, ...cls] = tag.split('.'), el = document.createElement(name || 'div'); if (cls.length) el.className = cls.join(' ');
  for (const [k, v] of Object.entries(props || {})) { if (v === undefined || v === null || v === false) continue; if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (k === 'class') el.className += ' ' + v; else if (k === 'style') Object.assign(el.style, v); else if (k in el && k !== 'list' && typeof v !== 'string') el[k] = v; else el.setAttribute(k, v === true ? '' : v); }
  for (const c of kids.flat(3)) if (c !== null && c !== undefined && c !== false) el.append(c instanceof Node ? c : String(c)); return el;
}
export const btn = (label, onclick, o = {}) => h('button.btn' + (o.kind ? '.' + o.kind : ''), { type: 'button', disabled: !!o.disabled, 'aria-label': o.aria, onclick: (e) => { unlock(); sfx.click(); onclick(e); } }, o.icon && iconEl(o.icon, o.size || 24), label && h('span', null, label));
export const $ = (id) => document.getElementById(id);
export function swap(box, ...kids) { box.replaceChildren(...kids.flat().filter(Boolean)); return box; }
let toasts; export const hush = () => toasts?.replaceChildren(); export function toast(m, good) { toasts ||= document.body.appendChild(h('div.toasts', { role: 'status' })); const t = h('div.toast' + (good ? '.good' : ''), null, m); toasts.append(t); while (toasts.children.length > 3) toasts.firstChild.remove(); setTimeout(() => t.classList.add('out'), 3200); setTimeout(() => t.remove(), 3600); }
let open = null;
export function sheet(title, body, o = {}) { closeSheet(); const close = () => closeSheet(), last = document.activeElement; let armed = false; // only a press that began on the veil may close it, so the tap that opened a sheet never does
  const el = h('div.veil', { onpointerdown: (e) => { armed = e.target === el; }, onclick: (e) => e.target === el && armed && !o.stay && close() }, h('section.paper.modal' + (o.wide ? '.wide' : ''), { role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, h('header', null, h('h2', null, title), h('button.x', { type: 'button', 'aria-label': 'Close', onclick: () => { sfx.click(); close(); } }, '×')), body)); document.body.append(el); open = { el, onclose: o.onclose, last }; el.querySelector('.x').focus({ preventScroll: true }); return close; }
export function closeSheet() { if (!open) return; const o = open; open = null; o.el.remove(); o.onclose?.(); o.last?.focus?.({ preventScroll: true }); }
export const sheetOpen = () => !!open;
addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });
export const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('tlf:' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('tlf:' + k, JSON.stringify(v)); } catch { /* private mode */ } }, del(k) { try { localStorage.removeItem('tlf:' + k); } catch { /* private mode */ } } };

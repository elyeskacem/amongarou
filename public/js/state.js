// Everything the client knows. The server only ever sends what this player may know.
export const S = { id: null, code: null, room: null, g: { ph: 'none' }, endAt: 0, totalMs: 0, priv: {}, chat: [], ghostChat: [], voted: new Set(), meet: null, verdict: null, result: null, fxEnd: 0, offline: false, myVote: null, since: 0 };
export const player = (id) => S.room?.players.find((p) => p.id === id);
export const mine = () => player(S.id);
export const isHost = () => S.room?.host === S.id;
export const leftMs = () => Math.max(0, S.endAt - performance.now());
export function reset() { Object.assign(S, { id: null, code: null, room: null, g: { ph: 'none' }, priv: {}, chat: [], voted: new Set(), meet: null, verdict: null, result: null, offline: false, myVote: null }); }

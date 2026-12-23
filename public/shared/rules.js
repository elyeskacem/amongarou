// Every number that shapes a game lives here, shared by the server and the browser.

export const MIN_PLAYERS = 4;
export const MAX_PLAYERS = 10;

export const PHASE = {
  LOBBY: 'lobby', INTRO: 'intro', ROLE: 'role', DAY: 'day', NIGHT: 'night',
  MEETING: 'meeting', VERDICT: 'verdict', SIGNAL: 'signal', ESCAPE: 'escape', END: 'end',
};

// Seconds
export const TIME = {
  intro: 26, role: 9, day: 70, night: 45, meeting: 60, verdict: 9, signal: 5, escape: 40,
  nightGrace: 4,       // beasts cannot turn before this
  packFed: 6,          // the night ends this soon after the pack has fed
};
export const PACE = { quick: 0.8, normal: 1, relaxed: 1.35 };
export const LAST_NIGHT = 3; // when a fourth night falls, the beasts win

export const SPEED = { human: 88, beast: 108, ghost: 124, spores: 0.6 };
export const SIGHT = { day: 260, fog: 74, night: 66, scout: 118, beast: 118, escape: 120 };
export const REACH = { use: 26, person: 30, bite: 21, shot: 78, board: 40 };

export const KILL_COOLDOWN = 9;
export const SEARCH_COOLDOWN = 3;
export const STUN = 3;
export const HIDE_MAX = 15;     // seconds a survivor can hold their breath
export const HIDE_REST = 5;     // seconds before a spot can be used again
export const TASK_MIN = 1.8;    // seconds; a faster finish is refused
export const TASKS_HELD = 2;

export const SABOTAGE = {
  fog:    { name: 'Fog',    secs: 18, text: 'Fog rolls in. Nobody can see far.' },
  static: { name: 'Static', secs: 999, text: 'The radio is jammed. Repairs stop until someone clears it.' },
  spores: { name: 'Spores', secs: 12, text: 'Red spores fill the air. Survivors slow down.' },
};
export const SABOTAGE_COOLDOWN = 24;

export const ROLES = {
  survivor: {
    name: 'Survivor', team: 'crew', min: 0,
    line: 'Fix the radio and get off this island.',
    how: ['Do the repairs marked on your screen.', 'At night, hide, or work for double.', 'At the campfire, vote out the infected.'],
  },
  infected: {
    name: 'Infected', team: 'beast', min: 0,
    line: 'Blend in by day. Hunt by night. Nobody leaves.',
    how: ['Pretend to do repairs. Yours count for nothing.', 'By day, use fog, static and spores to slow them.', 'By night, turn into a beast out of sight, then bite.'],
  },
  seer: {
    name: 'Seer', team: 'crew', min: 4,
    line: 'You can see the sickness in a person.',
    how: ['Once a day, stand next to someone and read them.', 'You learn if they are infected. Only you know.', 'Speak up too early and the beasts will come for you.'],
  },
  doctor: {
    name: 'Doctor', team: 'crew', min: 5,
    line: 'One dose a day. Choose who gets it.',
    how: ['Once a day, stand next to someone and treat them.', 'They survive one bite during the next night.', 'You can treat yourself when nobody is near.'],
  },
  hunter: {
    name: 'Hunter', team: 'crew', min: 5,
    line: 'One flare gun. One shot. Make it count.',
    how: ['At night, fire at the nearest figure in front of you.', 'Hit an infected and they die.', 'Hit a healthy survivor and you die instead.'],
  },
  mechanic: {
    name: 'Mechanic', team: 'crew', min: 6,
    line: 'You kept planes flying. A radio is easy.',
    how: ['Your repairs count double.', 'You can clear static from anywhere on the map.', 'Stay alive. The group needs you.'],
  },
  scout: {
    name: 'Scout', team: 'crew', min: 7,
    line: 'Your eyes are used to the dark.',
    how: ['At night you see almost twice as far.', 'Watch who walks off alone at dusk.', 'Tell the campfire what you saw.'],
  },
  castaway: {
    name: 'Castaway', team: 'solo', min: 7,
    line: 'You have lived here for years. You are not leaving.',
    how: ['You win alone if the campfire votes you out.', 'Act guilty, but not too guilty.', 'If you die any other way, you lose.'],
  },
};
export const SPECIALS = ['seer', 'doctor', 'hunter', 'mechanic', 'scout', 'castaway'];

export const infectedFor = (n) => (n >= 10 ? 3 : n >= 7 ? 2 : 1);
export const biteQuota = (beasts, day) => (day === 1 ? 1 : Math.min(2, Math.max(1, beasts))); // the first night is gentler
// Repairs needed per healthy survivor. Tuned with test/sim.mjs so both sides win about as often.
const EFFORT = { 4: 7.5, 5: 11.5, 6: 15, 7: 11.5, 8: 13, 9: 15, 10: 13 };
export const radioGoal = (n, infected) => Math.round((n - infected) * (EFFORT[n] || 10));

export const COLORS = [
  { id: 'ember',  name: 'Ember',  c: ['#7a2230', '#c23b3b', '#ef6a4c'] },
  { id: 'ocean',  name: 'Ocean',  c: ['#1c3a72', '#2f67b5', '#5aa2e8'] },
  { id: 'palm',   name: 'Palm',   c: ['#1f5136', '#358a4b', '#6cc45e'] },
  { id: 'sun',    name: 'Sun',    c: ['#a3601a', '#e2a02e', '#ffd75e'] },
  { id: 'orchid', name: 'Orchid', c: ['#54246e', '#8f45b0', '#cc7de0'] },
  { id: 'coral',  name: 'Coral',  c: ['#a33c5e', '#e86d8a', '#ffa8b2'] },
  { id: 'lagoon', name: 'Lagoon', c: ['#125a63', '#1f9a9c', '#5fdcc9'] },
  { id: 'bone',   name: 'Bone',   c: ['#8d8478', '#d3cbb8', '#fbf6e6'] },
  { id: 'cocoa',  name: 'Cocoa',  c: ['#45281f', '#7d4c33', '#b27a50'] },
  { id: 'ash',    name: 'Ash',    c: ['#262a3a', '#474e66', '#77819c'] },
];
export const HATS = ['none', 'pilot', 'beanie', 'cap', 'bandana', 'straw', 'goggles', 'bun', 'curls', 'long'];
export const SKINS = ['#f6d2b0', '#e6b088', '#c98a5e', '#9a6240', '#6b4130'];
export const HAIRS = ['#2a1c22', '#5b3324', '#a8622f', '#e3b35a', '#b8bcc8', '#b33b2e'];
export const EMOTES = ['wave', 'alert', 'ask', 'heart', 'laugh', 'point'];

export const cleanName = (s) => String(s ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 12);
export const cleanCode = (s) => String(s ?? '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
export const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export function cleanLook(l) {
  const pick = (v, n) => (Number.isInteger(v) && v >= 0 && v < n ? v : 0);
  return { color: pick(l?.color, COLORS.length), hat: pick(l?.hat, HATS.length), skin: pick(l?.skin, SKINS.length), hair: pick(l?.hair, HAIRS.length) };
}

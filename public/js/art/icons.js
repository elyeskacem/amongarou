// 12x12 icons drawn as text. Each letter is a colour.
const P = { k: '#1a1626', w: '#fbf6e6', g: '#98a3b3', d: '#474d62', r: '#d7263d', o: '#ff8a3c', y: '#ffd36b', m: '#5fdcc9', b: '#5aa2e8', n: '#8a5a3a', p: '#cc7de0', e: '#6cc45e' };
const I = {
  wrench: ['........ww..', '.......wg...', '.......wg..w', '.......wggww', '......wgggg.', '.....wgg....', '....wgg.....', '...wgg......', '..wgg.......', '.wgg........', '.wg.........', '............'],
  hide: ['............', '....eeee....', '..eeeeeeee..', '.eeemmeeeee.', '.eeeeeeemme.', 'eemeeeeeeeee', 'eeekkkkkkeee', 'eekwkkkkwkee', 'eekwkkkkwkee', 'eeekkkkkkeee', '.eeekkkkeee.', '............'],
  out: ['............', '.nnnnnn.....', '.nkkkkn.....', '.nkkkkn..w..', '.nkkkkn..ww.', '.nkkwwwwwwww', '.nkkwwwwwwww', '.nkkkkn..ww.', '.nkkkkn..w..', '.nkkkkn.....', '.nnnnnn.....', '............'],
  bite: ['............', '.rrrrrrrrrr.', 'rrwrwwrwwrrr', 'r.w.ww.w.w.r', 'r...ww.....r', 'r..........r', 'r..........r', 'r....ww....r', 'r.w.www.w..r', 'rrwrwwwrwrrr', '.rrrrrrrrrr.', '............'],
  search: ['...gggg.....', '..g....g....', '.g..w...g...', '.g.w....g...', '.g......g...', '.g......g...', '..g....g....', '...ggggnn...', '.......nnn..', '........nnn.', '.........nn.', '............'],
  eye: ['............', '............', '...mmmmmm...', '..mwwwwwwm..', '.mwwwkkwwwm.', 'mwwwkkykwwwm', 'mwwwkkkkwwwm', '.mwwwkkwwwm.', '..mwwwwwwm..', '...mmmmmm...', '............', '............'],
  pill: ['............', '....gggg....', '....gddg....', '...gggggg...', '..wwwwwwww..', '..wwwrrwww..', '..wwwrrwww..', '..wrrrrrrw..', '..wrrrrrrw..', '..wwwrrwww..', '..wwwrrwww..', '..gggggggg..'],
  flare: ['.........y..', '......y.yoy.', '.......yoroy', '......y.yoy.', 'oooooooo.y..', 'orrrrrroo...', 'orrrrrroo...', '..kkrr......', '..kk.r......', '.kkk.r......', '.kkk........', '............'],
  beast: ['.d........d.', '.dd......dd.', '.ddd.rr.ddd.', '.dddrrrrddd.', '.dddddddddd.', 'dddddddddddd', 'ddyyddddyydd', 'dddyddddyddd', '.dddddddddd.', '..ddkkkkdd..', '...wkwwkw...', '....dddd....'],
  person: ['....nnnn....', '...nnnnnn...', '...nwwwwn...', '...wkwwkw...', '...wwwwww...', '....wwww....', '..bbbbbbbb..', '.bbbbwwbbbb.', '.bbbbwwbbbb.', '.wbbbbbbbbw.', '...dd..dd...', '...kk..kk...'],
  fog: ['............', '....gggg....', '..ggwwwwgg..', '.gwwwwwwwwg.', 'gwwwwwwwwwwg', '............', 'wwwwwwwww.ww', '............', '.www.wwwwwww', '............', 'wwwwww.wwww.', '............'],
  static: ['......r.....', '....r.r.r...', '.....rrr....', '......w.....', '.....www....', '.....w.w....', '....ww.ww...', '....w.w.w...', '...ww.w.ww..', '...w..w..w..', '..wwwwwwwww.', '............'],
  spores: ['....rr......', '...rrrr..r..', '..rroorr....', '..rroorr..o.', '...rrrr.....', '.o..rr...r..', '.....e......', '...e.e..o...', '....ee......', '.r...e.e....', '.....ee..r..', '.....e......'],
  map: ['............', 'nnnnnnnnnnnn', 'nwwwwwwwwwwn', 'nwwwewwwwwwn', 'nweeeewwrwrn', 'nweeewwwwrwn', 'nwwwewwwrwrn', 'nwwwwkwkwwwn', 'nwkwkwwwwwwn', 'nwwwwwwwwwwn', 'nnnnnnnnnnnn', '............'],
  smile: ['...yyyyyy...', '.yyyyyyyyyy.', '.yyyyyyyyyy.', 'yyykyyyykyyy', 'yyykyyyykyyy', 'yyyyyyyyyyyy', 'yyyyyyyyyyyy', 'yykyyyyyykyy', 'yyykkkkkkyyy', '.yyyyyyyyyy.', '.yyyyyyyyyy.', '...yyyyyy...'],
  sound: ['............', '.....w...w..', '....ww....w.', '...www..w.w.', 'wwwwww...w.w', 'wwwwww...w.w', 'wwwwww...w.w', 'wwwwww...w.w', '...www..w.w.', '....ww....w.', '.....w...w..', '............'],
  mute: ['............', '.....w......', '....ww......', '...www.r..r.', 'wwwwww.rrrr.', 'wwwwww..rr..', 'wwwwww..rr..', 'wwwwww.rrrr.', '...www.r..r.', '....ww......', '.....w......', '............'],
  crown: ['............', '............', '.y...yy...y.', '.yy..yy..yy.', '.yyyyyyyyyy.', '.yyyyyyyyyy.', '.yyryybyyry.', '.yyyyyyyyyy.', '.oooooooooo.', '............', '............', '............'],
  skull: ['............', '...wwwwww...', '..wwwwwwww..', '.wwwwwwwwww.', '.wkkkwwkkkw.', '.wkkkwwkkkw.', '.wwwwkkwwww.', '..wwwwwwww..', '...wkwkww...', '...wkwkww...', '............', '............'],
  wave: ['............', '....w.w.....', '..w.w.w.w...', '..w.w.w.w...', '..w.w.w.w...', '..wwwwwww.w.', '..wwwwwwwww.', '..wwwwwwww..', '...wwwwww...', '....wwww....', '............', '............'],
  alert: ['............', '.....rr.....', '....rrrr....', '....rrrr....', '....rrrr....', '.....rr.....', '.....rr.....', '.....rr.....', '............', '.....rr.....', '.....rr.....', '............'],
  ask: ['............', '...bbbbbb...', '..bb....bb..', '..bb....bb..', '........bb..', '.......bb...', '.....bbb....', '.....bb.....', '............', '.....bb.....', '.....bb.....', '............'],
  heart: ['............', '..rrr..rrr..', '.rrorrrrrrr.', '.rorrrrrrrr.', '.rrrrrrrrrr.', '.rrrrrrrrrr.', '..rrrrrrrr..', '...rrrrrr...', '....rrrr....', '.....rr.....', '............', '............'],
  laugh: ['...yyyyyy...', '.yyyyyyyyyy.', '.ykyyyyyyky.', 'yykkyyyykkyy', 'yykyyyyyykyy', 'ybyyyyyyyyby', 'ybykkkkkkyby', 'ybykwwwwkyby', 'yyykrrrrkyyy', '.yyykrrkyyy.', '.yyyykkyyyy.', '...yyyyyy...'],
  point: ['............', '............', '.....ww.....', '....www.....', 'nnnwwwwwwwww', 'nnnwwwwwwwww', 'nnnwwwww....', 'nnnwwwwww...', 'nnnwwwww....', '...wwwww....', '............', '............'],
  bot: ['.....rr.....', '......g.....', '..gggggggg..', '..gddddddg..', '..gdmddmdg..', '..gdmddmdg..', '..gddddddg..', '..gdwwwwdg..', '..gggggggg..', '...g....g...', '..ggg..ggg..', '............'],
  radio: ['.g.........g', '..g...r...g.', 'g.g..rrr..g.', 'g.g...r...g.', '..g...w...g.', '.g...www...g', '.....w.w....', '....ww.ww...', '....w.w.w...', '...ww.w.ww..', '...w.www.w..', '..wwwwwwwww.'],
  boat: ['......w.....', '......ww....', '......www...', '......wwww..', '......wwwww.', '......w.....', '.rrrrrrrrrrr', '.bbbbbbbbbb.', '..bbbbbbbb..', '............', 'm.mm.mm.mm.m', '............'],
  lock: ['............', '....gggg....', '...gg..gg...', '...g....g...', '..yyyyyyyy..', '..yyykkyyy..', '..yyykkyyy..', '..yyyykyyy..', '..yyyyyyyy..', '..oooooooo..', '............', '............'],
  sun: ['.....yy.....', '.y...yy...y.', '..y......y..', '....oooo....', '...oyyyyo...', 'yy.oyyyyo.yy', 'yy.oyyyyo.yy', '...oyyyyo...', '....oooo....', '..y......y..', '.y...yy...y.', '.....yy.....'],
  moon: ['....www.....', '..wwww......', '.wwww....y..', '.www........', 'wwww........', 'wwww......y.', 'wwww........', 'wwwww.......', '.wwwww....w.', '.wwwwwwwwww.', '..wwwwwwww..', '....wwww....'],
  zzz: ['............', '......wwwww.', '.........w..', '........w...', '.......w....', '......wwwww.', '.wwww.......', '...w........', '..w.........', '.wwww.......', '............', '............'],
};
export const iconNames = Object.keys(I);
const made = new Map();
export function icon(name, scale = 3) {
  const key = name + scale; if (!made.has(key)) {
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 12 * scale;
    (I[name] || I.ask).forEach((r, y) => [...r].forEach((ch, x) => { if (P[ch]) { g.fillStyle = P[ch]; g.fillRect(x * scale, y * scale, scale, scale); } })); made.set(key, c);
  }
  return made.get(key);
}
// A fresh element each time, for the DOM.
export function iconEl(name, px = 24) { const s = icon(name, 4), c = document.createElement('canvas'); c.width = c.height = 48; c.getContext('2d').drawImage(s, 0, 0); c.className = 'ico'; c.style.width = c.style.height = px + 'px'; c.setAttribute('aria-hidden', 'true'); return c; }

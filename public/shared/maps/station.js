import { T } from '../world.js';
// Where the flowers came from. Somebody was growing them under the ice.
export default {
  id: 'station', name: 'Station Nine', theme: 'snow', seed: 911, w: 1120, h: 832, shore: 22,
  blurb: 'Somebody was growing the flowers.',
  land: [[540, 410, 460, 330], [820, 420, 260, 300], [260, 500, 230, 230], [560, 660, 300, 130]],
  water: [[120, 200, 120, 90], [600, 800, 130, 60]],
  clearings: [[560, 432, 86, 56], [860, 640, 90, 44], [220, 560, 70, 44]],
  paths: [[9, 560, 432, 420, 420, 372, 330], [9, 560, 432, 560, 320, 580, 262], [9, 560, 432, 700, 420, 772, 380], [9, 560, 432, 660, 540, 860, 640], [8, 560, 432, 420, 520, 220, 560], [7, 860, 640, 900, 520, 860, 442], [7, 220, 560, 200, 440, 290, 330], [7, 660, 232, 740, 250, 800, 300]],
  dense: [[420, 640, 120, 60], [700, 600, 70, 50], [990, 330, 60, 90], [150, 420, 50, 70], [460, 200, 60, 50], [980, 560, 60, 70]],
  rooms: [
    { x: 240, y: 200, w: 200, h: 136, kind: 'tile', doors: [['s', 112, 40], ['w', 72, 40], ['e', 40, 40]] },
    { x: 500, y: 128, w: 176, h: 136, kind: 'metal', doors: [['s', 64, 40], ['w', 88, 40], ['e', 72, 40]] },
    { x: 760, y: 264, w: 208, h: 184, kind: 'metal', doors: [['w', 88, 48], ['s', 80, 48], ['n', 40, 40]] },
  ],
  props: [
    ['fire', 560, 440], ['lamp', 496, 410], ['lamp', 628, 412], ['crate', 500, 470], ['crate', 516, 476], ['drum', 624, 474], ['drum', 638, 478], ['snowcat', 700, 500], ['container', 440, 480, { v: 0.2 }], ['lamp', 470, 540],
    ['specimen', 268, 246], ['specimen', 296, 246], ['specimen', 324, 246], ['console', 372, 238], ['table', 300, 300], ['plant', 420, 318], ['locker', 412, 238], ['flower', 262, 306], ['flower', 408, 292],
    ['server', 530, 168], ['server', 552, 168], ['server', 574, 168], ['console', 624, 172], ['antenna', 712, 214], ['pipe', 532, 226], ['tank', 650, 244],
    ['bunk', 792, 304], ['bunk', 792, 338], ['locker', 836, 296], ['locker', 856, 296], ['table', 900, 346], ['sofa', 916, 420], ['plant', 948, 304], ['vent', 940, 372], ['table', 800, 422],
    ['heli', 860, 648], ['drum', 928, 640], ['lamp', 780, 616], ['lamp', 940, 676], ['container', 1000, 470, { v: 0.8 }], ['tent', 206, 536], ['flower', 180, 556], ['flower', 246, 582], ['flower', 164, 590], ['grave', 270, 540], ['grave', 286, 548], ['lamp', 300, 600], ['bones', 238, 604],
    ['icicle', 180, 300], ['icicle', 154, 330], ['icicle', 1010, 260], ['icicle', 420, 720], ['icicle', 730, 712], ['boat', 676, 806, { hidden: true }],
  ],
  scatter: [
    { k: 'pine', n: 70, on: [T.DENSE], gap: 27 }, { k: 'pine', n: 46, on: [T.GROUND], gap: 46 }, { k: 'icicle', n: 14, on: [T.SHORE, T.GROUND], gap: 50 }, { k: 'rock', n: 18, on: [T.GROUND, T.SHORE], gap: 40 }, { k: 'rock2', n: 8, on: [T.GROUND], gap: 60 }, { k: 'flower', n: 12, on: [T.DENSE], gap: 60 },
  ],
  stations: [
    { id: 'lab', x: 372, y: 250, task: 'lights', name: 'Unlock the lab files', place: 'the lab' }, { id: 'samples', x: 340, y: 312, task: 'herbs', name: 'Sort the samples', place: 'the lab' },
    { id: 'servers', x: 600, y: 180, task: 'circuit', name: 'Reboot the servers', place: 'the radio room' }, { id: 'dish', x: 712, y: 226, task: 'tune', name: 'Point the dish', place: 'the radio room' },
    { id: 'boiler', x: 636, y: 254, task: 'crank', name: 'Start the boiler pump', place: 'the radio room' }, { id: 'fusebox', x: 880, y: 290, task: 'circuit', name: 'Replace the fuses', place: 'the bunks' },
    { id: 'heater', x: 936, y: 384, task: 'fill', name: 'Refuel the heater', place: 'the bunks' }, { id: 'rotor', x: 866, y: 664, task: 'hammer', name: 'Free the frozen rotor', place: 'the helipad' },
    { id: 'dig', x: 216, y: 566, task: 'hammer', name: 'Break the ice core', place: 'the dig site' }, { id: 'crates', x: 470, y: 612, task: 'gather', name: 'Pull supplies from the melt', place: 'the south ice' },
  ],
  hides: [
    { id: 'h1', x: 270, y: 322, k: 'hidelocker' }, { id: 'h2', x: 520, y: 250, k: 'hidelocker' }, { id: 'h3', x: 852, y: 436, k: 'hidelocker' }, { id: 'h4', x: 430, y: 400, k: 'hidesnow' }, { id: 'h5', x: 740, y: 560, k: 'hidesnow' },
    { id: 'h6', x: 300, y: 640, k: 'hidesnow' }, { id: 'h7', x: 940, y: 540, k: 'hidesnow' }, { id: 'h8', x: 170, y: 496, k: 'hidesnow' }, { id: 'h9', x: 700, y: 300, k: 'hidesnow' },
  ],
  fire: { x: 560, y: 436 }, radio: { x: 620, y: 184 }, boat: { x: 640, y: 744 },
  spawns: [[530, 468], [548, 476], [570, 478], [590, 470], [606, 456], [506, 436], [518, 428], [602, 432], [540, 416], [580, 414]],
  places: [{ name: 'the fire', x: 560, y: 440 }, { name: 'the lab', x: 340, y: 270 }, { name: 'the radio room', x: 590, y: 200 }, { name: 'the bunks', x: 864, y: 360 }, { name: 'the helipad', x: 860, y: 640 }, { name: 'the dig site', x: 220, y: 560 }, { name: 'the south ice', x: 540, y: 680 }],
};

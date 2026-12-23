// The rescue ship. The flowers got here first.
const W = 1200, H = 640;
export default {
  id: 'ship', name: 'The Rescue Ship', theme: 'sea', seed: 77, w: W, h: H, shore: 0,
  blurb: 'Help arrived. So did the sickness.',
  land: [], paths: [], clearings: [], dense: [],
  floors: [{ x: 96, y: 176, w: 840, h: 304, kind: 'deck' }, { x: 936, y: 200, w: 40, h: 256, kind: 'deck' }, { x: 976, y: 232, w: 32, h: 192, kind: 'deck' }, { x: 1008, y: 272, w: 24, h: 112, kind: 'deck' }, { x: 64, y: 208, w: 32, h: 240, kind: 'deck' }],
  walls: [{ x: 96, y: 168, w: 840, h: 8 }, { x: 936, y: 192, w: 48, h: 8 }, { x: 976, y: 224, w: 40, h: 8 }, { x: 1008, y: 264, w: 32, h: 8 }, { x: 1008, y: 384, w: 32, h: 8 }, { x: 976, y: 424, w: 40, h: 8 }, { x: 936, y: 456, w: 48, h: 8 }, { x: 96, y: 480, w: 840, h: 8 }, { x: 64, y: 200, w: 32, h: 8 }, { x: 56, y: 208, w: 8, h: 240 }, { x: 64, y: 448, w: 32, h: 8 }],
  rooms: [
    { x: 120, y: 184, w: 168, h: 112, kind: 'grate', doors: [['e', 40, 40], ['s', 64, 40]] },
    { x: 328, y: 184, w: 176, h: 104, kind: 'tile', doors: [['s', 24, 40], ['s', 112, 40]] },
    { x: 672, y: 184, w: 200, h: 112, kind: 'carpet', doors: [['w', 48, 40], ['s', 80, 48]] },
    { x: 120, y: 368, w: 184, h: 104, kind: 'metal', doors: [['n', 72, 40], ['e', 32, 40]] },
    { x: 640, y: 376, w: 192, h: 96, kind: 'carpet', doors: [['n', 72, 48], ['w', 32, 40]] },
  ],
  props: [
    ['fire', 536, 372], ['lamp', 480, 340], ['lamp', 594, 344], ['funnel', 584, 260], ['crate', 484, 410], ['crate', 500, 416], ['barrel', 588, 416],
    ['tank', 156, 228], ['tank', 196, 228], ['pipe', 246, 222], ['pipe', 160, 284], ['drum', 268, 286], ['server', 140, 256],
    ['table', 372, 244], ['table', 440, 244], ['locker', 352, 214], ['locker', 480, 214], ['plant', 492, 276], ['drum', 344, 280],
    ['console', 716, 222], ['console', 756, 222], ['console', 796, 222], ['sofa', 706, 284], ['plant', 856, 222], ['table', 836, 284],
    ['bunk', 146, 404], ['bunk', 190, 404], ['bunk', 146, 440], ['bunk', 190, 460], ['locker', 284, 460], ['specimen', 236, 460], ['flower', 260, 456],
    ['sofa', 680, 412], ['sofa', 730, 412], ['table', 706, 446], ['plant', 660, 464], ['plant', 814, 410], ['table', 790, 452],
    ['lifeboat', 350, 474], ['lifeboat', 430, 474], ['winch', 910, 240], ['container', 890, 356, { v: 0.2 }], ['container', 890, 392, { v: 0.8 }], ['vent', 940, 432], ['vent', 330, 334], ['crane', 610, 330], ['barrel', 88, 250], ['barrel', 88, 264], ['lamp', 84, 420], ['lamp', 992, 268], ['flower', 96, 344], ['flower', 620, 312], ['flower', 872, 452], ['flower', 404, 328], ['boat', 1102, 366, { hidden: true }],
  ],
  scatter: [],
  stations: [
    { id: 'engine', x: 216, y: 240, task: 'crank', name: 'Turn over the engine', place: 'the engine room' }, { id: 'valves', x: 176, y: 290, task: 'fill', name: 'Bleed the fuel line', place: 'the engine room' },
    { id: 'galley', x: 406, y: 254, task: 'herbs', name: 'Sort the clean food', place: 'the galley' }, { id: 'bridge', x: 756, y: 234, task: 'lights', name: 'Enter the bridge code', place: 'the bridge' },
    { id: 'chart', x: 836, y: 292, task: 'tune', name: 'Find the coast guard', place: 'the bridge' }, { id: 'bunkfuse', x: 212, y: 424, task: 'circuit', name: 'Fix the cabin lights', place: 'the cabins' },
    { id: 'winchjob', x: 912, y: 252, task: 'hammer', name: 'Free the winch', place: 'the bow' }, { id: 'overboard', x: 992, y: 400, task: 'gather', name: 'Hook the floating crates', place: 'the bow' },
    { id: 'lounge', x: 752, y: 454, task: 'circuit', name: 'Repair the alarm', place: 'the lounge' }, { id: 'davit', x: 392, y: 460, task: 'hammer', name: 'Loosen the lifeboat', place: 'the lifeboats' },
  ],
  hides: [
    { id: 'h1', x: 262, y: 208, k: 'hidelocker' }, { id: 'h2', x: 330, y: 366, k: 'hidebarrel' }, { id: 'h3', x: 690, y: 214, k: 'hidelocker' }, { id: 'h4', x: 284, y: 404, k: 'hidelocker' }, { id: 'h5', x: 818, y: 460, k: 'hidelocker' },
    { id: 'h6', x: 948, y: 372, k: 'hidebarrel' }, { id: 'h7', x: 92, y: 316, k: 'hidebarrel' }, { id: 'h8', x: 616, y: 460, k: 'hidebarrel' }, { id: 'h9', x: 880, y: 316, k: 'hidebarrel' },
  ],
  fire: { x: 536, y: 368 }, radio: { x: 796, y: 234 }, boat: { x: 1010, y: 336 },
  spawns: [[510, 396], [526, 404], [548, 404], [564, 396], [578, 384], [488, 372], [498, 360], [576, 364], [520, 346], [552, 346]],
  places: [{ name: 'the deck', x: 536, y: 380 }, { name: 'the engine room', x: 204, y: 240 }, { name: 'the galley', x: 416, y: 236 }, { name: 'the bridge', x: 772, y: 240 }, { name: 'the cabins', x: 212, y: 420 }, { name: 'the lounge', x: 736, y: 430 }, { name: 'the bow', x: 950, y: 320 }, { name: 'the lifeboats', x: 400, y: 440 }],
};

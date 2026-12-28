// All content and balance lives here.
export const RES = {
  wood: 'Wood', stone: 'Stone', food: 'Persimmons', clay: 'Clay', tile: 'Tiles', tea: 'Tea', glass: 'Glass', copper: 'Copper',
};

// r: radius, tops: number of terraces, spots: special plots, by name and count
export const ISLETS = [
  { name: 'Hearth', x: 0, z: 0, r: 9, tops: 3, spots: { wood: 4, rock: 3 }, tree: ['maple', 'pine'] },
  { name: 'Terra', x: 17.6, z: -15.4, r: 7.4, tops: 2, spots: { clay: 4, wood: 1, rock: 1 }, tree: ['pine', 'maple'] },
  { name: 'Steam', x: -1, z: -34, r: 8, tops: 2, spots: { spring: 3, wood: 2 }, tree: ['blossom', 'pine'] },
  { name: 'Dunes', x: -25.5, z: -23, r: 7.4, tops: 2, spots: { sand: 4, rock: 1 }, tree: ['pine', 'blossom'] },
  { name: 'Verdigris', x: -46, z: -42, r: 7.6, tops: 3, spots: { copper: 4, rock: 1 }, tree: ['maple', 'blossom'] },
  { name: 'Temple hill', x: -24, z: -58.5, r: 10, tops: 1, spots: {}, tree: ['blossom', 'maple'] },
];

export const SPOT = {
  wood: 'grove', rock: 'rock face', clay: 'clay bank', spring: 'hot spring', sand: 'sand bank', copper: 'copper vein',
};

// spot: plot it needs, work: workers, makes/uses/every: goods, joy and range: effect on homes nearby
export const BUILD = {
  wood: { name: 'Woodcutter', text: 'Cuts wood.', cost: { wood: 6 }, spot: 'wood', work: 1, makes: 'wood', every: 5 },
  home: { name: 'Home', text: 'Houses two people, more with a better roof.', cost: { wood: 8 }, up: [{ wood: 8, tile: 8 }, { tile: 14, glass: 10 }], cap: [2, 4, 6], likes: [3, 5, 8] },
  orchard: { name: 'Persimmon orchard', text: 'Feeds nine people.', cost: { wood: 8 }, work: 1, makes: 'food', every: 5 },
  stone: { name: 'Stonecutter', text: 'Cuts stone. Homes nearby dislike the noise.', cost: { wood: 12 }, spot: 'rock', work: 1, makes: 'stone', every: 6, joy: -1, range: 3.4 },
  garden: { name: 'Moss garden', text: 'Homes nearby enjoy it.', cost: { wood: 6, stone: 8 }, joy: 1, range: 4.6 },
  clay: { name: 'Clay pit', text: 'Digs clay.', cost: { wood: 14, stone: 6 }, spot: 'clay', work: 1, makes: 'clay', every: 5 },
  kiln: { name: 'Dragon kiln', text: 'Fires clay and wood into tiles. Smoky for homes nearby.', cost: { stone: 16, clay: 14 }, work: 2, makes: 'tile', uses: { clay: 1, wood: 1 }, every: 7, joy: -1, range: 3.6 },
  store: { name: 'Storehouse', text: 'Room for 60 more of everything.', cost: { wood: 24, stone: 14 }, room: 60 },
  carrier: { name: 'Carriers', text: 'Bring in everything made on this island.', cost: { wood: 20, tile: 10 }, work: 1 },
  tea: { name: 'Tea terrace', text: 'Grows tea.', cost: { wood: 16, stone: 12 }, work: 1, makes: 'tea', every: 7 },
  teahouse: { name: 'Tea house', text: 'Pours tea. Loved by homes around it.', cost: { wood: 24, tile: 16 }, work: 1, uses: { tea: 1 }, every: 24, joy: 2, range: 6.2 },
  bath: { name: 'Bathhouse', text: 'Burns wood to heat the spring. Loved far and wide.', cost: { wood: 30, stone: 30, tile: 24 }, spot: 'spring', work: 2, uses: { wood: 1 }, every: 16, joy: 3, range: 8 },
  market: { name: 'Market', text: 'Trade three of one thing for two of another.', cost: { wood: 34, tile: 20 }, work: 1, joy: 1, range: 5 },
  glass: { name: 'Glassworks', text: 'Melts sand with wood into glass.', cost: { stone: 40, tile: 26 }, spot: 'sand', work: 2, makes: 'glass', uses: { wood: 1 }, every: 8 },
  lantern: { name: 'Lantern tree', text: 'A stone tree that lights the homes under it.', cost: { stone: 12, glass: 8 }, joy: 1, range: 5 },
  copper: { name: 'Copper mine', text: 'Digs copper. Homes nearby dislike the noise.', cost: { wood: 50, glass: 20 }, spot: 'copper', work: 2, makes: 'copper', every: 9, joy: -1, range: 3.6 },
  bell: { name: 'Bell tower', text: 'Keeps the rhythm: everything on this island works 25% faster.', cost: { stone: 50, tile: 30, copper: 20 }, joy: 2, range: 7, beat: 0.25 },
};
export const LEVEL = [1, 1.7, 2.6];
export const YARD = [5, 8, 12];
export const ROOM = 60;
export const EAT = 1 / 45;

// Arches. Each is a puzzle: fill the plan with stones. pieces: how many stones, lamps: how many carry a lantern and must cover one,
// turn: stones may be turned. Which stones is in puzzles.js, made by tools/puzzle.mjs. Change a plan here and run it again.
// In the world: rise: height of the arch, loads: what stands on it, x along the arch from 0 to 1, w: how heavy it lands,
// boat: sails under it, walk: a daruma crosses first, quake: the ground shakes.
export const WORKS = {
  b1: { name: 'First bridge', from: 0, to: 1, thick: 0.62, rise: 3.2, loads: [], walk: 1, cost: { wood: 20, stone: 14 },
    plan: ['.######.', '########', '###..###', '##....##'], pieces: 6, lamps: 0, turn: false,
    tip: 'Drag the stones into the plan until it is full.' },
  b2: { name: 'Gate bridge', from: 1, to: 2, thick: 0.5, rise: 4.4, loads: [{ x: 0.3, w: 7, kind: 'torii' }], walk: 1, cost: { wood: 30, tile: 20, stone: 36 },
    plan: ['..##.....', '.#######.', '#########', '###...###', '##.....##'], pieces: 7, lamps: 2, turn: false,
    tip: 'A stone with a lantern belongs on a lantern.' },
  b3: { name: 'Boat bridge', from: 2, to: 3, thick: 0.5, rise: 5.6, loads: [{ x: 0.24, w: 6, kind: 'stall' }, { x: 0.7, w: 4, kind: 'lamp' }], boat: { x: 0.52, h: 4.7 }, walk: 1, cost: { wood: 40, tile: 40, stone: 69 },
    plan: ['...###...', '.#######.', '#########', '###...###', '##.....##', '##.....##'], pieces: 8, lamps: 2, turn: true,
    tip: 'Tap a stone to turn it.' },
  b4: { name: 'Twin bridge', from: 3, to: 4, thick: 0.46, rise: 3.6, pier: 0.42, loads: [{ x: 0.2, w: 5, kind: 'lamp' }, { x: 0.78, w: 8, kind: 'pagoda' }], walk: 1, cost: { tile: 50, glass: 40, stone: 84 },
    plan: ['.......#..', '.########.', '##########', '###.##.###', '##..##..##'], pieces: 8, lamps: 2, turn: true,
    tip: 'Two arches on one pier. The legs are the tight spots.' },
  b5: { name: 'Bell bridge', from: 4, to: 5, thick: 0.46, rise: 4.2, loads: [{ x: 0.2, w: 7, kind: 'lamp' }, { x: 0.46, w: 4, kind: 'torii' }, { x: 0.76, w: 9, kind: 'bell' }], walk: 1, quake: 0.09, cost: { tile: 60, copper: 40, stone: 84 },
    plan: ['...####...', '...#..#...', '.########.', '##########', '###....###', '##......##'], pieces: 8, lamps: 2, turn: true,
    tip: 'Start around the bell window: few stones fit there.' },
  t1: { name: 'Temple crypt', at: [0, 7], span: 8.4, thick: 0.5, rise: 3.8, loads: [{ x: 0.36, w: 12, kind: 'roof' }, { x: 0.74, w: 4, kind: 'lamp' }], quake: 0.08, cost: { tile: 80, copper: 40, stone: 114 },
    plan: ['.#######.', '#########', '#########', '##.###.##', '##.###.##'], pieces: 9, lamps: 2, turn: true,
    tip: 'Only one kind of stone fits a narrow leg. Which ones can?' },
  t2: { name: 'Temple nave', at: [0, 4.6], span: 11.6, pier: 0.5, thick: 0.5, rise: 4, loads: [{ x: 0.17, w: 8, kind: 'roof' }, { x: 0.69, w: 8, kind: 'roof' }], quake: 0.1, cost: { tile: 100, glass: 80, stone: 174 },
    plan: ['....##....', '..######..', '.########.', '##########', '###.##.###', '##..##..##'], pieces: 9, lamps: 2, turn: true,
    tip: 'Begin at the edges, leave the middle for last.' },
  t3: { name: 'Temple towers', at: [0, 2], span: 7, thick: 0.6, rise: 8, loads: [{ x: 0.26, w: 5, kind: 'pagoda' }, { x: 0.62, w: 8, kind: 'pagoda' }], quake: 0.12, cost: { tile: 120, glass: 80, copper: 80, stone: 182 },
    plan: ['.#.....#.', '###...###', '###...###', '###.#.###', '#########', '###...###', '##.....##'], pieces: 9, lamps: 2, turn: true,
    tip: 'Two towers, almost the same. Almost.' },
  t4: { name: 'Temple crown', at: [0, -0.6], span: 8, thick: 0.56, rise: 9.5, loads: [{ x: 0.2, w: 4, kind: 'lamp' }, { x: 0.42, w: 11, kind: 'crown' }, { x: 0.7, w: 6, kind: 'bell' }], quake: 0.13, cost: { tile: 150, glass: 120, copper: 120, stone: 240 },
    plan: ['....#....', '.#.###.#.', '#########', '#########', '#########', '####.####', '###...###'], pieces: 11, lamps: 3, turn: true,
    tip: 'The last arch, and the largest plan.' },
};

// The path. Each step opens what it lists; nothing later can be built before it.
// need: b (buildings), up (homes at level), got (goods brought in), people, joy, work (arch)
export const STEPS = [
  { say: 'Build a woodcutter in the grove', need: { b: { wood: 1 } }, open: ['wood'], give: { wood: 8 } },
  { say: 'Bring in 5 wood', hint: 'Swipe over the logs', need: { got: { wood: 5 } }, give: { wood: 6 } },
  { say: 'Build a home', need: { b: { home: 1 } }, open: ['home'], give: { food: 10 } },
  { say: 'Plant a persimmon orchard', need: { b: { orchard: 1 } }, open: ['orchard'], give: { wood: 14 } },
  { say: 'Build a stonecutter at the rocks', need: { b: { stone: 1 } }, open: ['stone'], give: { wood: 10 } },
  { say: 'House 6 people', need: { people: 6 }, give: { stone: 6 } },
  { say: 'Bridge the water to Terra', need: { work: 'b1' }, open: ['b1'], give: { wood: 16 }, now: 'You can now fit stones into an arch.' },
  { say: 'Dig clay on Terra', need: { b: { clay: 1 } }, open: ['clay'], give: { stone: 10 } },
  { say: 'Build a dragon kiln', need: { b: { kiln: 1 } }, open: ['kiln'], give: { wood: 12, clay: 8 } },
  { say: 'Bring joy to 4 with moss gardens near homes', need: { joy: 4 }, open: ['garden'], give: { wood: 16 } },
  { say: 'Give 2 homes a tiled roof', hint: 'Tap a home', need: { up: [2, 2] }, open: ['up'], give: { tile: 6 } },
  { say: 'Build a storehouse', need: { b: { store: 1 } }, open: ['store'], give: { stone: 20 } },
  { say: 'Hire carriers', need: { b: { carrier: 1 } }, open: ['carrier'], give: { food: 20 } },
  { say: 'House 16 people', need: { people: 16 }, give: { stone: 20 } },
  { say: 'Bridge to Steam, with a gate on top', need: { work: 'b2' }, open: ['b2'], give: { wood: 24 }, now: 'You can now match lanterns.' },
  { say: 'Grow tea', need: { b: { tea: 1 } }, open: ['tea'], give: { tile: 10 } },
  { say: 'Open a tea house near homes', need: { b: { teahouse: 1 } }, open: ['teahouse'], give: { tea: 10 } },
  { say: 'Open a bathhouse on a hot spring', need: { b: { bath: 1 } }, open: ['bath'], give: { food: 30 } },
  { say: 'Bring joy to 18', need: { joy: 18 }, open: ['market'], give: { tile: 20 } },
  { say: 'Bridge to Dunes, high enough for boats', need: { work: 'b3' }, open: ['b3'], give: { stone: 40 }, now: 'You can now turn stones to fit.' },
  { say: 'Build a glassworks', need: { b: { glass: 1 } }, open: ['glass'], give: { tile: 20 } },
  { say: 'Give 2 homes glass windows', need: { up: [3, 2] }, open: ['up3'], give: { glass: 10 } },
  { say: 'Plant 2 lantern trees', need: { b: { lantern: 2 } }, open: ['lantern'], give: { tile: 30 } },
  { say: 'House 36 people', need: { people: 36 }, give: { glass: 20 } },
  { say: 'Bridge to Verdigris with two arches', need: { work: 'b4' }, open: ['b4'], give: { stone: 50 }, now: 'You can now build two arches at once.' },
  { say: 'Dig copper', need: { b: { copper: 1 } }, open: ['copper'], give: { tile: 30 } },
  { say: 'Raise a bell tower', need: { b: { bell: 1 } }, open: ['bell'], give: { copper: 16 } },
  { say: 'Bring joy to 45', need: { joy: 45 }, give: { glass: 30 } },
  { say: 'Bridge to Temple hill', need: { work: 'b5' }, open: ['b5'], give: { stone: 60 }, now: 'The temple can now be built, arch by arch.' },
  { say: 'Build the temple crypt', need: { work: 't1' }, open: ['t1'], give: { tile: 40 } },
  { say: 'House 60 people', need: { people: 60 }, give: { copper: 30 } },
  { say: 'Build the temple nave', need: { work: 't2' }, open: ['t2'], give: { tile: 40 } },
  { say: 'Raise the temple towers', need: { work: 't3' }, open: ['t3'], give: { glass: 40 } },
  { say: 'Bring joy to 80', need: { joy: 80 }, give: { copper: 40 } },
  { say: 'Set the temple crown', need: { work: 't4' }, open: ['t4'], give: {}, now: 'The temple is finished.' },
];

export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];

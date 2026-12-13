// Emberline data: unit classes, terrain rules and the three campaign maps.
// Theme: five lantern-wardens hold the Emberline, a chain of beacon shrines,
// against the ash-wraiths that crawl out of the burned valley each dusk.

export const TILE = 56;          // board tile size in px
export const COLS = 13;
export const ROWS = 10;
export const BOARD_X = 24;       // board origin on the 1280x800 canvas
export const BOARD_Y = 86;

// Terrain: moveCost Infinity = impassable. cover subtracts from attacker hit%,
// guard adds to defender defence, high ground helps the unit standing on it.
export const TERRAIN = {
  '.': { name: 'Ashfield',   moveCost: 1,        cover: 0,  guard: 0, high: false },
  'F': { name: 'Charwood',   moveCost: 2,        cover: 20, guard: 1, high: false },
  'H': { name: 'Cinder Hill',moveCost: 2,        cover: 0,  guard: 0, high: true  },
  '~': { name: 'Silt River', moveCost: Infinity, cover: 0,  guard: 0, high: false },
  '#': { name: 'Ruin Wall',  moveCost: Infinity, cover: 0,  guard: 0, high: false },
  'S': { name: 'Beacon Shrine', moveCost: 1,     cover: 10, guard: 1, high: false, heals: 6 },
  'B': { name: 'Old Bridge', moveCost: 1,        cover: 0,  guard: 0, high: false },
};

// Nine unit classes. range is [min, max] in Manhattan tiles; magic ignores
// half the target's defence; heal replaces the attack for the cleric.
export const CLASSES = {
  knight: { label: 'Lantern Knight', glyph: 'K', hp: 30, atk: 11, def: 6, move: 4, range: [1, 1], hit: 90,  weapon: 'Ember Sword',   blurb: 'Armoured anchor. Holds a bridge alone.' },
  lancer: { label: 'Dawn Lancer',    glyph: 'L', hp: 24, atk: 10, def: 4, move: 6, range: [1, 1], hit: 88,  weapon: 'Dawn Lance',    blurb: '+3 damage when it moves 4+ tiles first.' },
  archer: { label: 'Cinder Archer',  glyph: 'A', hp: 20, atk: 10, def: 3, move: 5, range: [2, 3], hit: 92,  weapon: 'Ashwood Bow',   blurb: 'Strikes from 2-3 tiles. Cannot counter up close.' },
  mage:   { label: 'Pyre Mage',      glyph: 'M', hp: 18, atk: 13, def: 2, move: 4, range: [1, 2], hit: 85,  weapon: 'Pyre Tome',     magic: true, blurb: 'Magic halves enemy defence. Fragile.' },
  cleric: { label: 'Beacon Cleric',  glyph: 'C', hp: 21, atk: 6,  def: 3, move: 5, range: [1, 2], hit: 90,  weapon: 'Beacon Staff',  heal: 14, blurb: 'Mends an ally for 14 HP instead of attacking.' },
  husk:   { label: 'Ash Husk',       glyph: 'h', hp: 20, atk: 8,  def: 3, move: 4, range: [1, 1], hit: 82,  weapon: 'Cracked Claws', blurb: 'The valley\'s common dead, still walking.' },
  shade:  { label: 'Gloam Shade',    glyph: 's', hp: 16, atk: 9, def: 2, move: 6, range: [1, 1], hit: 90,  weapon: 'Gloam Knife',   blurb: 'Fast. Hunts your back line.' },
  spitter:{ label: 'Ember Spitter',  glyph: 'p', hp: 17, atk: 9,  def: 2, move: 4, range: [2, 3], hit: 82,  weapon: 'Ember Spit',    blurb: 'Lobs burning silt from afar.' },
  brute:  { label: 'Cinder Brute',   glyph: 'b', hp: 36, atk: 13, def: 5, move: 3, range: [1, 1], hit: 78,  weapon: 'Fused Slab',    blurb: 'A wall that hits back. Bring the mage.' },
};

const P = (cls, name, x, y) => ({ side: 'player', cls, name, x, y });
const E = (cls, name, x, y) => ({ side: 'enemy', cls, name, x, y });

// Three hand-built maps. Victory is always the same sentence: rout the
// wraiths before they snuff the beacon — but each map bends the plan.
export const MAPS = [
  {
    title: 'Map 1 · The Silt Crossing',
    objective: 'Rout 6 wraiths. Hold the bridge, use the charwood.',
    par: 6,
    grid: [
      '....F..~..F..',
      '..F....~.....',
      '.....H.~..F..',
      '.F.....B.....',
      '....F..B..H..',
      '..H....~.....',
      '.....F.~..F..',
      '.F.....~.....',
      '....S..~..F..',
      '.......~.....',
    ],
    units: [
      P('knight', 'Bram', 2, 4), P('lancer', 'Sella', 1, 6), P('archer', 'Wren', 2, 2),
      P('mage', 'Odo', 1, 4), P('cleric', 'Miri', 2, 7),
      E('husk', 'Husk', 9, 3), E('husk', 'Husk', 10, 5), E('shade', 'Shade', 11, 2),
      E('spitter', 'Spitter', 10, 7), E('husk', 'Husk', 9, 8), E('brute', 'Brute', 11, 4),
    ],
  },
  {
    title: 'Map 2 · Charwood Ambush',
    objective: 'Rout 8 wraiths. Cover is everywhere — for both sides.',
    par: 8,
    grid: [
      '.F..F...F..F.',
      '...F..H...F..',
      'F....F....F..',
      '..#..F..#....',
      '.F...S....F..',
      '....F..F.....',
      '..F....#..F..',
      '.H..F.....F..',
      '....F..F.....',
      '.F.....F..H..',
    ],
    units: [
      P('knight', 'Bram', 5, 8), P('lancer', 'Sella', 3, 9), P('archer', 'Wren', 6, 9),
      P('mage', 'Odo', 4, 8), P('cleric', 'Miri', 6, 8),
      E('shade', 'Shade', 2, 2), E('shade', 'Shade', 10, 2), E('husk', 'Husk', 4, 3),
      E('husk', 'Husk', 8, 3), E('spitter', 'Spitter', 6, 1), E('spitter', 'Spitter', 1, 5),
      E('brute', 'Brute', 6, 4), E('husk', 'Husk', 11, 6),
    ],
  },
  {
    title: 'Map 3 · The Last Beacon',
    objective: 'Rout 9 wraiths and keep the beacon lit. The brute guards the shrine.',
    par: 9,
    grid: [
      '....#...#....',
      '..F.....F..H.',
      '.....H.......',
      '.#..F...F..#.',
      '....~~B~~....',
      '..F.~~B~~.F..',
      '......S......',
      '.H..F...F....',
      '.....#.......',
      '..F.......F..',
    ],
    units: [
      P('knight', 'Bram', 5, 8), P('lancer', 'Sella', 3, 7), P('archer', 'Wren', 8, 8),
      P('mage', 'Odo', 6, 9), P('cleric', 'Miri', 7, 7),
      E('husk', 'Husk', 3, 3), E('husk', 'Husk', 9, 3), E('shade', 'Shade', 1, 1),
      E('shade', 'Shade', 11, 1), E('spitter', 'Spitter', 6, 2), E('spitter', 'Spitter', 2, 5),
      E('brute', 'Brute', 6, 5), E('husk', 'Husk', 5, 3), E('husk', 'Husk', 7, 3),
    ],
  },
];

export function terrainAt(map, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return TERRAIN[map.grid[y][x]];
}
export function terrainChar(map, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return '#';
  return map.grid[y][x];
}

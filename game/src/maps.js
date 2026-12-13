// maps.js — the three hand-designed battlefields of the campaign.
// Terrain letters: . plain, G grove (+1 defence), E ember (burns at turn start),
// H high ground (+1 damage), R rubble (blocks movement), W water (impassable).
// Each row is exactly 12 tiles wide; the grid is 12 wide by 9 tall.
export const MAPS = [
  {
    name: 'Map 1 — Meadow Crossing',
    subtitle: 'The Ashen host crosses the meadow. Hold the grove line.',
    rows: [
      '............',
      '..G......G..',
      '............',
      '....RR......',
      '............',
      '......RR....',
      '............',
      '..H......H..',
      '............',
    ],
    wardens: [
      { kind: 'bulwark', x: 2, y: 7 },
      { kind: 'longbow', x: 4, y: 8 },
      { kind: 'sparkcaller', x: 6, y: 8 },
      { kind: 'mendicant', x: 8, y: 7 },
    ],
    enemies: [
      { kind: 'grunt', x: 3, y: 1 },
      { kind: 'grunt', x: 6, y: 0 },
      { kind: 'grunt', x: 9, y: 1 },
      { kind: 'skirmisher', x: 5, y: 2 },
      { kind: 'skirmisher', x: 8, y: 0 },
    ],
  },
  {
    name: 'Map 2 — Broken Causeway',
    subtitle: 'A shattered road over black water. Mind the embers.',
    rows: [
      'WW..G....WW.',
      'WW........WW',
      '....E.......',
      '..RR....RR..',
      '............',
      '..RR....RR..',
      '.......E....',
      'WW........WW',
      'WW..H....WW.',
    ],
    wardens: [
      { kind: 'bulwark', x: 2, y: 7 },
      { kind: 'longbow', x: 4, y: 8 },
      { kind: 'sparkcaller', x: 7, y: 8 },
      { kind: 'mendicant', x: 9, y: 7 },
    ],
    enemies: [
      { kind: 'grunt', x: 4, y: 1 },
      { kind: 'grunt', x: 7, y: 1 },
      { kind: 'grunt', x: 5, y: 3 },
      { kind: 'skirmisher', x: 3, y: 0 },
      { kind: 'skirmisher', x: 8, y: 2 },
      { kind: 'wispcaller', x: 6, y: 0 },
    ],
  },
  {
    name: 'Map 3 — Shard Sanctum',
    subtitle: 'The last Ember Shard. The Ashen Herald waits within.',
    rows: [
      '....GGGG....',
      '..G......G..',
      '............',
      '.E........E.',
      '....RRRR....',
      '............',
      '.H........H.',
      '............',
      '..G......G..',
    ],
    wardens: [
      { kind: 'bulwark', x: 5, y: 7 },
      { kind: 'longbow', x: 3, y: 8 },
      { kind: 'sparkcaller', x: 7, y: 8 },
      { kind: 'mendicant', x: 9, y: 7 },
    ],
    enemies: [
      { kind: 'grunt', x: 4, y: 2 },
      { kind: 'grunt', x: 7, y: 2 },
      { kind: 'grunt', x: 5, y: 3 },
      { kind: 'skirmisher', x: 2, y: 1 },
      { kind: 'skirmisher', x: 9, y: 1 },
      { kind: 'wispcaller', x: 6, y: 1 },
      { kind: 'herald', x: 5, y: 0 },
    ],
  },
];

/** The terrain letter at a tile, or '.' outside the board. */
export function terrainLetter(map, x, y) {
  if (x < 0 || y < 0 || x >= 12 || y >= 9) return 'W';
  return map.rows[y][x];
}

/** A map by index, clamped to the campaign's three maps. */
export function mapByIndex(index) {
  return MAPS[Math.max(0, Math.min(MAPS.length - 1, index))];
}

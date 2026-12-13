// units.js — every unit kind in SHARDWARDENS: the four Wardens and the Ashen host.
// A unit kind is plain data; makeUnit turns it into a live board unit.
export const GRID_W = 12;
export const GRID_H = 9;
export const TILE = 56;

export const UNIT_TYPES = {
  bulwark: {
    key: 'bulwark', side: 'warden', name: 'Bulwark', short: 'BUL',
    title: 'Shield Warden', glyph: 'S',
    color: '#5aa9e6', dark: '#2c5f8a',
    hp: 26, move: 3, range: 1, dmg: 5, def: 2,
    ability: 'guard', abilityName: 'Guard', abilityText: 'Taunt: adjacent Ashen must attack Bulwark. Lasts until your next turn.',
    cooldown: 0, desc: 'Melee tank. Sword and tower shield, high HP. Holds the line so the others can work.',
  },
  longbow: {
    key: 'longbow', side: 'warden', name: 'Longbow', short: 'LON',
    title: 'Arrow Warden', glyph: 'A',
    color: '#8fd694', dark: '#3f7a44',
    hp: 16, move: 4, range: 3, dmg: 5, def: 0,
    ability: 'volley', abilityName: 'Volley', abilityText: 'Loose arrows down a 3-tile straight line from Longbow. Hits every enemy in the line.',
    cooldown: 2, desc: 'Ranged archer. Three-tile range; Volley punishes enemies lined up in a row.',
  },
  sparkcaller: {
    key: 'sparkcaller', side: 'warden', name: 'Sparkcaller', short: 'SPA',
    title: 'Ember Warden', glyph: 'E',
    color: '#e8a33d', dark: '#8a5a1d',
    hp: 14, move: 3, range: 2, dmg: 6, def: 0,
    ability: 'burst', abilityName: 'Ember Burst', abilityText: 'Blast a plus-shaped area around a tile within 2 tiles. Hits every enemy caught in the cross.',
    cooldown: 3, desc: 'Mage. Two-tile range, heavy bolts; Ember Burst clears clustered enemies.',
  },
  mendicant: {
    key: 'mendicant', side: 'warden', name: 'Mendicant', short: 'MEN',
    title: 'Lantern Warden', glyph: 'M',
    color: '#e6d5f5', dark: '#7a5a9e',
    hp: 15, move: 4, range: 2, dmg: 0, def: 0,
    ability: 'mend', abilityName: 'Mend', abilityText: 'Restore 7 HP to an ally within 2 tiles. Mendicant cannot attack.',
    cooldown: 1, desc: 'Healer. No attack of her own — she keeps the squad standing through long fights.',
  },
  grunt: {
    key: 'grunt', side: 'ashen', name: 'Ashen Grunt', short: 'GRU',
    title: 'Ashen foot soldier', glyph: 'g',
    color: '#c0392b', dark: '#6e1f16',
    hp: 12, move: 3, range: 1, dmg: 4, def: 0,
    ability: null, abilityName: '', abilityText: '',
    cooldown: 0, desc: 'Melee Ashen. Shambles toward the nearest Warden and swings.',
  },
  skirmisher: {
    key: 'skirmisher', side: 'ashen', name: 'Cinder Skirmisher', short: 'SKI',
    title: 'Ashen ember-thrower', glyph: 's',
    color: '#e67e22', dark: '#7a3d10',
    hp: 10, move: 3, range: 3, dmg: 4, def: 0,
    ability: null, abilityName: '', abilityText: '',
    cooldown: 0, desc: 'Ranged Ashen. Keeps its distance and hurls cinders from three tiles away.',
  },
  wispcaller: {
    key: 'wispcaller', side: 'ashen', name: 'Wispcaller', short: 'WIS',
    title: 'Ashen summoner', glyph: 'w',
    color: '#9b59b6', dark: '#5a2a72',
    hp: 14, move: 2, range: 2, dmg: 3, def: 0,
    ability: 'summon', abilityName: 'Call Wisp', abilityText: 'Every 3 rounds, summons an Ashen Grunt on a free tile beside it.',
    cooldown: 3, desc: 'Summoner. If left alone it calls more Grunts into the fight — kill it early.',
  },
  herald: {
    key: 'herald', side: 'ashen', name: 'Ashen Herald', short: 'HER',
    title: 'Boss — Voice of the Ashen', glyph: 'H',
    color: '#d4af37', dark: '#6e5510',
    hp: 42, move: 3, range: 2, dmg: 7, def: 1,
    ability: 'sweep', abilityName: 'Ashen Sweep', abilityText: 'Every 2 rounds, strikes every Warden within 2 tiles at once.',
    cooldown: 2, desc: 'The boss of the sanctum. Huge health, heavy hits, and a sweep that punishes crowding.',
  },
};

let nextId = 1;

/** Build a live board unit from a kind key. */
export function makeUnit(kindKey, x, y) {
  const t = UNIT_TYPES[kindKey];
  return {
    id: nextId++,
    key: kindKey,
    side: t.side,
    name: t.name,
    short: t.short,
    title: t.title,
    glyph: t.glyph,
    color: t.color,
    dark: t.dark,
    x, y,
    hp: t.hp, maxHp: t.hp,
    move: t.move, range: t.range, dmg: t.dmg, def: t.def,
    ability: t.ability,
    abilityName: t.abilityName,
    abilityText: t.abilityText,
    cooldown: t.cooldown,
    cd: 0,
    moved: false, acted: false,
    facing: { dx: 0, dy: 1 },
    guarding: false,
    alive: true,
  };
}

/** Reset the per-turn flags of every living unit on one side. */
export function refreshSide(units, side) {
  for (const u of units) {
    if (u.side !== side || !u.alive) continue;
    u.moved = false;
    u.acted = false;
    if (u.cd > 0) u.cd -= 1;
    if (side === 'warden') u.guarding = false;
  }
}

/** Living units of a side, in board order. */
export function livingUnits(units, side) {
  return units.filter((u) => u.side === side && u.alive);
}

/** True for the boss unit (the Ashen Herald) — it gets a big HP bar. */
export function isBossUnit(unit) {
  return unit.key === 'herald';
}

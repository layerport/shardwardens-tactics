// terrain.js — what each tile does. Terrain is the tactics: groves shelter,
// high ground empowers, embers burn, rubble and water block the way.
import { terrainLetter } from './maps.js';

export const TERRAIN_INFO = {
  '.': { name: 'Meadow', walkable: true, def: 0, dmg: 0, ember: 0 },
  G: { name: 'Grove', walkable: true, def: 1, dmg: 0, ember: 0 },
  E: { name: 'Ember', walkable: true, def: 0, dmg: 0, ember: 2 },
  H: { name: 'High Ground', walkable: true, def: 0, dmg: 1, ember: 0 },
  R: { name: 'Rubble', walkable: false, def: 0, dmg: 0, ember: 0 },
  W: { name: 'Water', walkable: false, def: 0, dmg: 0, ember: 0 },
};

/** Terrain info for a tile. */
export function terrainAt(map, x, y) {
  const letter = terrainLetter(map, x, y);
  return TERRAIN_INFO[letter] || TERRAIN_INFO['.'];
}

/** Can any unit stand on this tile (ignoring other units)? */
export function tileWalkable(map, x, y) {
  return terrainAt(map, x, y).walkable;
}

/** Defence bonus a unit gains from the tile it stands on. */
export function defenceBonus(map, unit) {
  return terrainAt(map, unit.x, unit.y).def;
}

/** Damage bonus a unit gains from the tile it attacks from. */
export function damageBonus(map, unit) {
  return terrainAt(map, unit.x, unit.y).dmg;
}

/** Burn damage a unit takes from standing on ember at turn start. */
export function emberDamage(map, unit) {
  return terrainAt(map, unit.x, unit.y).ember;
}

/** Human-readable name of the terrain under a unit. */
export function terrainName(map, unit) {
  return terrainAt(map, unit.x, unit.y).name;
}

/** Human-readable name of a terrain letter (for tooltips and the log). */
export function terrainLetterName(letter) {
  return (TERRAIN_INFO[letter] || TERRAIN_INFO['.']).name;
}

// ai.js — the Ashen host's turn. Each enemy moves toward the nearest living
// Warden, attacks when in range, and uses its ability on cooldown.
import { tileWalkable } from './terrain.js';
import { dist, resolveAttack, guardTarget } from './combat.js';
import { livingUnits, makeUnit } from './units.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** Is a tile occupied by a living unit? */
export function occupantAt(units, x, y) {
  return units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

/**
 * Breadth-first reachable tiles for a unit, up to its move range, avoiding
 * blocked terrain and occupied tiles. Returns a Set of "x,y" keys.
 */
export function reachableTiles(map, unit, units) {
  const seen = new Set([`${unit.x},${unit.y}`]);
  const frontier = [{ x: unit.x, y: unit.y, d: 0 }];
  const out = new Set();
  while (frontier.length > 0) {
    const cur = frontier.shift();
    if (cur.d > 0) out.add(`${cur.x},${cur.y}`);
    if (cur.d >= unit.move) continue;
    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const key = `${nx},${ny}`;
      if (seen.has(key)) continue;
      if (!tileWalkable(map, nx, ny)) continue;
      if (occupantAt(units, nx, ny)) continue;
      seen.add(key);
      frontier.push({ x: nx, y: ny, d: cur.d + 1 });
    }
  }
  return out;
}

/** Shortest path (as tile steps) from a unit to a target tile, or null. */
export function findPath(map, unit, units, tx, ty) {
  const start = `${unit.x},${unit.y}`;
  const prev = new Map([[start, null]]);
  const queue = [{ x: unit.x, y: unit.y }];
  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur.x === tx && cur.y === ty) {
      const path = [];
      let key = `${tx},${ty}`;
      while (key !== start) {
        const [px, py] = key.split(',').map(Number);
        path.unshift({ x: px, y: py });
        key = prev.get(key);
      }
      return path;
    }
    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const key = `${nx},${ny}`;
      if (prev.has(key)) continue;
      if (!tileWalkable(map, nx, ny)) continue;
      const occ = occupantAt(units, nx, ny);
      if (occ && !(nx === tx && ny === ty)) continue;
      prev.set(key, `${cur.x},${cur.y}`);
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}

/** Nearest living Warden to a unit (Manhattan distance, ties by lowest HP). */
export function nearestWarden(units, enemy) {
  const wardens = livingUnits(units, 'warden');
  let best = null;
  let bestD = Infinity;
  for (const w of wardens) {
    const d = dist(enemy.x, enemy.y, w.x, w.y);
    if (d < bestD || (d === bestD && w.hp < best.hp)) {
      best = w;
      bestD = d;
    }
  }
  return best;
}

/** Enemies within a unit's attack range, nearest first. */
export function enemiesInRange(units, unit) {
  return livingUnits(units, 'ashen')
    .filter((u) => dist(unit.x, unit.y, u.x, u.y) <= unit.range)
    .sort((a, b) => dist(unit.x, unit.y, a.x, a.y) - dist(unit.x, unit.y, b.x, b.y));
}

/**
 * One enemy's whole turn: move toward its target, then attack if able.
 * Returns a list of log entries describing what happened.
 */
export function enemyAct(state, enemy) {
  const logs = [];
  const target = nearestWarden(state.units, enemy);
  if (!target) return logs;

  // Guard: a guarding Bulwark adjacent to this enemy forces the attack onto it.
  const guard = guardTarget(state.units, enemy);
  const victim = guard || target;

  // Move if the victim is out of range.
  if (dist(enemy.x, enemy.y, victim.x, victim.y) > enemy.range) {
    const reach = reachableTiles(state.map, enemy, state.units);
    let bestTile = null;
    let bestD = dist(enemy.x, enemy.y, victim.x, victim.y);
    for (const key of reach) {
      const [x, y] = key.split(',').map(Number);
      const d = dist(x, y, victim.x, victim.y);
      if (d < bestD) {
        bestD = d;
        bestTile = { x, y };
      }
    }
    if (bestTile) {
      enemy.x = bestTile.x;
      enemy.y = bestTile.y;
      enemy.facing = {
        dx: Math.sign(victim.x - enemy.x),
        dy: Math.sign(victim.y - enemy.y),
      };
    }
  }

  // Attack if now in range.
  if (dist(enemy.x, enemy.y, victim.x, victim.y) <= enemy.range) {
    const res = resolveAttack(state.map, enemy, victim, state.units, state.rng);
    state.floaters.push({
      x: victim.x, y: victim.y,
      text: res.hit ? `-${res.dealt}` : res.reason,
      color: res.hit ? '#ff6b5e' : '#c9b8a8',
      t: 0,
    });
    if (res.hit) {
      logs.push({ who: 'foe', text: `${enemy.name} hits ${victim.name} for ${res.dealt}.` });
      if (res.dealt >= 6) state.shake = 10;
      if (!victim.alive) logs.push({ who: 'foe', text: `${victim.name} has fallen!` });
    } else {
      logs.push({ who: 'foe', text: `${enemy.name} attacks ${victim.name} — ${res.reason}.` });
    }
    state.sfx('hit');
  }
  return logs;
}

/** Wispcaller summon: a new Grunt on a free tile beside the caller. */
export function trySummon(state, caller) {
  if (caller.key !== 'wispcaller' || caller.cd > 0) return null;
  for (const [dx, dy] of DIRS) {
    const nx = caller.x + dx;
    const ny = caller.y + dy;
    if (!tileWalkable(state.map, nx, ny)) continue;
    if (occupantAt(state.units, nx, ny)) continue;
    const grunt = makeUnit('grunt', nx, ny);
    state.units.push(grunt);
    caller.cd = caller.cooldown;
    return grunt;
  }
  return null;
}

/** Herald sweep: every Warden within 2 tiles takes 4 damage. */
export function heraldSweep(state, herald) {
  if (herald.key !== 'herald' || herald.cd > 0) return [];
  const logs = [];
  herald.cd = herald.cooldown;
  for (const w of livingUnits(state.units, 'warden')) {
    if (dist(herald.x, herald.y, w.x, w.y) <= 2) {
      w.hp -= 4;
      state.floaters.push({ x: w.x, y: w.y, text: '-4 SWEEP', color: '#d4af37', t: 0 });
      if (w.hp <= 0) {
        w.hp = 0;
        w.alive = false;
        logs.push({ who: 'foe', text: `Ashen Sweep fells ${w.name}!` });
      } else {
        logs.push({ who: 'foe', text: `Ashen Sweep hits ${w.name} for 4.` });
      }
    }
  }
  if (logs.length > 0) {
    state.shake = 12;
    state.sfx('sweep');
  }
  return logs;
}

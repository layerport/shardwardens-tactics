// state.js — the game itself: state, player actions, abilities, turn flow,
// ember burn, victory and defeat. Rendering, input and AI live elsewhere.
import { MAPS } from './maps.js';
import { makeUnit, refreshSide, livingUnits } from './units.js';
import { tileWalkable, emberDamage, terrainName } from './terrain.js';
import { dist, previewAttack, resolveAttack, healUnit, guardTarget } from './combat.js';
import { reachableTiles, occupantAt, enemyAct, trySummon, heraldSweep } from './ai.js';
import { sfx } from './audio.js';

/** A fresh campaign on map 0. */
export function createGame() {
  const state = {
    mapIndex: 0,
    map: MAPS[0],
    units: [],
    round: 1,
    phase: 'player', // 'player' | 'enemy' | 'won' | 'lost'
    floaters: [],
    shake: 0,
    log: [],
    rng: Math.random,
    sfx: (name) => { try { sfx[name] && sfx[name](); } catch (e) { /* audio is optional */ } },
  };
  loadMap(state, 0);
  return state;
}

/** Fill the state with a map's wardens and enemies. */
export function loadMap(state, index) {
  state.mapIndex = index;
  state.map = MAPS[index];
  state.units = [];
  for (const w of state.map.wardens) state.units.push(makeUnit(w.kind, w.x, w.y));
  for (const e of state.map.enemies) state.units.push(makeUnit(e.kind, e.x, e.y));
  state.phase = 'player';
  state.floaters = [];
  refreshSide(state.units, 'warden');
}

/** Log a line. `who` is 'me', 'foe' or 'sys'. */
export function addLog(state, who, text) {
  state.log.push({ who, text });
  if (state.log.length > 60) state.log.shift();
}

/** Enemies still standing. */
export function enemiesLeft(state) {
  return livingUnits(state.units, 'ashen').length;
}

/** Wardens still standing. */
export function wardensLeft(state) {
  return livingUnits(state.units, 'warden').length;
}

/** Move a warden to a reachable tile. Returns true on success. */
export function moveUnit(state, unit, x, y) {
  if (unit.moved || state.phase !== 'player') return false;
  const reach = reachableTiles(state.map, unit, state.units);
  if (!reach.has(`${x},${y}`)) return false;
  unit.facing = { dx: Math.sign(x - unit.x), dy: Math.sign(y - unit.y) };
  unit.x = x;
  unit.y = y;
  unit.moved = true;
  state.sfx('move');
  addLog(state, 'me', `${unit.name} moves to ${terrainName(state.map, unit)}.`);
  return true;
}

/** Attack an enemy in range. Returns the combat result or null. */
export function attackUnit(state, attacker, target) {
  if (attacker.acted || state.phase !== 'player') return null;
  if (dist(attacker.x, attacker.y, target.x, target.y) > attacker.range) return null;
  const guard = guardTarget(state.units, attacker);
  const victim = guard && guard !== target ? guard : target;
  const res = resolveAttack(state.map, attacker, victim, state.units, state.rng);
  attacker.acted = true;
  state.floaters.push({
    x: victim.x, y: victim.y,
    text: res.hit ? `-${res.dealt}${res.flank ? ' FLANK!' : ''}` : res.reason,
    color: res.hit ? '#ffd98a' : '#c9b8a8',
    t: 0,
  });
  if (res.hit) {
    state.sfx('hit');
    if (res.dealt >= 6) state.shake = 10;
    addLog(state, 'me', `${attacker.name} hits ${victim.name} for ${res.dealt}${res.flank ? ' (flank!)' : ''}.`);
    if (!victim.alive) addLog(state, 'me', `${victim.name} is destroyed!`);
  } else {
    state.sfx('miss');
    addLog(state, 'me', `${attacker.name} attacks ${victim.name} — ${res.reason}.`);
  }
  checkEnd(state);
  return res;
}

// --- abilities (continued from state.js core) ---

/** Tiles a unit's ability can target right now. */
export function abilityTiles(state, unit) {
  const out = [];
  if (!unit.ability || unit.cd > 0 || unit.acted) return out;
  if (unit.ability === 'guard') {
    return [{ x: unit.x, y: unit.y }];
  }
  if (unit.ability === 'volley') {
    // A 3-tile straight line in each of the 4 directions, from the unit.
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      for (let i = 1; i <= 3; i++) {
        const x = unit.x + dx * i;
        const y = unit.y + dy * i;
        if (x < 0 || y < 0 || x >= 12 || y >= 9) break;
        if (!tileWalkable(state.map, x, y)) break;
        out.push({ x, y, dir: { dx, dy } });
      }
    }
    return out;
  }
  if (unit.ability === 'burst') {
    // Any tile within 2 tiles is the centre of the plus-shaped blast.
    for (let y = 0; y < 9; y++) {
      for (let x = 0; x < 12; x++) {
        if (dist(unit.x, unit.y, x, y) <= 2) out.push({ x, y });
      }
    }
    return out;
  }
  if (unit.ability === 'mend') {
    // Any living ally within 2 tiles (other than Mendicant herself).
    for (const u of livingUnits(state.units, 'warden')) {
      if (u !== unit && dist(unit.x, unit.y, u.x, u.y) <= 2) out.push({ x: u.x, y: u.y, ally: u });
    }
    return out;
  }
  return out;
}

/** Use a unit's ability on a tile. Returns true on success. */
export function useAbility(state, unit, tile) {
  if (!unit.ability || unit.cd > 0 || unit.acted || state.phase !== 'player') return false;
  const tiles = abilityTiles(state, unit);
  const ok = tiles.some((t) => t.x === tile.x && t.y === tile.y);
  if (!ok) return false;
  unit.acted = true;
  unit.cd = unit.cooldown;
  state.sfx('ability');

  if (unit.ability === 'guard') {
    unit.guarding = true;
    addLog(state, 'me', `${unit.name} raises Guard — adjacent Ashen must attack Bulwark.`);
    return true;
  }
  if (unit.ability === 'mend') {
    const ally = tile.ally || occupantAt(state.units, tile.x, tile.y);
    const healed = healUnit(ally, 7);
    state.floaters.push({ x: ally.x, y: ally.y, text: `+${healed} HP`, color: '#8fd694', t: 0 });
    state.sfx('heal');
    addLog(state, 'me', `${unit.name} mends ${ally.name} for ${healed} HP.`);
    return true;
  }
  if (unit.ability === 'volley') {
    let hits = 0;
    for (const t of tiles) {
      if (t.dir && t.dir.dx === tile.dir.dx && t.dir.dy === tile.dir.dy) {
        const foe = occupantAt(state.units, t.x, t.y);
        if (foe && foe.side === 'ashen' && foe.alive) {
          foe.hp -= 4;
          state.floaters.push({ x: foe.x, y: foe.y, text: '-4', color: '#ffd98a', t: 0 });
          if (foe.hp <= 0) { foe.hp = 0; foe.alive = false; }
          hits++;
        }
      }
    }
    state.shake = 6;
    addLog(state, 'me', `${unit.name} fires a Volley — ${hits} ${hits === 1 ? 'enemy' : 'enemies'} hit.`);
    checkEnd(state);
    return true;
  }
  if (unit.ability === 'burst') {
    // Plus shape: centre plus the 4 orthogonal neighbours.
    const cells = [{ x: tile.x, y: tile.y }];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      cells.push({ x: tile.x + dx, y: tile.y + dy });
    }
    let hits = 0;
    for (const c of cells) {
      const foe = occupantAt(state.units, c.x, c.y);
      if (foe && foe.side === 'ashen' && foe.alive) {
        foe.hp -= 6;
        state.floaters.push({ x: foe.x, y: foe.y, text: '-6', color: '#ff9d5c', t: 0 });
        if (foe.hp <= 0) { foe.hp = 0; foe.alive = false; }
        hits++;
      }
    }
    state.shake = 10;
    addLog(state, 'me', `${unit.name} unleashes Ember Burst — ${hits} ${hits === 1 ? 'enemy' : 'enemies'} caught.`);
    checkEnd(state);
    return true;
  }
  return false;
}

/** Ember tiles burn every living unit standing on them at turn start. */
export function emberBurn(state) {
  for (const u of state.units) {
    if (!u.alive) continue;
    const burn = emberDamage(state.map, u);
    if (burn > 0) {
      u.hp -= burn;
      state.floaters.push({ x: u.x, y: u.y, text: `-${burn} EMBER`, color: '#ff9d5c', t: 0 });
      addLog(state, 'sys', `${u.name} burns on ember for ${burn}.`);
      if (u.hp <= 0) {
        u.hp = 0;
        u.alive = false;
        addLog(state, 'sys', `${u.name} is consumed by the ember!`);
      }
    }
  }
}

/** End the player's turn: run the enemy phase, then start a new round. */
export function endPlayerTurn(state, onDone) {
  if (state.phase !== 'player') return;
  state.phase = 'enemy';
  state.sfx('enemyTurn');
  addLog(state, 'sys', `— Round ${state.round}: the Ashen move —`);
  const enemies = livingUnits(state.units, 'ashen');
  let i = 0;
  const step = () => {
    if (state.phase !== 'enemy') return;
    if (i < enemies.length) {
      const foe = enemies[i++];
      if (foe.alive) {
        const summoned = trySummon(state, foe);
        if (summoned) addLog(state, 'foe', `${foe.name} calls a Wisp — a Grunt joins the fight!`);
        if (foe.key === 'herald') {
          for (const l of heraldSweep(state, foe)) addLog(state, l.who, l.text);
        }
        for (const l of enemyAct(state, foe)) addLog(state, l.who, l.text);
        checkEnd(state);
        if (state.phase === 'enemy') setTimeout(step, 420);
        else if (onDone) onDone();
      } else {
        setTimeout(step, 60);
      }
      return;
    }
    // Enemy phase over: new round, wardens refresh, ember burn.
    state.round += 1;
    refreshSide(state.units, 'warden');
    refreshSide(state.units, 'ashen');
    emberBurn(state);
    state.phase = 'player';
    checkEnd(state);
    addLog(state, 'sys', `— Round ${state.round}: your turn —`);
    if (onDone) onDone();
  };
  setTimeout(step, 350);
}

/** Victory when no Ashen remain; defeat when no Wardens remain. */
export function checkEnd(state) {
  if (state.phase === 'won' || state.phase === 'lost') return;
  if (enemiesLeft(state) === 0) {
    state.phase = 'won';
    state.sfx('victory');
    addLog(state, 'sys', `${state.map.name} is clear — the shard holds!`);
  } else if (wardensLeft(state) === 0) {
    state.phase = 'lost';
    state.sfx('defeat');
    addLog(state, 'sys', 'Every Warden has fallen. The light fades…');
  }
}

/** Advance to the next map, or finish the campaign after map 3. */
export function nextMap(state) {
  if (state.mapIndex + 1 >= MAPS.length) return false;
  loadMap(state, state.mapIndex + 1);
  state.round = 1;
  addLog(state, 'sys', `${state.map.name} — ${state.map.subtitle}`);
  return true;
}

/** Preview text for hovering an enemy while a unit is selected. */
export function hoverPreview(state, attacker, target) {
  if (!attacker || !target || attacker.acted) return null;
  if (dist(attacker.x, attacker.y, target.x, target.y) > attacker.range) return null;
  return previewAttack(state.map, attacker, target, state.units);
}

// combat.js — hit chance, damage, flanking and miss reasons.
// Every attack is previewed before it is confirmed, and every miss says why.
import { defenceBonus, damageBonus } from './terrain.js';

/** Manhattan distance between two board positions. */
export function dist(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

/**
 * Is the attacker striking the target from behind? A unit faces the direction
 * of its last move or attack; an attack whose direction matches that facing
 * (dot product > 0) is a flank and deals +1 damage.
 */
export function isFlank(attacker, target) {
  const dx = Math.sign(target.x - attacker.x);
  const dy = Math.sign(target.y - attacker.y);
  const f = target.facing || { dx: 0, dy: 1 };
  return dx * f.dx + dy * f.dy > 0;
}

/**
 * Preview an attack without applying it. Returns damage, hit chance and the
 * reason a shot might miss, so the HUD can show it before the player commits.
 */
export function previewAttack(map, attacker, target, units) {
  const flank = isFlank(attacker, target);
  let dmg = attacker.dmg + damageBonus(map, attacker) - target.def - defenceBonus(map, target);
  if (flank) dmg += 1;
  if (dmg < 1) dmg = 1;

  let chance = 85;
  let missReason = '';
  const targetTerrain = map.rows[target.y][target.x];
  if (targetTerrain === 'G') {
    chance -= 15;
    missReason = 'target in Grove cover';
  }
  if (flank) chance += 5;
  if (attacker.key === 'skirmisher' && dist(attacker.x, attacker.y, target.x, target.y) >= 3) {
    chance -= 10;
    missReason = 'long shot at full range';
  }
  if (chance > 95) chance = 95;
  if (chance < 55) chance = 55;

  // If a guarding Bulwark stands next to the attacker, the blow must land on it.
  const guard = guardTarget(units, attacker);
  return { dmg, chance, flank, missReason, guard };
}

/**
 * Bulwark's Guard: if a guarding Bulwark stands adjacent to the target's
 * attacker, the attack is forced onto Bulwark instead. Returns the unit
 * that must be hit, or null.
 */
export function guardTarget(units, attacker) {
  for (const u of units) {
    if (!u.alive || u.key !== 'bulwark' || !u.guarding) continue;
    if (dist(u.x, u.y, attacker.x, attacker.y) === 1) return u;
  }
  return null;
}

/**
 * Resolve an attack. Rolls the hit, applies damage, and returns a result
 * the log and floating text can describe, including why a miss happened.
 */
export function resolveAttack(map, attacker, target, units, rng) {
  const preview = previewAttack(map, attacker, target, units);
  const roll = rng() * 100;
  const hit = roll < preview.chance;
  let dealt = 0;
  let reason = '';
  if (hit) {
    dealt = preview.dmg;
    target.hp -= dealt;
    if (target.hp <= 0) {
      target.hp = 0;
      target.alive = false;
    }
  } else if (preview.missReason) {
    reason = `Missed — ${preview.missReason}`;
  } else if (roll < preview.chance + 8) {
    reason = 'Dodged';
  } else {
    reason = 'Blocked by shield';
  }
  // Face the thing you just attacked.
  attacker.facing = {
    dx: Math.sign(target.x - attacker.x),
    dy: Math.sign(target.y - attacker.y),
  };
  return { hit, dealt, reason, flank: preview.flank, chance: preview.chance };
}

/** Heal an ally, never above max HP. Returns the amount actually restored. */
export function healUnit(target, amount) {
  const before = target.hp;
  target.hp = Math.min(target.maxHp, target.hp + amount);
  return target.hp - before;
}

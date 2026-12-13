// input.js — mouse and keyboard play. Click to select, click a blue tile to
// move, click a red-ringed enemy to attack; keyboard drives a board cursor.
import { TILE, GRID_W, GRID_H } from './units.js';
import { occupantAt } from './ai.js';
import { moveUnit, attackUnit, useAbility, abilityTiles } from './state.js';

/**
 * Wire the canvas and keys to the game. `ui` is the shared interface object
 * (selected unit, hover tile, ability mode, cursor); `hooks` lets main.js
 * refresh the HUD and banners after every action.
 */
export function attachInput(canvas, state, ui, hooks) {
  function tileFromEvent(e) {
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor((e.clientX - rect.left) / rect.width * GRID_W);
    const y = Math.floor((e.clientY - rect.top) / rect.height * GRID_H);
    return { x, y };
  }

  canvas.addEventListener('mousemove', (e) => {
    const t = tileFromEvent(e);
    ui.hover = t;
    const occ = occupantAt(state.units, t.x, t.y);
    if (occ && ui.selected && occ.side === 'ashen') {
      ui.hoverTarget = occ;
    } else {
      ui.hoverTarget = null;
    }
    hooks.onHover();
  });
  canvas.addEventListener('mouseleave', () => {
    ui.hover = null;
    ui.hoverTarget = null;
    hooks.onHover();
  });

  canvas.addEventListener('click', (e) => {
    if (state.phase !== 'player') return;
    const t = tileFromEvent(e);
    clickTile(state, ui, t, hooks);
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'm' || e.key === 'M') {
      hooks.onMute();
      return;
    }
    if (e.key === ' ' && state.phase === 'player') {
      e.preventDefault();
      hooks.onEndTurn();
      return;
    }
    if (e.key === 'Escape') {
      ui.abilityMode = false;
      ui.abilityTiles = [];
      ui.selected = null;
      hooks.refresh();
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      cycleUnit(state, ui, hooks);
      return;
    }
    if (e.key === 'Enter') {
      clickTile(state, ui, ui.cursor, hooks);
      return;
    }
    const moves = {
      ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
      w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
      W: [0, -1], S: [0, 1], A: [-1, 0], D: [1, 0],
    };
    const m = moves[e.key];
    if (m) {
      e.preventDefault();
      ui.cursor.x = Math.max(0, Math.min(GRID_W - 1, ui.cursor.x + m[0]));
      ui.cursor.y = Math.max(0, Math.min(GRID_H - 1, ui.cursor.y + m[1]));
      ui.hover = { x: ui.cursor.x, y: ui.cursor.y };
      hooks.onHover();
    }
  });
}

/** Handle one tile activation — from a mouse click or the Enter key. */
export function clickTile(state, ui, t, hooks) {
  if (!t || t.x < 0 || t.y < 0 || t.x >= GRID_W || t.y >= GRID_H) return;
  ui.cursor = { x: t.x, y: t.y };
  const occ = occupantAt(state.units, t.x, t.y);

  // Ability targeting first: a click on a highlighted ability tile uses it.
  if (ui.abilityMode && ui.selected) {
    const tiles = ui.abilityTiles || [];
    const match = tiles.find((tile) => tile.x === t.x && tile.y === t.y);
    if (match) {
      const tileArg = match.ally ? { x: match.x, y: match.y, ally: match.ally } : match;
      if (useAbility(state, ui.selected, tileArg)) {
        ui.abilityMode = false;
        ui.abilityTiles = [];
        hooks.refresh();
      }
      return;
    }
    ui.abilityMode = false;
    ui.abilityTiles = [];
  }

  // Click an enemy in range to attack it.
  if (occ && occ.side === 'ashen' && ui.selected && !ui.selected.acted) {
    if (attackUnit(state, ui.selected, occ)) {
      hooks.refresh();
      return;
    }
  }

  // Click a warden to select it.
  if (occ && occ.side === 'warden') {
    ui.selected = occ;
    ui.cursor = { x: occ.x, y: occ.y };
    state.sfx('select');
    hooks.refresh();
    return;
  }

  // Click a reachable tile to move the selected warden there.
  if (ui.selected && !occ) {
    if (moveUnit(state, ui.selected, t.x, t.y)) {
      hooks.refresh();
      return;
    }
  }

  // Otherwise: deselect.
  ui.selected = null;
  hooks.refresh();
}

/** Tab cycles through wardens that still have something to do. */
export function cycleUnit(state, ui, hooks) {
  const ready = state.units.filter((u) => u.side === 'warden' && u.alive && (!u.moved || !u.acted));
  if (ready.length === 0) return;
  const idx = ready.indexOf(ui.selected);
  const next = ready[(idx + 1) % ready.length];
  ui.selected = next;
  ui.cursor = { x: next.x, y: next.y };
  state.sfx('select');
  hooks.refresh();
}

/** Start ability targeting for the selected unit. Returns true if it started. */
export function startAbility(state, ui) {
  const u = ui.selected;
  if (!u || !u.ability || u.cd > 0 || u.acted) return false;
  ui.abilityMode = true;
  ui.abilityTiles = abilityTiles(state, u);
  return ui.abilityTiles.length > 0;
}

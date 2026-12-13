// render.js — draws the whole board on one canvas: terrain, range overlays,
// units as original vector silhouettes, HP bars, cursor and floating text.
// Overlays are semi-transparent so the board always stays readable.
import { TILE, GRID_W, GRID_H } from './units.js';
import { terrainAt } from './terrain.js';
import { reachableTiles } from './ai.js';
import { dist } from './combat.js';

const TERRAIN_FILL = {
  '.': ['#2e4a26', '#334f2a'],
  G: ['#1f5c33', '#256b3a'],
  E: ['#5c2a12', '#6b3216'],
  H: ['#5a4a28', '#63522e'],
  R: ['#3a3a40', '#41414a'],
  W: ['#173a52', '#1b4460'],
};

/** Draw one unit's silhouette. Each class has its own shape and glyph. */
export function drawUnitShape(ctx, unit, px, py, size) {
  const cx = px + size / 2;
  const cy = py + size / 2;
  const r = size * 0.36;
  ctx.save();
  // Shadow disc under the unit.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, py + size * 0.86, r * 0.9, r * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body silhouette per class.
  ctx.fillStyle = unit.color;
  ctx.strokeStyle = unit.dark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (unit.key === 'bulwark') {
    // Tower shield: a tall rounded shield with a sword hilt.
    ctx.moveTo(cx, py + size * 0.14);
    ctx.lineTo(cx + r * 0.85, py + size * 0.26);
    ctx.lineTo(cx + r * 0.7, py + size * 0.78);
    ctx.lineTo(cx, py + size * 0.92);
    ctx.lineTo(cx - r * 0.7, py + size * 0.78);
    ctx.lineTo(cx - r * 0.85, py + size * 0.26);
    ctx.closePath();
  } else if (unit.key === 'longbow') {
    // Archer: a tall diamond with a bow arc.
    ctx.moveTo(cx, py + size * 0.12);
    ctx.lineTo(cx + r * 0.7, cy);
    ctx.lineTo(cx, py + size * 0.9);
    ctx.lineTo(cx - r * 0.7, cy);
    ctx.closePath();
  } else if (unit.key === 'sparkcaller') {
    // Mage: a flame teardrop.
    ctx.moveTo(cx, py + size * 0.08);
    ctx.quadraticCurveTo(cx + r, cy - r * 0.2, cx + r * 0.55, cy + r * 0.5);
    ctx.quadraticCurveTo(cx + r * 0.3, py + size * 0.9, cx, py + size * 0.9);
    ctx.quadraticCurveTo(cx - r * 0.3, py + size * 0.9, cx - r * 0.55, cy + r * 0.5);
    ctx.quadraticCurveTo(cx - r, cy - r * 0.2, cx, py + size * 0.08);
    ctx.closePath();
  } else if (unit.key === 'mendicant') {
    // Healer: a lantern circle with a cross glow.
    ctx.arc(cx, cy, r * 0.95, 0, Math.PI * 2);
  } else if (unit.key === 'grunt') {
    // Grunt: a jagged ember shard.
    ctx.moveTo(cx, py + size * 0.1);
    ctx.lineTo(cx + r * 0.8, py + size * 0.4);
    ctx.lineTo(cx + r * 0.5, py + size * 0.9);
    ctx.lineTo(cx - r * 0.4, py + size * 0.85);
    ctx.lineTo(cx - r * 0.8, py + size * 0.42);
    ctx.closePath();
  } else if (unit.key === 'skirmisher') {
    // Skirmisher: a wide crescent.
    ctx.moveTo(cx - r, cy - r * 0.5);
    ctx.quadraticCurveTo(cx + r * 1.2, cy - r, cx + r * 0.9, cy + r * 0.6);
    ctx.quadraticCurveTo(cx + r * 0.2, cy + r * 0.2, cx - r * 0.5, cy + r * 0.9);
    ctx.quadraticCurveTo(cx - r * 0.9, cy + r * 0.3, cx - r, cy - r * 0.5);
    ctx.closePath();
  } else if (unit.key === 'wispcaller') {
    // Wispcaller: a wisp — circle with a tail.
    ctx.arc(cx, cy - r * 0.15, r * 0.8, 0, Math.PI * 2);
    ctx.moveTo(cx - r * 0.4, cy + r * 0.5);
    ctx.quadraticCurveTo(cx, cy + r * 1.1, cx + r * 0.45, cy + r * 0.45);
    ctx.closePath();
  } else {
    // Herald: a crowned hexagon, bigger and gold.
    ctx.moveTo(cx, py + size * 0.06);
    ctx.lineTo(cx + r, py + size * 0.3);
    ctx.lineTo(cx + r * 0.8, py + size * 0.8);
    ctx.lineTo(cx, py + size * 0.95);
    ctx.lineTo(cx - r * 0.8, py + size * 0.8);
    ctx.lineTo(cx - r, py + size * 0.3);
    ctx.closePath();
  }
  ctx.fill();
  ctx.stroke();
  // Glyph letter in the middle.
  ctx.fillStyle = unit.side === 'warden' ? '#14101c' : '#fff';
  ctx.font = `bold ${Math.round(size * 0.34)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(unit.glyph, cx, cy + 1);
  // Small ring marks the side: gold for wardens, red for ashen.
  ctx.strokeStyle = unit.side === 'warden' ? '#ffd98a' : '#ff6b5e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** Draw the board: terrain, overlays, units, cursor, floaters. */
export function drawBoard(ctx, state, ui) {
  ctx.clearRect(0, 0, GRID_W * TILE, GRID_H * TILE);
  const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
  const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - 1);
  ctx.save();
  ctx.translate(shakeX, shakeY);

  // Terrain tiles.
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      const letter = state.map.rows[y][x];
      const [c1, c2] = TERRAIN_FILL[letter] || TERRAIN_FILL['.'];
      ctx.fillStyle = (x + y) % 2 === 0 ? c1 : c2;
      ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x * TILE + 0.5, y * TILE + 0.5, TILE - 1, TILE - 1);
      // Terrain marks: grove leaves, ember glow, high-ground chevron, rubble stones.
      if (letter === 'G') {
        ctx.fillStyle = 'rgba(140,230,140,0.5)';
        ctx.beginPath();
        ctx.arc(x * TILE + 16, y * TILE + 18, 6, 0, Math.PI * 2);
        ctx.arc(x * TILE + 40, y * TILE + 36, 7, 0, Math.PI * 2);
        ctx.fill();
      } else if (letter === 'E') {
        ctx.fillStyle = 'rgba(255,150,60,0.75)';
        ctx.beginPath();
        ctx.arc(x * TILE + TILE / 2, y * TILE + TILE / 2, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,220,120,0.9)';
        ctx.beginPath();
        ctx.arc(x * TILE + TILE / 2, y * TILE + TILE / 2, 4, 0, Math.PI * 2);
        ctx.fill();
      } else if (letter === 'H') {
        ctx.strokeStyle = 'rgba(255,220,140,0.8)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x * TILE + 14, y * TILE + 38);
        ctx.lineTo(x * TILE + 28, y * TILE + 20);
        ctx.lineTo(x * TILE + 42, y * TILE + 38);
        ctx.stroke();
      } else if (letter === 'R') {
        ctx.fillStyle = 'rgba(160,160,170,0.7)';
        ctx.fillRect(x * TILE + 12, y * TILE + 30, 14, 10);
        ctx.fillRect(x * TILE + 30, y * TILE + 18, 12, 9);
      }
    }
  }

  // Move + attack overlays for the selected unit (semi-transparent, board stays visible).
  const sel = ui.selected;
  if (sel && sel.alive && state.phase === 'player') {
    if (!sel.moved) {
      const reach = reachableTiles(state.map, sel, state.units);
      for (const key of reach) {
        const [x, y] = key.split(',').map(Number);
        ctx.fillStyle = 'rgba(90,169,230,0.38)';
        ctx.fillRect(x * TILE + 2, y * TILE + 2, TILE - 4, TILE - 4);
      }
    }
    if (!sel.acted && sel.range > 0) {
      for (const u of state.units) {
        if (!u.alive || u.side !== 'ashen') continue;
        if (dist(sel.x, sel.y, u.x, u.y) <= sel.range) {
          ctx.fillStyle = 'rgba(224,60,40,0.45)';
          ctx.fillRect(u.x * TILE + 2, u.y * TILE + 2, TILE - 4, TILE - 4);
          ctx.strokeStyle = '#ff6b5e';
          ctx.lineWidth = 2;
          ctx.strokeRect(u.x * TILE + 3, u.y * TILE + 3, TILE - 6, TILE - 6);
        }
      }
    }
    // Ability targeting overlay.
    if (ui.abilityMode) {
      for (const t of ui.abilityTiles || []) {
        ctx.fillStyle = 'rgba(200,140,255,0.45)';
        ctx.fillRect(t.x * TILE + 2, t.y * TILE + 2, TILE - 4, TILE - 4);
      }
    }
    // Selected unit highlight.
    ctx.strokeStyle = '#ffd98a';
    ctx.lineWidth = 3;
    ctx.strokeRect(sel.x * TILE + 2, sel.y * TILE + 2, TILE - 4, TILE - 4);
  }

  // Hovered tile highlight.
  if (ui.hover && ui.hover.x >= 0 && ui.hover.y >= 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 2;
    ctx.strokeRect(ui.hover.x * TILE + 1, ui.hover.y * TILE + 1, TILE - 2, TILE - 2);
  }

  // Keyboard cursor.
  if (ui.cursor) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(ui.cursor.x * TILE + 4, ui.cursor.y * TILE + 4, TILE - 8, TILE - 8);
    ctx.setLineDash([]);
  }

  // Units.
  for (const u of state.units) {
    if (!u.alive) continue;
    drawUnitShape(ctx, u, u.x * TILE + 4, u.y * TILE + 4, TILE - 8);
    // HP bar above the unit.
    const bw = TILE - 16;
    const bx = u.x * TILE + 8;
    const by = u.y * TILE + 2;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(bx, by, bw, 5);
    ctx.fillStyle = u.side === 'warden' ? '#7fc96b' : '#e05a4e';
    ctx.fillRect(bx, by, bw * (u.hp / u.maxHp), 5);
    // Boss gets a name tag.
    if (u.key === 'herald') {
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(u.x * TILE - 6, u.y * TILE - 18, TILE + 12, 14);
      ctx.fillStyle = '#ffd98a';
      ctx.font = 'bold 10px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('ASHEN HERALD', u.x * TILE + TILE / 2, u.y * TILE - 7);
    }
  }

  // Boss HP bar across the top of the board while the Herald lives.
  const herald = state.units.find((u) => u.key === 'herald' && u.alive);
  if (herald) {
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillRect(GRID_W * TILE / 2 - 130, 4, 260, 18);
    ctx.fillStyle = '#d4af37';
    ctx.fillRect(GRID_W * TILE / 2 - 128, 6, 256 * (herald.hp / herald.maxHp), 14);
    ctx.fillStyle = '#14101c';
    ctx.font = 'bold 11px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(`ASHEN HERALD  ${herald.hp}/${herald.maxHp}`, GRID_W * TILE / 2, 16);
  }

  // Floating combat text.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const f of state.floaters) {
    const alpha = Math.max(0, 1 - f.t / 60);
    ctx.globalAlpha = alpha;
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x * TILE + TILE / 2, f.y * TILE - 6 - f.t * 0.7);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

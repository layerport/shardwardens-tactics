// main.js — boots SHARDWARDENS: wires the canvas, HUD, turn bar, log and
// banners to the game state, runs the render loop, and stages the demo
// states used for the entry's screenshots (?shot=cover|range|victory|ability).
import { TILE, GRID_W, GRID_H, UNIT_TYPES } from './units.js';
import { createGame, addLog, enemiesLeft, wardensLeft, endPlayerTurn, nextMap, hoverPreview, checkEnd } from './state.js';
import { drawBoard } from './render.js';
import { attachInput, startAbility } from './input.js';
import { occupantAt } from './ai.js';
import { terrainName } from './terrain.js';
import { sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const state = createGame();
const ui = {
  selected: null,
  hover: null,
  hoverTarget: null,
  abilityMode: false,
  abilityTiles: [],
  cursor: { x: 5, y: 7 },
};

const $ = (id) => document.getElementById(id);
const turnbarEl = $('turnbar');
const panelTitle = $('panel-title');
const panelBody = $('panel-body');
const previewPanel = $('preview-panel');
const previewBody = $('preview-body');
const logEl = $('log');
const bannerEl = $('banner');
const btnAbility = $('btn-ability');
const btnEnd = $('btn-end');

/** Turn order: living wardens first (in board order), then living Ashen. */
function turnOrder() {
  const wardens = state.units.filter((u) => u.side === 'warden' && u.alive);
  const ashen = state.units.filter((u) => u.side === 'ashen' && u.alive);
  return [...wardens, ...ashen];
}

function renderTurnbar() {
  turnbarEl.innerHTML = '';
  for (const u of turnOrder()) {
    const chip = document.createElement('span');
    chip.className = `turn-chip ${u.side} ${ui.selected === u ? 'current' : ''}`;
    const dot = document.createElement('span');
    dot.className = 'dot';
    dot.style.background = u.color;
    dot.textContent = u.glyph;
    chip.appendChild(dot);
    const label = document.createElement('span');
    label.textContent = `${u.name} ${u.hp}/${u.maxHp}`;
    chip.appendChild(label);
    turnbarEl.appendChild(chip);
  }
  const phaseEl = $('phase-label');
  phaseEl.textContent = state.phase === 'player' ? 'YOUR TURN'
    : state.phase === 'enemy' ? 'ASHEN TURN'
    : state.phase === 'won' ? 'MAP CLEAR'
    : 'DEFEAT';
  phaseEl.className = state.phase === 'player' ? 'phase-player' : 'phase-enemy';
}

function renderTop() {
  $('map-name').textContent = state.map.name;
  $('round-label').textContent = `Round ${state.round}`;
  const left = enemiesLeft(state);
  $('objective').textContent = state.phase === 'won'
    ? 'Map clear — the shard holds!'
    : `Defeat all Ashen — ${left} remain`;
}

function renderPanel() {
  const u = ui.selected;
  if (!u || !u.alive) {
    panelTitle.textContent = 'Select a Warden';
    panelBody.innerHTML = '<p class="hint">Click a Warden to see its moves. Blue tiles are moves, red tiles are attacks. Click a highlighted tile to move, click an enemy in range to attack.</p>';
    btnAbility.disabled = true;
    btnAbility.textContent = 'Ability';
    return;
  }
  const type = UNIT_TYPES[u.key];
  panelTitle.textContent = `${u.name} — ${u.title}`;
  const hpPct = Math.round((u.hp / u.maxHp) * 100);
  const status = (!u.moved && !u.acted) ? '<div class="status ready">Ready — can move and act</div>'
    : (u.moved && !u.acted) ? '<div class="status ready">Moved — can still act</div>'
    : (u.acted && !u.moved) ? '<div class="status ready">Acted — can still move</div>'
    : '<div class="status done">Done for this round</div>';
  panelBody.innerHTML = `
    <div class="hpbar ${hpPct <= 30 ? 'low' : ''}"><div style="width:${hpPct}%"></div></div>
    <div class="stat-row"><span>Health</span><b>${u.hp} / ${u.maxHp}</b></div>
    <div class="stat-row"><span>Move range</span><b>${u.move} tiles</b></div>
    <div class="stat-row"><span>Attack range</span><b>${u.range === 0 ? '— (healer)' : u.range + ' tiles'}</b></div>
    <div class="stat-row"><span>Damage</span><b>${u.dmg === 0 ? '—' : u.dmg}</b></div>
    <div class="stat-row"><span>Terrain</span><b>${terrainName(state.map, u)}</b></div>
    ${u.ability ? `<div class="ability"><b>${u.abilityName}</b> — ${u.abilityText}${u.cd > 0 ? ` <b>(cooldown: ${u.cd})</b>` : ''}</div>` : ''}
    <p class="hint" style="margin-top:6px">${type.desc}</p>
    ${status}`;
  btnAbility.disabled = !u.ability || u.cd > 0 || u.acted || state.phase !== 'player';
  btnAbility.textContent = u.ability ? `${u.abilityName}${u.cd > 0 ? ` (${u.cd})` : ''}` : 'Ability';
}

function renderPreview() {
  const target = ui.hoverTarget;
  const attacker = ui.selected;
  const pv = target && attacker ? hoverPreview(state, attacker, target) : null;
  if (!pv) {
    previewPanel.classList.add('hidden');
    return;
  }
  previewPanel.classList.remove('hidden');
  previewBody.innerHTML = `
    <div>${attacker.name} &rarr; <b>${target.name}</b></div>
    <div class="big">${pv.dmg} damage &middot; ${pv.chance}% to hit</div>
    ${pv.flank ? '<div>Flank attack! +1 damage from behind.</div>' : ''}
    ${pv.missReason ? `<div class="warn">If it misses: ${pv.missReason}.</div>` : '<div>Clean shot — no cover in the way.</div>'}
    ${pv.guard ? `<div class="warn">Guard! The blow lands on ${pv.guard.name} instead.</div>` : ''}`;
}

function renderLog() {
  logEl.innerHTML = '';
  for (const line of state.log.slice(-30)) {
    const div = document.createElement('div');
    div.className = line.who;
    div.textContent = line.text;
    logEl.appendChild(div);
  }
  logEl.scrollTop = logEl.scrollHeight;
}

function renderBanner() {
  if (state.phase === 'won') {
    const last = state.mapIndex + 1 >= 3;
    bannerEl.innerHTML = `<h2>${last ? 'VICTORY!' : 'MAP CLEAR!'}</h2>
      <p>${last
        ? 'The Ashen Herald is broken and the last Ember Shard burns bright. The campaign is won — the Wardens hold the light.'
        : `${state.map.name} is clear. The Wardens press on to the next shard.`}</p>
      <button id="banner-btn">${last ? 'Play Again' : 'Next Map'}</button>`;
    bannerEl.classList.remove('hidden');
    $('banner-btn').onclick = () => {
      if (last) {
        location.reload();
      } else {
        nextMap(state);
        ui.selected = null;
        ui.abilityMode = false;
        bannerEl.classList.add('hidden');
        refresh();
      }
    };
  } else if (state.phase === 'lost') {
    bannerEl.innerHTML = `<h2>THE LIGHT FADES</h2>
      <p>Every Warden has fallen and the Ashen take the shard. Rally the Wardens and try again.</p>
      <button id="banner-btn">Try Again</button>`;
    bannerEl.classList.remove('hidden');
    $('banner-btn').onclick = () => location.reload();
  } else {
    bannerEl.classList.add('hidden');
  }
}

/** Refresh every HUD piece. */
export function refresh() {
  renderTop();
  renderTurnbar();
  renderPanel();
  renderPreview();
  renderLog();
  renderBanner();
  btnEnd.disabled = state.phase !== 'player';
}
// --- wiring + loop + screenshot staging (continued) ---

const hooks = {
  refresh,
  onHover: () => { renderPreview(); },
  onMute: () => {
    const muted = sfx.toggleMute();
    $('btn-mute').textContent = muted ? 'Sound: off' : 'Sound: on';
  },
  onEndTurn: () => {
    ui.selected = null;
    ui.abilityMode = false;
    refresh();
    endPlayerTurn(state, refresh);
  },
};

attachInput(canvas, state, ui, hooks);

btnAbility.addEventListener('click', () => {
  if (startAbility(state, ui)) {
    addLog(state, 'me', `${ui.selected.name} readies ${ui.selected.abilityName} — pick a highlighted tile.`);
    refresh();
  }
});
btnEnd.addEventListener('click', () => hooks.onEndTurn());
$('btn-mute').addEventListener('click', () => hooks.onMute());

// Render loop: floaters age, the board redraws every frame.
function loop() {
  for (const f of state.floaters) f.t += 1;
  state.floaters = state.floaters.filter((f) => f.t < 70);
  drawBoard(ctx, state, ui);
  requestAnimationFrame(loop);
}

addLog(state, 'sys', `${state.map.name} — ${state.map.subtitle}`);
addLog(state, 'sys', 'Defeat every Ashen. If all Wardens fall, the shard is lost.');

/**
 * Screenshot staging (?shot=...): real game states the maker can capture.
 * cover — Longbow in range with move/attack overlays and a damage preview.
 * range — Sparkcaller aiming Ember Burst with a miss message on show.
 * victory — map 1 cleared, victory banner up.
 * ability — Mendicant ready to mend a wounded ally.
 */
function stageShot() {
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  if (!shot) return;
  const find = (key, side) => state.units.find((u) => u.key === key && u.side === side && u.alive);
  if (shot === 'cover') {
    const bow = find('longbow', 'warden');
    const grunt = find('grunt', 'ashen');
    bow.x = 5; bow.y = 4;
    grunt.x = 5; grunt.y = 2;
    ui.selected = bow;
    ui.hoverTarget = grunt;
    ui.hover = { x: 5, y: 2 };
    ui.cursor = { x: 5, y: 4 };
    state.floaters.push({ x: 5, y: 2, text: '5 dmg · 85% to hit', color: '#ffd98a', t: 0 });
  } else if (shot === 'range') {
    const mage = find('sparkcaller', 'warden');
    const grunt = find('grunt', 'ashen');
    mage.x = 2; mage.y = 3;
    grunt.x = 2; grunt.y = 1; // a Grove tile: the miss reason is real
    const sk = state.units.find((u) => u.key === 'skirmisher' && u.alive);
    if (sk) { sk.x = 4; sk.y = 2; }
    ui.selected = mage;
    ui.hoverTarget = grunt;
    ui.hover = { x: 2, y: 1 };
    ui.cursor = { x: 2, y: 3 };
    startAbility(state, ui);
    state.floaters.push({ x: 2, y: 1, text: 'Missed — target in Grove cover', color: '#c9b8a8', t: 0 });
    addLog(state, 'me', 'Sparkcaller attacks Ashen Grunt — Missed — target in Grove cover.');
  } else if (shot === 'victory') {
    for (const u of state.units) {
      if (u.side === 'ashen') { u.hp = 0; u.alive = false; }
    }
    checkEnd(state);
    addLog(state, 'me', 'Longbow hits Ashen Skirmisher for 5. Ashen Skirmisher is destroyed!');
  } else if (shot === 'ability') {
    const mend = find('mendicant', 'warden');
    const bul = find('bulwark', 'warden');
    bul.hp = 12;
    mend.x = 6; mend.y = 6;
    bul.x = 6; bul.y = 5;
    ui.selected = mend;
    ui.cursor = { x: 6, y: 6 };
    startAbility(state, ui);
    addLog(state, 'me', 'Bulwark holds the grove line at 12 HP — Mendicant readies Mend.');
  }
  refresh();
}

stageShot();
refresh();
requestAnimationFrame(loop);

// Test hook: lets the maker's play-test drive the real game from the console.
window.__game = { state, ui, refresh };

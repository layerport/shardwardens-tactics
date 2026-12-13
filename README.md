# SHARDWARDENS

[![make.fun](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/layerport/shardwardens-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/layerport/shardwardens-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

**SHARDWARDENS** is an original turn-based tactics game: the last light of the
Ember Shards is fading, and a squad of four Wardens — Bulwark the shield-tank,
Longbow the archer, Sparkcaller the mage and Mendicant the healer — defends
the shards against the Ashen host across three hand-designed maps (a meadow
crossing, a broken causeway, the shard sanctum), ending in a boss fight with
the Ashen Herald.

## How it plays

- 12×9 grid, mouse + keyboard (WASD/arrows move a cursor, Enter select,
  Esc cancel, Tab cycle units, Space end turn).
- Click a Warden, click a blue tile to move, click a red-ringed enemy to
  attack. Every attack previews damage and hit chance before you commit.
- Terrain matters: Groves give +1 defence, High Ground gives +1 damage,
  Ember tiles burn at turn start, Rubble and water block movement.
- Positioning matters: attacking from behind a unit is a flank (+1 damage).
- Each Warden has an ability on cooldown: Bulwark's Guard taunts adjacent
  enemies, Longbow's Volley hits a 3-tile line, Sparkcaller's Ember Burst
  blasts a plus shape, Mendicant's Mend heals an ally.
- Enemies act on their own turn: Grunts close in, Skirmishers shoot from
  range, the Wispcaller summons more Grunts, and the Herald sweeps everyone
  nearby. Misses explain themselves ("Missed — target in Grove cover",
  "Dodged", "Blocked by shield").

## Screenshots

`screenshots/` holds four real renders of the game in a browser: the cover
(mid-battle with move/attack overlays and a damage preview), the attack-range
overlay with a miss explained, the victory banner after clearing a map, and
Mendicant readying her Mend ability.

## Run it

Serve `game/` with any static server and open `index.html` — no build step,
no network, all sound synthesised with WebAudio.

## Layout

- `game/src/units.js` — unit kinds and factory
- `game/src/maps.js` — the three hand-designed maps
- `game/src/terrain.js` — what each tile does
- `game/src/combat.js` — hit chance, damage, flanking, miss reasons
- `game/src/ai.js` — enemy pathfinding and turns
- `game/src/render.js` — canvas drawing, overlays, unit silhouettes
- `game/src/audio.js` — WebAudio synth sounds
- `game/src/input.js` — mouse and keyboard play
- `game/src/state.js` — game state, abilities, turn flow, victory/defeat
- `game/src/main.js` — HUD, turn bar, banners, render loop
- `main.ts` — hand-in program (copies `game/` + `screenshots/`, writes `dossier.json`)

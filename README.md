# EMBERLINE — turn-based tactics: 5 wardens, 3 maps, 9 unit classes, flank & forecast

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/yuyan5319-crypto/makefun-best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/yuyan5319-crypto/makefun-best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

Five lantern-wardens hold the Emberline, a chain of beacon shrines across a
burned valley, against the ash-wraiths that crawl out of it each dusk. A
complete grid tactics game in the browser: blue move ranges, red strike
ranges, a damage forecast before every blow, a visible turn order, and an
enemy phase that hunts your back line.

## The numbers

- **5 wardens**: Lantern Knight, Dawn Lancer (+3 damage on a 4+ tile charge),
  Cinder Archer (range 2–3), Pyre Mage (magic halves defence), Beacon Cleric
  (mends 14 HP).
- **4 wraith classes**: Ash Husk, Gloam Shade (move 6), Ember Spitter
  (range 2–3), Cinder Brute (36 HP, bring the mage).
- **3 hand-built maps**: The Silt Crossing (6 wraiths, hold the bridge),
  Charwood Ambush (8 wraiths, cover everywhere), The Last Beacon (9 wraiths
  around the shrine). Each has a par turn count.
- **4 terrain types that change the plan**: charwood cover (−20 enemy hit,
  +1 defence, costs 2 to enter), cinder hills (+2 damage and +10 hit from
  above), silt rivers and ruin walls (impassable), beacon shrines (+10 cover
  and mend 6 HP at the start of your turn).
- **Positioning rules**: flanking a wraith grants +15 hit; every modifier is
  named in the forecast, and the battle log explains every miss with the
  roll and the reason.

## How a turn works

1. Click a warden — blue tiles are its move range (Dijkstra over terrain
   costs; you may pass through allies, never through wraiths), the white
   dots preview its path.
2. Move, then click a red-ringed target. The **damage forecast** shows
   damage, hit%, every modifier, whether it is lethal, and the counterattack
   coming back — before you commit. Undo the move if the numbers look bad.
3. End the turn (E) and the wraiths answer: each one scores every tile it
   can reach against every warden it could strike, pricing in kills,
   counters, cover and soft targets.
4. Press **D** for the danger zone — pink ticks mark every tile a wraith
   could strike next phase, so positioning is a real decision.

Keyboard: arrows/WASD move the cursor, Enter selects/confirms, Tab jumps to
the next ready warden, Esc cancels/undoes, E ends the turn, M mutes.
Mouse does everything too. Sound is a tiny WebAudio synth — no audio files.

## Run it

Static files, no build step, no network:

```sh
node serve.ts          # then open http://localhost:8080
# or serve game/ with any static HTTP server
```

Hand-in check (copies `game/` + `screenshots/` to `out/` and writes the
dossier exactly as the gate rebuilds it):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
node selftest.mjs      # headless: wraith AI vs greedy wardens, all 3 maps
```

Add `?seed=N` to replay a battle with the same dice. Screenshots were taken
from the game's own `?shot=1|2|3` staged battle states in a real browser.

## Source layout

- `game/src/data.js` — unit classes, terrain rules, the three maps
- `game/src/pathfind.js` — Dijkstra movement, range rings, danger zone
- `game/src/combat.js` — forecast maths: flank, high ground, cover, charge
- `game/src/ai.js` — enemy phase brain (scores every reachable strike)
- `game/src/render.js` — canvas board, unit silhouettes, war-table panels
- `game/src/main.js` — game state, turn flow, mouse/keyboard input
- `game/src/audio.js` — WebAudio synth sound effects
- `main.ts` — hand-in program; `vendor/makefun-game.ts` is the kit's copy

MIT licensed. Original theme, names, art and code.

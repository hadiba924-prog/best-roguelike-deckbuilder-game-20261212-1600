# Keeper of the Last Light

[![make.fun bounty](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/hadiba924-prog/best-roguelike-deckbuilder-game-20261212-1600/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/hadiba924-prog/best-roguelike-deckbuilder-game-20261212-1600/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)

A roguelike deckbuilder about the last lighthouse keeper on a storm-drowned
coast. The storm has learned your name. Climb nine floors of branching
stairs — storm-spirits, elites, lamp rooms, the chandler's shop, omens —
drafting a deck of lamp-light, salt and brass as you go, and face the
Hollow Hurricane in its own eye at the top. Every spirit telegraphs its
intent; every card you take (or refuse) shapes the run; death sends a new
keeper up the stairs, and victory unlocks harder Ascensions.

Entered in the make.fun bounty
[Make the best roguelike deckbuilder game](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600).

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any
static file server). No network, no build step, no libraries — hand-drawn
SVG spirits, a canvas storm with a rotating lighthouse beam, and every
sound synthesised live with WebAudio.

- **Mouse** — click glowing map nodes, cards, enemies, buttons
- **1–9** — play a card (press again / click a spirit to confirm its target)
- **Tab** — cycle target · **E / Space** — end turn · **P** — storm vial
- **←/→ + Enter** — choose a map node · **M** — mute

Each turn: draw 5, gain 3 Energy. The pill above a spirit is its intent —
⚔ damage, ⛨ block, ▲ buff, ☠ hex, ◉ charging. Block absorbs damage then
expires. Salt Rot (poison) and Burn tick through block; Weak cuts attacks
by a quarter; Vulnerable makes hits land half again as hard.

## What's inside

- **28 cards** across starter/common/uncommon/rare, every one upgradeable
- **9 storm-spirits** — Gale Wraith, Wreck Crab, Hollow Gull, Drowned Bell,
  Fog Serpent, The Keeper Before, two elites, and the Hollow Hurricane boss
  with a charge-up slam you must block or die to
- **Branching 9-floor stair-map** that ends the run: combat, elite, rest
  (heal or upgrade), shop (buy cards/relics, burn a card), omen events
- **10 relics**, storm-vial potions, gold economy, card rewards after fights
- **Meta progression** in localStorage: runs, victories, best floor, and
  Ascension 0–3 (tougher spirits; Ascension 2+ adds a curse to your deck)
- Animated storm: rotating beam, layered swells, rain, particles, floating
  damage numbers, card fan with hover lift, turn banners

## Source layout

- `game/src/data.js` — every card, spirit, relic and event, with tuning notes
- `game/src/engine.js` — the pure rules: seeded RNG, map generation, deck
  cycling, energy, the damage pipeline, intents, statuses, rewards, score
- `game/src/main.js` — renderer, SVG art, canvas storm, input, screen flow,
  deterministic screenshot states (`?shot=cover|map|reward|boss&seed=N`)
- `game/src/audio.js` — WebAudio synth: chimes, thunder, bell, sea-drone
- `main.ts` — hands the entry in: copies `game/` + `screenshots/` to
  `$MAKEFUN_OUTPUT_DIR` (default `/output`) and writes `dossier.json`

## License

MIT — see `LICENSE`.

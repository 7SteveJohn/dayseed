# dayseed

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/7SteveJohn/dayseed/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/7SteveJohn/dayseed/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**Dayseed （种昼者）** is a papercut-style survival game on a golden salt island swallowed by an ink sea. By day you gather berries, deadwood, flint and sunflowers, craft an axe, chop trees and raise lamps and barricades. At dusk you light the first lamp. At night ink beasts crawl out of the sea and the blue maws to chew your lamps and hunt you down. Survive 3 nights and the dawn is yours.

## How to play

- **WASD / arrow keys** — move
- **E / Space** — gather, chop a tree, swing the axe at a beast, relight a dark lamp
- **F** — eat a berry (+26 hunger)
- **C** — craft an axe (1 branch + 1 flint)
- **Q** — build a barricade at the mouse (2 wood + 1 branch)
- **T** — build a lamp at the mouse (3 lightseeds)
- **1–5** — select an inventory slot; clicking with wood or lightseeds selected builds at that spot
- **M** — mute · **R** — restart after winning or losing

Watch your health and hunger, keep the lamps fed with lightseeds, and let the barricades buy you time. Lamps go dark when their fuel runs out — walk up and press E with a lightseed to relight them.

## Run it

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080
```

No build step, no libraries, no network: plain static files, Canvas 2D rendering and WebAudio sound, all hand-written.

Screenshot staging (real rules, fixed seed, autopilot): open `game/index.html?shot=noon|dusk|midnight|dawn`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=d13j2mnv&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>

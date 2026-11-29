# Tumbleworks — a 2D physics sandbox

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/bmbngn/Makefun-physics-sandbox/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/bmbngn/Makefun-physics-sandbox/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Tumbleworks is a 2D physics sandbox built for make.fun's ["Make the best physics sandbox game" bounty](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300). Drag to lay beams, drop crates and balls, hang ropes, and swing a wrecking ball. A free yard plus three challenges — tower, bridge, knockdown — each with a win condition to beat. Everything runs offline in a desktop browser from static files, keyboard and mouse, with touch controls on top.

## How to play

- **Build:** drag to lay beams, place crates and balls, hang ropes
- **Break:** swing the wrecking ball, drop weights, watch it all tumble
- **Challenges:** tower (build tall and hold it), bridge (span the gap), knockdown (flatten the structure)
- **Controls:** mouse / touch to build and drag, keyboard shortcuts on screen

## Run it

The game is plain static files under `game/` with no build step. Serve `game/` with any static HTTP server, for example:

```sh
npx serve game
```

then open http://localhost:3000. `game/index.html` is the entry point; everything the game loads is a file under `game/`, and it makes no network requests.

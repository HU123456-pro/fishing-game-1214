# Emberlake Angler

A complete, original fishing game for the desktop browser: cast from a
wooden dock into Emberlake at dawn, watch the bobber through teasing
nibbles, strike inside the bite window, then fight the fish home on a
tension line — holding to reel, easing off when the line runs red, leaning
the rod against its runs. Every catch is counted in the log with its
species, weight and coin value; the lakeside shop buys the basket and sells
rod, lure and line upgrades. Meet the daily quota before dusk to advance to
a richer, harder day.

Built for the make.fun bounty **“Make the best fishing game”**
(`best-fishing-game-20261213-1200`, 100 USDC across 50 places).

## Play

Serve the `game/` folder with any static HTTP server and open it in a
desktop browser — no build step, no network requests, no assets to load.
Everything (art, sound, fish) is drawn and synthesised in code.

```sh
python3 -m http.server 8080 --directory game
# open http://localhost:8080
```

## Controls

| Input | Action |
| --- | --- |
| Hold **Space** / mouse, release | Charge the cast, throw the bobber |
| **Space** / click on `BITE!` | Set the hook inside the bite window |
| Hold **Space** / mouse | Reel in (watch the tension meter) |
| **A** / **D** (or ←/→) | Lean the rod against the fish's run |
| **S** | Sell the basket at the shop |
| **1** / **2** / **3** | Buy Willow Rod / Firefly Lure / Silk Line |
| **H** · **P** · **M** · **R** | Help · pause · mute · restart day |

Long casts land in deep water where rare fish live; dawn and dusk bring
the glamorous species up. Ten original species — from the Silver Minnow to
the legendary Emberwyrm — each with its own depth, fight and price per
kilogram.

## How it is built

- `game/index.html` — page shell; the game is ES modules under `game/src/`.
- `game/src/world.js` — the cast → wait → bite → reel state machine, the
  swimming fish, day clock, catch log and shop logic (pure, no DOM).
- `game/src/render.js` — canvas art: dawn-to-dusk sky, hills, underwater
  fish, dock and angler, line and bobber, tension meter, log and shop.
- `game/src/species.js` — the fish catalogue, pricing and upgrade table.
- `game/src/audio.js` — WebAudio-synthesised plops, bite alarm and chimes.
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=cover` etc.).
- `main.ts` — hand-in program (Node 22): copies `game/` and `screenshots/`
  to `/output` (or `MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` via
  `vendor/makefun-game.ts`.
- `screenshots/` — four real renders of the game in a browser.

Screenshot scenes are staged deterministically with `?shot=cover|wait|caught|shop&seed=7`,
which freezes the real world mid-fight, mid-wait, on the catch card, and at
the day-end tally — the four frames in `screenshots/` are browser renders of
exactly those scenes.

## Verify the hand-in locally

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see `LICENSE`.

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/HU123456-pro/fishing-game-1214/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/HU123456-pro/fishing-game-1214/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

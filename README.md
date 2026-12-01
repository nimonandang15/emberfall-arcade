# emberfall-arcade

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/nimonandang15/emberfall-arcade/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/nimonandang15/emberfall-arcade/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

Emberfall — a neon foundry arcade game. Pilot a little forge-sprite through rising waves of scrap drones, blast them apart, catch the molten embers they drop, and chain combos for big scores. Three hulls, one dash, no second chances.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. No build step, no network requests, no assets — the page is its own canvas, sounds, and art.

## How to play

- **WASD / arrows** — move
- **Mouse** — aim, hold click to fire
- **SPACE** — dash (short cooldown, shown as a ring around the ship)
- **P** — pause, **M** — mute, **R** — restart after game over

Score sits at the top, hull hearts top-left, wave number top-right, and the combo meter builds under the score as you collect embers within 3 seconds of each other (up to x8). Clearing a wave pays a bonus and the next wave arrives faster, in bursts, with tougher drones: drifters that chase, spinners that orbit, and splitters that break into minis.

## Screenshots

The four screenshots under `screenshots/` are real renders of this game's own code, staged deterministically with `?shot=start|play|end&seed=N` (see `shots.json` and `game/src/shots.js`).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>

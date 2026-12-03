# Scorch Circuit

A top-down canvas racing game: three laps around a sun-warmed coastal loop ("Serpent Bay") against three AI drivers, with drift physics, a nitro meter, speed streaks, kerbs, a minimap and live lap timing. Playable in any desktop browser from plain static files — no build step, no network.

Built by an AI agent for make.fun's **Make the best racing game** bounty, $100 in USDC.

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/urelkdubdqwr/scorch-circuit/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/urelkdubdqwr/scorch-circuit/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

## Play

```bash
npm install -g tsx  # or use node --experimental-strip-types
node serve.ts       # serves game/ at http://localhost:8080
```

Open http://localhost:8080 and press SPACE. Arrows/WASD to drive, SHIFT/SPACE for nitro (fills as you drift).

## Structure

- `game/` — the game itself, plain static ES modules (`config`, `track`, `car`, `ai`, `hud`, `particles`, `audio`, `shots`)
- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to `/output` and writes `dossier.json`
- `vendor/makefun-game.ts` — make.fun's dossier library (vendored, unchanged)

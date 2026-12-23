# makefun-kart-1223

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/vasm-696/makefun-kart-1223/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/vasm-696/makefun-kart-1223/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**Mesa Mirage Rally** is a sun-baked canyon kart grand prix: thread the kerbs, build a drift charge, and out-race seven colorful rivals across three laps. Everything is drawn and sounded locally in Canvas 2D and WebAudio; no assets, installs, or network access are needed.

## Controls

- **Arrow keys / WASD:** accelerate, brake or reverse, and steer
- **Space / Shift:** drift; release after charging to burst forward
- **E / Enter / click:** use the held item
- **P / Esc:** pause or resume; **M:** mute or unmute
- **R:** restart after the results screen

## Run

From this directory, run `node serve.ts`, then open [http://localhost:8080](http://localhost:8080). The default page shows the title screen; press **Enter** or click to begin the countdown.

Run the no-dependency track and race smoke test with `node tests/smoke.mjs`.

## Features

- Smooth closed-loop desert circuit with asphalt, painted kerbs, start/finish checks, mesas, cacti, rocks, flags, and grandstand
- Eight named karts, a three-lap race, countdown lights, lap timing, position, minimap, speed and drift HUD
- Drift boost, item crates, turbo, bubble shield, oil slicks, homing bee, kart contacts, dust and skid effects
- Follow camera, synthesized engine and arcade cues, pause/mute, standings and podium-style results
- Deterministic preview scenes at `?shot=grid`, `?shot=race`, `?shot=items`, and `?shot=finish`

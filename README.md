# emberfall-survival

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/pipiguai87-alt/emberfall-survival/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/pipiguai87-alt/emberfall-survival/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**Emberfall Survival** is an offline desktop browser survival game set in a burned valley. Guard the rescue beacon through three nights and win if it is still lit at dawn on Day 4.

## Run it

From the project root, start a local static server:

```sh
cd game
python3 -m http.server 8080 --bind 127.0.0.1
```

Open `http://127.0.0.1:8080/` in a desktop browser. The game works offline: it loads files from localhost and makes no external network requests. Don't double-click `game/index.html`; browsers block its ES module imports over `file://`.

## How to play

Gather supplies by day, build campfires and barricades, and eat before hunger drains your health. A full day-night cycle takes **180 seconds**, and wolves come out at night. The beacon burns **1 fuel unit per second**, one piece of wood adds **27 seconds** of fuel, and the beacon's light reaches about **70 world units**. Campfires burn about **1.4 fuel units per second**.

| Control | Action |
| --- | --- |
| Click the title screen or press `Enter` | Start |
| `W`, `A`, `S`, `D` or arrow keys | Move |
| Mouse | Aim, target an object, or preview a build |
| Left click in the world | Gather a nearby resource, spend 1 Wood to fuel or relight the beacon, swing your axe, or place the selected structure in build mode |
| `E` | Gather the nearest resource outside build mode |
| `Q` or click a food slot | Eat the first available food (berries, then mushrooms, then meat), or eat the clicked item |
| `B` or click Build mode | Toggle build mode |
| `1` or click Campfire | Select campfire in build mode (5 Wood + 3 Stone) |
| `2` or click Barricade | Select barricade in build mode (4 Wood) |
| `P` / `Esc` or click Pause / Resume | Pause or resume |
| `M` or click the speaker | Mute or unmute |
| `R` or click the restart button on the pause or results screen | Restart |

## Verification

Re-verified over local HTTP after the module split and difficulty changes: **0 network requests outside localhost**, **0 console errors**, and **0 uncaught page errors**. All three endings were tested: win with the beacon lit at dawn, lose with it unlit at dawn, or lose when health reaches zero. `R` started a fresh run after each result. A real third night (four wolves, one red-eyed wolf that ignores firelight) was played through to a win at dawn on Day 4 with the beacon still lit; the campfire was verified to burn out (90 fuel at about 1.4/s, light gone after ~64 s). See `DOSSIER.md` for the full verification log.

To check the dawn outcome, open `http://127.0.0.1:8080/#debug`, start a run, and enter this in the browser console:

```js
window.EMBERFALL_DEBUG.setFuel(110);
window.EMBERFALL_DEBUG.setTimeOfDay(4, '05:59');
```

The clock jumps to one game minute before the rescue. Let the game cross dawn to see the win screen; use `setFuel(0)` instead to test the unlit-beacon loss. The debug hook is inactive without `#debug`.

## Package

Use Node.js 22.18 or newer and run this from the project root:

```sh
node main.ts
```

The command copies `game/` and `screenshots/` into `out/` and writes `out/dossier.json`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>

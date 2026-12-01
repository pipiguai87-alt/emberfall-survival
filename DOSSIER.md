# Emberfall Survival: Design Dossier

Design notes and local verification for the playable game. The grader reads the separate, generated `out/dossier.json`; it does not read this Markdown file.

## Concept

You are a lone survivor in a valley burned by falling embers. A rescue party will look for a signal on the fourth dawn. Daylight is the time to leave camp and collect supplies; night is when you find out whether you gathered enough. Wood spent on a wall cannot also fuel the beacon.

## Controls

Click **Enter the valley** (`#startButton`) or press `Enter` to start. Move with `W`, `A`, `S`, `D` or the arrow keys. Use the mouse to aim and left click to gather, swing the axe, tend the beacon, or place a structure. `E` gathers the nearest resource outside build mode. `Q` eats the first available food; clicking a food slot eats that item. `B` toggles build mode, and `1` or `2` selects a campfire or barricade. Press `P` or `Esc` to pause or resume, `M` to toggle sound, and `R` to restart from a menu.

## Systems

| System | Design |
| --- | --- |
| Day and night | Each day is a chance to forage and prepare. Night reduces visibility and brings wolves toward camp. |
| Health and hunger | Hunger falls over time; eating restores it. Starvation and wolf attacks deplete health. The HUD shows both meters. |
| Gathering and inventory | Gather wood, stone, and food from visible nodes and track each supply in a small inventory. |
| Building | Campfires use wood up front and burn fuel at about 1.4 units per second, leaving dark, non-blocking remains when spent. Barricades delay wolves. Save wood for the rescue beacon, whose light reaches about 70 world units; one wolf on the third night ignores firelight. |
| Wolves | Wolves approach after dark. Firelight deters them, while barricades buy time to refuel or retreat. |
| Win and lose | Win by keeping the beacon lit at dawn after the third night. Lose if health reaches zero or the rescue party misses an unlit beacon at dawn. |

## Files

| Path | Purpose |
| --- | --- |
| `game/index.html` | Browser entry point, UI markup, and styles; loads `src/main.js` as an ES module. |
| `game/src/` | ES modules: `main.js`, `world.js`, `player.js`, `wolves.js`, `beacon.js`, `build.js`, `render.js`, `canvas.js`, `audio.js`, `hud.js`, `clock.js`, `feedback.js`, and `math.js`. |
| `main.ts` | Node entrypoint that copies the game and screenshots and calls the kit's dossier builder. |
| `vendor/makefun-game.ts` | The official kit library, byte-for-byte unchanged. |
| `screenshots/` | Unedited browser captures, ordered by filename with the night wolves scene as the cover. |
| `README.md`, `DOSSIER.md`, `LICENSE`, `.gitignore` | Run instructions, design notes, MIT license, and ignore rules. |
| `out/` | Local generated copy of the hand-in, ignored by Git. |

## Run

From `game/`, run `python3 -m http.server 8080 --bind 127.0.0.1` and open `http://127.0.0.1:8080/` in a desktop browser. The game needs no internet access, but its ES modules must be served over local HTTP rather than opened with `file://`.

To package, use Node.js 22.18 or later and run `node main.ts` from the project root, or `MAKEFUN_OUTPUT_DIR=out node main.ts` to set the output directory explicitly. The grader runs from `/bot` and writes to `/output`; the official JSON embeds the screenshots in filename order (first is the cover) alongside the kit's game source summary.

`window.EMBERFALL_DEBUG` is a test-only hook, inactive without `#debug`; `setTimeOfDay(4, "05:59")` jumps to one game minute before the fourth dawn.

## Verification summary

### Browser playtest (after the module split and difficulty changes)

Re-verified with Playwright and headless Chromium over local HTTP (`python3 -m http.server` in `game/`, `http://127.0.0.1:8xxx/`), since the ES modules are blocked over `file://`. Across all runs: **0 console errors, 0 uncaught page errors, and 0 requests outside `127.0.0.1`** — every request was the local `index.html` plus the 13 `game/src/*.js` modules.

- Clicked Start and moved with `W`, `A`, `S`, and `D` (before/after screenshots differ). Repeated `E` gathers while walking collected 9 Wood, 4 Stone, 10 Berries, and 2 Mushrooms in about a minute.
- Pressed `Q` to eat a berry: berries 4 → 3, hunger 70.0 → 95.8. `P` froze the game clock (elapsed 17.75 → 17.80 over 1.2 s of real time) and `Esc` resumed it.
- Opened build mode with `B`, selected a campfire with `1`, and placed it: Wood 9 → 4, Stone 4 → 1, with a `Campfire · 64s` float. Hovering the beacon reads `1 Wood = 27s (gain 27s now) | Click to feed`.
- `feedBeacon` threshold: at fuel 99.5 a beacon click was refused with `Beacon too full. Adding wood now would waste 16.9s.` and no wood was spent; at fuel 50 the same click fed the beacon, fuel 50.0 → 76.5 and Wood 9 → 8.
- Campfire fuel: placed at elapsed 72.0 with 90 fuel; at +77.1 s of game time its light pool was gone. Pixel comparison at a campfire-only point (850, 350): brightness 108.6 while lit → 42.3 after burnout (≈ the dark control 33.2). The spent campfire is dark remains with no light.
- Night 3 (real, reached by staging the clock through nights 1–3 so the night counter increments properly — a single jump past nightfall skips the wolf schedule): 4 wolves on 4 s intervals, one red-eyed brave wolf that ignores firelight (found live via the hover text `Red-eyed wolf | Click to swing axe (3/3)`). A passive bot standing at the spawn died, and a blind axe-swinging bot died at elapsed 501 with health −8. An aiming bot that hugged the beacon, targeted the red-eyed wolf, and ate when hurt won: elapsed 540.03, Day 4 `06:00`, fuel 38.7, health 83, 3 wolves killed in night 3. The game is still winnable, but standing still no longer is.
- Test-environment note: in headless Chromium (SwiftShader, no vsync) game time ran at roughly 75% of wall-clock time because the frame delta is clamped at 50 ms; on a real 60 fps desktop this does not apply.

### End screens (re-verified after the changes)

Tested over local HTTP with Playwright and headless Chromium. Each case started through the normal UI. The dawn cases set fuel to 110 or 0 seconds and set the clock to Day 4 at `05:59` (539.875 elapsed seconds), then let the next frames cross dawn. For the health case, setting health to 0 during play left the results hidden until the normal update loop ended the run.

| Result | Exact screen text (tag, title, reason) | Days survived |
| --- | --- | ---: |
| Win | `DAWN 04 / SIGNAL RECEIVED` / “They saw the fire.” / “A rescue crew spots the beacon through the morning haze. You made it through all three nights.” | `3 / 3` |
| Unlit beacon | `FIELD LOG / RUN ENDED` / “The signal went dark.” / “You reached the fourth dawn, but the rescue crew passed the unlit beacon.” | `3 / 3` |
| Health depleted | `FIELD LOG / RUN ENDED` / “The valley took you.” / “Your health ran out before rescue arrived.” | `0 / 3` |

- All three cases ended with mode `end` and showed `Try another run R`. In all three cases `R` hid the results and started a fresh Day 1 at `06:00`, with elapsed ≈ 0.6 s, 47 seconds of fuel, 100 health, 100 hunger, and reset stats and inventory (`0 / 0 / 1 / 0 / 0` wood / stone / berries / mushroom / meat).
- Each case loaded only local files: **0 console errors and 0 uncaught page errors**. The `#debug` hook was absent without a hash (verified earlier and unchanged by the split).

### Screenshots

Four unedited Chromium JPEGs at quality 78, all 1280 x 800. All decode successfully and are below the 256 KiB cap. Times and inventory are taken from the visible HUD at capture. Inventory order: wood / stone / berries / mushroom / meat. Captured over local HTTP (`python3 -m http.server` in `game/`), since the ES modules are blocked over `file://`.

| File | Bytes | Dimensions | Day and time | Wolves | Inventory | What it shows |
| --- | ---: | --- | --- | ---: | --- | --- |
| `01-night-wolves.jpg` | 79,740 | 1280 x 800 | Day 1, 21:49 (Night) | 2 | 1 / 1 / 3 / 1 / 0 | Cover: two wolves with glowing eyes near the lit campfire and beacon, with the HUD visible. |
| `02-dawn-beacon.jpg` | 154,289 | 1280 x 800 | Day 4, 05:51 (Dawn) | 0 | 0 / 0 / 1 / 0 / 0 | Fourth dawn: the beacon lit with 1:50 of fuel, Health 100, Hunger 92, and the field pack visible. |
| `03-build-mode.jpg` | 157,212 | 1280 x 800 | Day 1, 06:38 (Dawn) | 0 | 0 / 0 / 1 / 0 / 0 | Build mode open: Campfire (5 Wood + 3 Stone) and Barricade (4 Wood) recipes, a placement preview, and a "Not enough supplies" hint. |
| `04-day-gathering.jpg` | 156,913 | 1280 x 800 | Day 1, 07:43 (Morning) | 0 | 1 / 0 / 1 / 0 / 0 | Player chopping a pine, with `+1 Wood` feedback and the HUD visible. |

### Packaging and integrity

- Ran `node main.ts` twice after the changes. Both runs printed `Packaged game/, screenshots/, and dossier.json.` The `out/dossier.json` md5 was identical both times: `9ebc09ebb015ead442ea976323c6e9e6`.
- Parsed `out/dossier.json` as valid JSON with schema `makefun/dossier/v1`, four images in filename order, and `01-night-wolves.jpg` selected as the cover. Sources load in order `index.html` → `main.js` → `wolves.js` → `math.js` → `feedback.js` → `audio.js` → `beacon.js` → `clock.js` → `build.js` → `world.js` → `canvas.js` → `player.js` → `render.js` → `hud.js`, with `spawnWolf`, `wolfUpdate`, `feedBeacon`, `hitBeacon`, `schedulePack`, and `update` all appearing early in the text.
- `grep` over `game/` for `http://`, `https://`, `fetch(`, `XMLHttpRequest`, and `<link` returns zero hits. `LICENSE` is MIT, and `cmp` confirmed `vendor/makefun-game.ts` is byte-identical to the kit copy.

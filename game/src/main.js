import { hitWolf, schedulePack, spawnWolf, wolfUpdate } from "./wolves.js";
import { FUEL_MAX, INITIAL_FUEL, feedBeacon, fireSources, hitBeacon, rescueOutcome, updateFuel } from "./beacon.js";
import { place, toggleBuild, updateCampfires } from "./build.js";
import { attack, eat, gather, nearestNode, updateHunger, updatePlayer } from "./player.js";
import { hitNode, makeValley, resetNodes, updateNodes, worldMouse } from "./world.js";
import { createDisplay, drawIcon, render, resize, updateCamera } from "./render.js";
import { initAudio, playSound, toggleMute } from "./audio.js";
import { $, all, banner, createHUD, setSoundButton, showEnd, updateHUD } from "./hud.js";
import { CYCLE, NIGHT_START, NIGHT_END, clockAt } from "./clock.js";
import { notify, updateEffects } from "./feedback.js";
import { clamp, range } from "./math.js";

// Keep the update order: starvation, rescue, movement, then the pack.
function update(dt) {
  const s = state, p = s.player;
  const oldClock = clockAt(s.elapsed);
  s.elapsed += dt;
  s.pictureTime += dt;
  s.toast -= dt;
  s.banner -= dt;
  s.hurt -= dt;
  updateFuel(s, dt);
  updateCampfires(s, dt);
  updateHunger(p, dt, oldClock.dark);
  if (p.health <= 0) return end("dead");
  const outcome = rescueOutcome(s);
  if (outcome) return end(outcome);
  updatePlayer(s, world, keys, mouse, display.cam, dt);
  updateNodes(s, world.nodes, dt);
  const current = clockAt(s.elapsed);
  if (oldClock.progress < NIGHT_START && current.progress >= NIGHT_START) {
    s.night++;
    schedulePack(s);
    banner(hud, s, `NIGHT 0${s.night} / 03`, "The pack is out", s.night === 3
      ? "A red-eyed wolf will charge through firelight."
      : "Keep to firelight or drive wolves off with your axe.");
    playSound("howl");
  }
  if (oldClock.progress < NIGHT_END && current.progress >= NIGHT_END) {
    for (const w of s.wolves) w.depart = .001;
    s.wave = [];
    if (s.night === 3) notify(s, "Rescue is almost here. Check the beacon!");
  }
  if (current.progress < oldClock.progress) {
    const day = s.stats.days + 1;
    banner(hud, s, `DAY 0${day} / 03`, day === 3 ? "One night left" : "Morning again",
      day === 3 ? "Save wood for the signal at the fourth dawn." : "Forage while the pack is gone.");
  }
  if (s.wave.length && s.elapsed >= s.wave[0].at) {
    spawnWolf(s, world, s.wave.shift());
  }
  const lights = fireSources(s);
  for (const w of s.wolves) wolfUpdate(s, world, w, dt, lights);
  if (p.health <= 0) return end("dead");
  s.wolves = s.wolves.filter(w => w.depart < 3.5);
  updateEffects(s, dt, lights);
  if (s.elapsed >= s.nextBird) {
    if (current.dark < .24) playSound("bird");
    s.nextBird = s.elapsed + range(Math.random, 10, 20);
  }
}

const keys = new Set();
const mouse = { x: 0, y: 0, inside: false, moved: false };
const canvas = $("world");
const display = createDisplay(canvas);
const hud = createHUD();
const { ui, recipeButtons } = hud;
let state, coverTime = 0, lastFrame = 0, uiTimer = 0;

function reset(mode) {
  state = {
    mode, elapsed: mode === "start" ? 36 : 0, pictureTime: 0, fuel: INITIAL_FUEL,
    player: { x: 827, y: 625, r: 12, aim: -1.15, actAim: -1.15, step: 0, moving: false,
      swing: 0, attack: 0, invul: 0, health: 100, hunger: 100 },
    items: { wood: 0, stone: 0, berries: 1, mushroom: 0, meat: 0 },
    stats: { wood: 0, wolves: 0, days: 0 }, wolves: [], buildings: [],
    particles: [], floated: [], action: null, build: false, selected: "fire",
    night: 0, wave: [], wolfId: 0, toast: 0, banner: 0, notice: "", bad: false,
    nextBird: 7, hurt: 0
  };
  resetNodes(world.nodes);
  keys.clear();
  mouse.moved = false;
  ui.hud.hidden = mode === "start";
  ui.startScreen.hidden = mode !== "start";
  ui.pauseScreen.hidden = true;
  ui.endScreen.hidden = true;
  updateCamera(display, state, 1);
  if (mode === "play") {
    banner(hud, state, "DAY 01 / 03", "First light", "Gather wood, stone and food before dark.");
  }
  refreshHUD();
}

function end(reason) {
  state.mode = "end";
  keys.clear();
  showEnd(hud, state, world, mouse, display.cam, reason);
  playSound(reason === "win" ? "win" : "lose");
}

function start() {
  initAudio();
  reset("play");
  playSound("start");
}
function pause() {
  if (state.mode === "play") {
    state.mode = "pause";
    keys.clear();
    ui.pauseScreen.hidden = false;
    $("resumeButton").focus({ preventScroll: true });
  } else if (state.mode === "pause") {
    state.mode = "play";
    ui.pauseScreen.hidden = true;
    $("resumeButton").blur();
  }
}

function interact(x, y) {
  if (state.build) return place(state, world.nodes, x, y);
  const w = hitWolf(state, x, y);
  if (w) return attack(state, x, y, w);
  if (hitBeacon(x, y)) return feedBeacon(state);
  const n = hitNode(world.nodes, x, y);
  if (n) return gather(state, n);
  attack(state, x, y);
}

function refreshHUD() {
  updateHUD(hud, state, world, mouse, display.cam);
}
function toggleBuilding() {
  toggleBuild(state);
  refreshHUD();
}
function mute() {
  setSoundButton(hud, toggleMute());
}
function resizeDisplay() {
  resize(display);
  if (state) {
    updateCamera(display, state, 1);
    render(display, state, world, mouse, coverTime);
  }
}

function frame(stamp) {
  const dt = lastFrame ? clamp((stamp - lastFrame) / 1000, 0, .05) : 0;
  lastFrame = stamp;
  if (state.mode === "play") {
    update(dt);
    updateCamera(display, state, 1 - Math.exp(-dt * 14));
    uiTimer += dt;
    if (uiTimer >= .085) {
      refreshHUD();
      uiTimer = 0;
    }
  } else if (state.mode === "start") coverTime += dt;
  render(display, state, world, mouse, coverTime);
  requestAnimationFrame(frame);
}

const moveKeys = new Set(["w", "a", "s", "d", "arrowup", "arrowleft", "arrowdown", "arrowright"]);
window.addEventListener("keydown", e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const key = e.key.toLowerCase();
  if (moveKeys.has(key) && state.mode === "play") {
    e.preventDefault(); keys.add(key); return;
  }
  if (key === "m" && !e.repeat) { mute(); return; }
  if (state.mode === "start") {
    if (key === "enter" && !e.repeat) { e.preventDefault(); start(); }
    return;
  }
  if (key === "p" || key === "escape") {
    if (!e.repeat) { e.preventDefault(); pause(); }
    return;
  }
  if ((state.mode === "end" || state.mode === "pause") && key === "r" && !e.repeat) { start(); return; }
  if (state.mode !== "play") return;
  if (key === "e" && !state.build) gather(state, nearestNode(state, world.nodes));
  else if (key === "q" && !e.repeat) eat(state);
  else if (key === "b" && !e.repeat) toggleBuilding();
  else if (state.build && (key === "1" || key === "2")) {
    state.selected = key === "1" ? "fire" : "wall";
    refreshHUD();
  }
});
window.addEventListener("keyup", e => keys.delete(e.key.toLowerCase()));
window.addEventListener("blur", () => keys.clear());
document.addEventListener("visibilitychange", () => {
  if (document.hidden && state.mode === "play") pause();
});
function readMouse(e) {
  const r = canvas.getBoundingClientRect();
  mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top;
  mouse.inside = true;
  mouse.moved = true;
}
canvas.addEventListener("pointermove", readMouse);
canvas.addEventListener("pointerleave", () => { mouse.inside = false; });
canvas.addEventListener("pointerdown", e => {
  if (e.button !== 0 || state.mode !== "play") return;
  initAudio();
  readMouse(e);
  const m = worldMouse(mouse, display.cam);
  interact(m.x, m.y);
});
ui.startScreen.addEventListener("click", start);
$("pauseButton").addEventListener("click", pause);
$("resumeButton").addEventListener("click", pause);
ui.soundButton.addEventListener("click", mute);
ui.buildToggle.addEventListener("click", () => { if (state.mode === "play") toggleBuilding(); });
for (const b of all(".restart")) b.addEventListener("click", start);
for (const b of all("[data-food]")) b.addEventListener("click", () => eat(state, b.dataset.food));
for (const b of recipeButtons) b.addEventListener("click", () => {
  if (state.mode !== "play") return;
  state.selected = b.dataset.recipe;
  refreshHUD();
});
for (const icon of all("[data-icon]")) drawIcon(icon, icon.dataset.icon);
const world = makeValley();
resizeDisplay();
reset("start");

// Test-only hook at #debug; setters leave transitions to the normal game loop.
const debugOnly = fn => (...args) => {
  if (location.hash === "#debug") return fn(...args);
};
const debug = {
  getState: debugOnly(() => {
    const { mode, elapsed, fuel, player, stats, items } = state;
    const { health, hunger } = player;
    const minutes = Math.floor(360 + elapsed * 1440 / CYCLE);
    const day = 1 + Math.floor(minutes / 1440);
    const hourMinute = [Math.floor(minutes / 60) % 24, minutes % 60]
      .map(n => String(n).padStart(2, "0")).join(":");
    return { mode, elapsed, day, hourMinute, fuel, health, hunger, stats: { ...stats }, items: { ...items } };
  }),
  setTimeOfDay: debugOnly((day, hourMinute) => {
    const time = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hourMinute);
    if (!time || !Number.isInteger(day) || day < 1 || day > 4) return;
    const minutes = (day - 1) * 1440 + Number(time[1]) * 60 + Number(time[2]) - 360;
    if (minutes >= 0) state.elapsed = minutes * CYCLE / 1440;
  }),
  setFuel: debugOnly(n => { if (Number.isFinite(n)) state.fuel = clamp(n, 0, FUEL_MAX); }),
  setHealth: debugOnly(n => { if (Number.isFinite(n)) state.player.health = clamp(n, 0, 100); }),
  setHunger: debugOnly(n => { if (Number.isFinite(n)) state.player.hunger = clamp(n, 0, 100); })
};
function exposeDebug() {
  if (location.hash === "#debug") window.EMBERFALL_DEBUG = debug;
  else delete window.EMBERFALL_DEBUG;
}
exposeDebug();
window.addEventListener("hashchange", exposeDebug);

render(display, state, world, mouse, coverTime);
window.addEventListener("resize", resizeDisplay);
requestAnimationFrame(frame);

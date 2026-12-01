import { BEACON_RANGE, FUEL_MAX, FUEL_WOOD, beacon, beaconFuelGain, hitBeacon } from "./beacon.js";
import { buildSite, hasMaterials, recipes } from "./build.js";
import { CYCLE, NIGHT_START, NIGHT_END, clockAt } from "./clock.js";
import { AXE_RANGE, labels } from "./player.js";
import { drawIcon, drawSky } from "./render.js";
import { hitWolf } from "./wolves.js";
import { GATHER_RANGE, hitNode, nodeTypes, worldMouse } from "./world.js";
import { clamp, gap } from "./math.js";

export function updateHUD({ ui, counts, recipeButtons, sky }, state, { nodes, stars }, mouse, cam) {
  const s = state, p = s.player, clock = clockAt(s.elapsed);
  if (s.mode === "start") return;
  setText(ui.healthText, Math.ceil(clamp(p.health, 0, 100)));
  setText(ui.hungerText, Math.ceil(p.hunger));
  ui.healthFill.style.transform = `scaleX(${clamp(p.health / 100, 0, 1)})`;
  ui.hungerFill.style.transform = `scaleX(${p.hunger / 100})`;
  ui.fuelFill.style.transform = `scaleX(${s.fuel / FUEL_MAX})`;
  const sec = Math.ceil(s.fuel);
  setText(ui.fuelText, `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`);
  setText(ui.signalState, sec ? "LIT" : "UNLIT");
  ui.signalState.classList.toggle("out", !sec);
  setText(ui.beaconGoal, s.elapsed >= CYCLE * 3 ? "Fourth dawn" : "Keep lit at the fourth dawn");
  for (const [item, count] of Object.entries(s.items)) setText(counts[item], count);
  const mins = Math.floor(clock.hour * 60);
  setText(ui.clockText, `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`);
  setText(ui.dayText, `DAY 0${s.stats.days + 1} / 03`);
  setText(ui.phase, clock.label);
  drawSky(sky, stars, clock);
  const warning = clock.progress >= NIGHT_START && clock.progress < NIGHT_END;
  ui.warning.hidden = !warning;
  if (warning) {
    const number = s.wolves.length;
    setText(ui.warning, number ? `WOLF WATCH  /  ${number} ${number === 1 ? "WOLF" : "WOLVES"} NEARBY`
      : s.wave.length ? "WOLF WATCH  /  HOWLS IN THE VALLEY" : "WOLF WATCH  /  THE PACK IS GONE");
  }
  ui.banner.hidden = s.banner <= 0 || s.mode === "end";
  ui.toast.hidden = s.toast <= 0 || s.mode === "end";
  if (s.toast > 0) {
    setText(ui.toast, s.notice);
    ui.toast.classList.toggle("bad", s.bad);
  }
  setText(ui.context, describeAction(state, nodes, mouse, cam));
  ui.recipes.hidden = !s.build;
  ui.buildToggle.setAttribute("aria-pressed", s.build);
  for (const b of recipeButtons) {
    b.setAttribute("aria-pressed", b.dataset.recipe === s.selected);
    b.classList.toggle("short", !hasMaterials(state, b.dataset.recipe));
  }
}

export function banner({ ui }, state, tag, title, detail) {
  ui.bannerTag.textContent = tag;
  ui.bannerTitle.textContent = title;
  ui.bannerDetail.textContent = detail;
  state.banner = 4.3;
}

function describeAction(state, nodes, mouse, cam) {
  if (state.build) {
    const m = worldMouse(mouse, cam), r = recipes[state.selected];
    const validation = mouse.inside ? buildSite(state, nodes, state.selected, m.x, m.y) : null;
    return validation?.error || `Click to place ${r.name}  |  B: Exit build mode`;
  }
  if (mouse.inside && mouse.moved) {
    const m = worldMouse(mouse, cam), p = state.player;
    const w = hitWolf(state, m.x, m.y);
    if (w) {
      const name = w.brave ? "Red-eyed wolf" : "Wolf";
      return gap(w, p) > AXE_RANGE ? `${name}  |  Out of axe range` : `${name}  |  Click to swing axe (${w.hp}/3)`;
    }
    if (hitBeacon(m.x, m.y)) {
      if (gap(beacon, p) > BEACON_RANGE) return "Move closer to tend the beacon";
      const gain = beaconFuelGain(state.fuel);
      const detail = !gain ? "Beacon too full" : !state.items.wood ? "No wood" : "Click to feed";
      return `1 Wood = ${FUEL_WOOD}s (gain ${state.items.wood ? gain : 0}s now)  |  ${detail}`;
    }
    const n = hitNode(nodes, m.x, m.y);
    if (n) {
      const names = { pine: "Pine", rock: "Outcrop", bush: "Berry bush", mushroom: "Mushrooms" };
      const verbs = { pine: "Chop", rock: "Mine", bush: "Pick", mushroom: "Pick" };
      return `${names[n.kind]}  |  ${gap(n, p) <= GATHER_RANGE ? `Click: ${verbs[n.kind]} (+1 ${labels[nodeTypes[n.kind].item]})` : "Move closer"}`;
    }
  }
  return "E: Gather nearby  ·  Q: Eat  ·  Click: Tend beacon or swing axe";
}
function setText(el, text) {
  text = String(text);
  if (el.textContent !== text) el.textContent = text;
}

export const $ = id => document.getElementById(id);
export const all = selector => Array.from(document.querySelectorAll(selector));

export function createHUD() {
  const ui = Object.fromEntries([
    "hud", "startScreen", "pauseScreen", "endScreen", "warning", "banner",
    "bannerTag", "bannerTitle", "bannerDetail", "context", "toast", "dayText",
    "clockText", "phase", "signalState", "fuelText", "healthText",
    "hungerText", "fuelFill", "healthFill", "hungerFill", "buildToggle",
    "recipes", "soundButton", "beaconGoal"
  ].map(id => [id, $(id)]));
  const counts = Object.fromEntries(Object.keys(labels).map(item => [item, $(`${item}Count`)]));
  const recipeButtons = all("[data-recipe]");
  const soundIcon = ui.soundButton.querySelector("canvas");
  const sky = $("sky").getContext("2d");
  return { ui, counts, recipeButtons, soundIcon, sky };
}

export function showEnd(hud, state, world, mouse, cam, reason) {
  const { ui } = hud;
  const win = reason === "win";
  $("endTag").textContent = win ? "DAWN 04 / SIGNAL RECEIVED" : "FIELD LOG / RUN ENDED";
  $("endTitle").textContent = win ? "They saw the fire." : reason === "dark" ? "The signal went dark." : "The valley took you.";
  $("endDetail").textContent = win ? "A rescue crew spots the beacon through the morning haze. You made it through all three nights."
    : reason === "dark" ? "You reached the fourth dawn, but the rescue crew passed the unlit beacon."
    : "Your health ran out before rescue arrived.";
  $("statDays").textContent = `${state.stats.days} / 3`;
  $("statWood").textContent = state.stats.wood;
  $("statWolves").textContent = state.stats.wolves;
  updateHUD(hud, state, world, mouse, cam);
  ui.endScreen.hidden = false;
  ui.endScreen.querySelector("button").focus({ preventScroll: true });
}

export function setSoundButton({ ui, soundIcon }, muted) {
  ui.soundButton.setAttribute("aria-pressed", muted);
  ui.soundButton.title = muted ? "Unmute (M)" : "Mute (M)";
  ui.soundButton.setAttribute("aria-label", muted ? "Unmute" : "Mute");
  drawIcon(soundIcon, "sound", muted);
}

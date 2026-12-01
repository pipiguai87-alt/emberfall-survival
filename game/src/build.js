import { beacon } from "./beacon.js";
import { W, H, trailSign, waterFactor } from "./world.js";
import { clamp, dist, gap } from "./math.js";
import { addFloat, burst, notify } from "./feedback.js";
import { playSound } from "./audio.js";

export function buildSite(state, nodes, kind, rawX, rawY) {
  const x = Math.round(rawX / 2) * 2, y = Math.round(rawY / 2) * 2;
  const b = recipes[kind];
  const spot = { kind, x, y, r: b.r };
  if (kind === "fire") Object.assign(spot, { fuel: b.fuel, light: b.light });
  const half = b.half || 0;
  const check = o => dist(clamp(o.x, x - half, x + half), y,
    o.kind === "wall" ? clamp(x, o.x - 25, o.x + 25) : o.x, o.y) < b.r + o.r + 5 ||
    (kind === "wall" && o.kind === "wall" && Math.abs(y - o.y) < b.r + o.r + 5 && Math.abs(x - o.x) < 51);
  let error = "";
  if (!hasMaterials(state, kind)) error = `Not enough supplies for ${b.name.toLowerCase()}.`;
  else if (gap(spot, state.player) > BUILD_RANGE) error = "Too far away to build.";
  else if (x - half - b.r < 14 || x + half + b.r > W - 14 || y < 35 || y > H - 30 ||
    [-half, 0, half].some(offset => waterFactor(x + offset, y) < 1.15) ||
    check(state.player) || check(beacon) || check(trailSign) ||
    nodes.some(n => n.left && check(n)) || state.buildings.some(check) || state.wolves.some(check)) {
    error = "That spot is occupied.";
  }
  return { spot, error };
}

export function toggleBuild(state) {
  state.build = !state.build;
  state.action = null;
}

export function place(state, nodes, x, y) {
  const { spot, error } = buildSite(state, nodes, state.selected, x, y);
  if (error) return notify(state, error, true);
  const r = recipes[spot.kind];
  state.items.wood -= r.wood;
  state.items.stone -= r.stone;
  state.buildings.push(spot);
  const isFire = spot.kind === "fire";
  const label = isFire ? `${r.name} · ${Math.round(spot.fuel / FIRE_BURN_RATE)}s` : r.name;
  addFloat(state, spot.x, spot.y - (isFire ? 40 : 30), label);
  burst(state, spot.x, spot.y - 6, "#e3ba85", 11);
  playSound("build");
}

export function updateCampfires(state, dt) {
  for (const b of state.buildings) {
    if (b.kind !== "fire" || b.fuel <= 0) continue;
    b.fuel = Math.max(0, b.fuel - dt * FIRE_BURN_RATE);
    if (b.fuel === 0) b.light = 0;
  }
}

export function hasMaterials(state, kind) {
  const b = recipes[kind];
  return state.items.wood >= b.wood && state.items.stone >= b.stone;
}

const BUILD_RANGE = 122;
const FIRE_BURN_RATE = 1.4;
export const recipes = {
  fire: { wood: 5, stone: 3, name: "Campfire", r: 16, light: 139, fuel: 90 },
  wall: { wood: 4, stone: 0, name: "Barricade", r: 12, half: 25 }
};

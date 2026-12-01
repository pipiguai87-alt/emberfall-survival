import { CYCLE } from "./clock.js";
import { gap } from "./math.js";
import { addFloat, burst, notify } from "./feedback.js";
import { playSound } from "./audio.js";

export function feedBeacon(state) {
  if (gap(beacon, state.player) > BEACON_RANGE) return notify(state, "Move closer to the beacon.", true);
  const gain = beaconFuelGain(state.fuel);
  if (!gain) {
    const waste = state.fuel - (FUEL_MAX - FUEL_WOOD);
    const seconds = waste < .1 ? "less than 0.1s" : `${Number(waste.toFixed(1))}s`;
    return notify(state, `Beacon too full. Adding wood now would waste ${seconds}.`);
  }
  if (!state.items.wood) return notify(state, "The beacon needs wood. Gather from a pine.", true);
  state.items.wood--;
  state.fuel += gain;
  burst(state, beacon.x, beacon.y - 64, "#ffb45e", 13, "ember");
  addFloat(state, beacon.x, beacon.y - 75, `+${gain}s`);
  playSound("fuel");
}

export function beaconFuelGain(fuel) {
  return fuel > FUEL_MAX - FUEL_WOOD ? 0 : FUEL_WOOD;
}

export function updateFuel(s, dt) {
  s.fuel = Math.max(0, s.fuel - dt);
}

export function rescueOutcome(s) {
  s.stats.days = Math.min(3, Math.floor(s.elapsed / CYCLE));
  if (s.elapsed >= 3 * CYCLE) return s.fuel > 0 ? "win" : "dark";
  return null;
}

export const beacon = { x: 846, y: 548, r: 27, kind: "beacon" };
export const FUEL_MAX = 110, INITIAL_FUEL = 48;
export const BEACON_RANGE = 86;
export const FUEL_WOOD = 27;

export function fireSources(state) {
  const list = state.buildings.filter(b => b.kind === "fire" && b.light > 0);
  if (state.fuel > 0) list.push({ ...beacon, light: 70 });
  return list;
}

export function hitBeacon(x, y) {
  return Math.abs(x - beacon.x) < 30 && y > beacon.y - 70 && y < beacon.y + 18;
}

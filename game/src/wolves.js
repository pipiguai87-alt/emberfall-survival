import { TAU, angleGap, clamp, dist, gap, range } from "./math.js";
import { addFloat } from "./feedback.js";
import { playSound } from "./audio.js";

export function schedulePack(state) {
  const finalNight = state.night === 3;
  const heading = finalNight ? range(Math.random, 0, TAU) : null;
  state.wave = Array.from({ length: state.night + 1 }, (_, i) => ({
    at: state.elapsed + 1 + i * (finalNight ? 4 : 7),
    heading: finalNight ? heading + (i % 2) * Math.PI : null,
    brave: finalNight && i === 1
  }));
}

export function spawnWolf(state, { width, height, canStand }, entry) {
  const p = state.player;
  let x, y;
  for (let i = 0; i < 80; i++) {
    // Prefer the assigned route, but allow spawns near map edges and water.
    const a = entry.heading !== null && i < 56 ? entry.heading + range(Math.random, -TAU / 6, TAU / 6)
      : range(Math.random, 0, TAU);
    const d = range(Math.random, 330, 485);
    x = clamp(p.x + Math.cos(a) * d, 33, width - 33);
    y = clamp(p.y + Math.sin(a) * d, 33, height - 33);
    if (dist(x, y, p.x, p.y) > 255 && canStand(state, x, y, 12)) {
      state.wolves.push({ x, y, r: 12, hp: 3, id: ++state.wolfId, angle: Math.atan2(p.y - y, p.x - x),
        flash: 0, stun: 0, kx: 0, ky: 0, step: 0, bite: .25, depart: 0, brave: entry.brave });
      playSound("howl");
      return;
    }
  }
  state.wave.push({ ...entry, at: state.elapsed + .35 });
  if (state.night === 3) state.wave.sort((a, b) => a.at - b.at);
}

export function wolfUpdate(state, { canStand, move }, w, dt, lights) {
  const p = state.player;
  w.flash = Math.max(0, w.flash - dt);
  w.bite = Math.max(0, w.bite - dt);
  if (w.stun > 0) {
    w.stun -= dt;
    move(state, w, w.kx * dt, w.ky * dt);
    w.kx *= Math.exp(-8 * dt);
    w.ky *= Math.exp(-8 * dt);
    return;
  }
  const distance = gap(w, p);
  let angle = Math.atan2(p.y - w.y, p.x - w.x);
  let speed = distance < 235 ? 129 + state.night * 7 : 111;
  let repel = false, repelX = 0, repelY = 0;
  if (!w.brave) {
    for (const light of lights) {
      const d = gap(w, light);
      const radius = light.light * (w.flee ? 1.10 : 1);
      if (d >= radius) continue;
      const power = (radius - d + 10) / Math.max(1, d);
      repelX += (w.x - light.x) * power;
      repelY += (w.y - light.y) * power;
      repel = true;
    }
  }
  if (repel) {
    angle = Math.atan2(repelY, repelX) + Math.sin(state.elapsed * 3 + w.id) * .34;
    speed = 139;
    w.flee = true;
  } else {
    w.flee = false;
    for (const other of state.wolves) {
      if (other === w || gap(other, w) > 41) continue;
      angle += angleGap(Math.atan2(w.y - other.y, w.x - other.x), angle) * .29;
    }
  }
  if (w.depart) {
    w.depart += dt;
    angle = Math.atan2(w.y - p.y, w.x - p.x);
    speed = 153;
  }
  const side = w.id % 2 ? 1 : -1;
  for (const offset of [0, .47 * side, -.47 * side, .92 * side, -.92 * side, 1.52 * side, -1.52 * side, 2.3 * side]) {
    const a = angle + offset;
    const dx = Math.cos(a), dy = Math.sin(a);
    if (!canStand(state, w.x + dx * 15, w.y + dy * 15, w.r)) continue;
    move(state, w, dx * dt * speed, dy * dt * speed);
    w.angle += angleGap(a, w.angle) * Math.min(1, dt * 14);
    w.step += dt * speed * .10;
    break;
  }
  if (!w.depart && !repel && distance < 29 && w.bite <= 0 && p.invul <= 0) {
    const knock = Math.atan2(p.y - w.y, p.x - w.x);
    move(state, p, Math.cos(knock) * 17, Math.sin(knock) * 17);
    p.health -= 12;
    p.invul = 1.15;
    w.bite = 1.4;
    state.action = null;
    state.hurt = .46;
    addFloat(state, p.x, p.y - 34, "-12 Health", "#ff9c86");
    playSound("bite");
  }
}

export function hitWolf(state, x, y) {
  let best = null, score = 37;
  for (const w of state.wolves) {
    if (w.depart) continue;
    const d = dist(w.x, w.y - 8, x, y);
    if (d < score) { best = w; score = d; }
  }
  return best;
}

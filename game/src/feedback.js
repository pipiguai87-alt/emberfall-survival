import { range } from "./math.js";

export function notify(state, text, bad = false) {
  state.notice = text;
  state.bad = bad;
  state.toast = 2.6;
}

export function addFloat(state, x, y, text, color = "#fff0c8") {
  state.floated.push({ x, y, text, color, life: 1.22 });
}
export function burst(state, x, y, color, num, kind = "chip") {
  for (let i = 0; i < num; i++) {
    const life = range(Math.random, .30, kind === "ember" ? 1.3 : .72);
    state.particles.push({ x: x + range(Math.random, -9, 9), y: y + range(Math.random, -5, 5),
      dx: range(Math.random, -35, 35), dy: range(Math.random, -62, -15), life, max: life, color, kind });
  }
}

export function updateEffects(s, dt, lights) {
  for (const light of lights) {
    if (Math.random() < dt * (light.kind === "beacon" ? 15 : 8) && s.particles.length < 360) {
      burst(s, light.x, light.y - (light.kind === "beacon" ? 61 : 16), "#ffd184", 1, "ember");
    }
  }
  s.particles = s.particles.filter(e => e.life > 0);
  for (const e of s.particles) {
    e.life -= dt;
    e.x += e.dx * dt;
    e.y += e.dy * dt;
    e.dy += (e.kind === "chip" ? 100 : -4) * dt;
  }
  s.floated = s.floated.filter(f => f.life > 0);
  for (const f of s.floated) { f.life -= dt; f.y -= dt * 25; }
}

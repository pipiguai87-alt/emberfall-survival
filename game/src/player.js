import { GATHER_RANGE, nodeTypes, worldMouse } from "./world.js";
import { angleGap, blend, dist, gap } from "./math.js";
import { addFloat, burst, notify } from "./feedback.js";
import { playSound } from "./audio.js";

function drawSwing(state, angle, duration = .29) {
  state.player.actAim = angle;
  state.player.swing = duration;
}
export function attack(state, x, y, target) {
  const p = state.player;
  if (p.attack > 0) return;
  if (target && gap(p, target) > AXE_RANGE) return notify(state, "Move closer to swing the axe.", true);
  if (!target && dist(x, y, p.x, p.y) > AXE_RANGE + 14) return;
  state.action = null;
  const angle = Math.atan2((target?.y ?? y) - p.y, (target?.x ?? x) - p.x);
  drawSwing(state, angle);
  p.attack = .47;
  playSound("swing");
  if (!target) target = state.wolves.find(w => !w.depart && gap(w, p) < AXE_RANGE &&
    Math.abs(angleGap(Math.atan2(w.y - p.y, w.x - p.x), angle)) < .55);
  if (!target) return;
  target.hp--;
  target.flash = .24;
  target.stun = .29;
  target.kx = Math.cos(angle) * 290;
  target.ky = Math.sin(angle) * 290;
  burst(state, target.x, target.y - 9, "#e99a7a", 8);
  playSound("growl");
  if (target.hp === 0) {
    state.wolves.splice(state.wolves.indexOf(target), 1);
    state.stats.wolves++;
    state.items.meat++;
    addFloat(state, target.x, target.y - 18, "+1 Meat");
    burst(state, target.x, target.y, "#c7b3a0", 12);
    playSound("pickup");
  }
}

export function updatePlayer(s, { move }, keys, mouse, cam, dt) {
  const p = s.player;
  p.invul = Math.max(0, p.invul - dt);
  p.attack = Math.max(0, p.attack - dt);
  p.swing = Math.max(0, p.swing - dt);
  const x = Number(keys.has("d") || keys.has("arrowright")) - Number(keys.has("a") || keys.has("arrowleft"));
  const y = Number(keys.has("s") || keys.has("arrowdown")) - Number(keys.has("w") || keys.has("arrowup"));
  const speed = (p.hunger <= 0 ? 163 : 186) / (x && y ? Math.SQRT2 : 1);
  p.moving = (x || y) ? move(s, p, x * speed * dt, y * speed * dt) : false;
  if (p.moving) p.step += dt * 16;
  if (mouse.moved) {
    const m = worldMouse(mouse, cam);
    p.aim = Math.atan2(m.y - p.y, m.x - p.x);
  } else if (x || y) p.aim = Math.atan2(y, x);
  if (s.action) {
    const a = s.action;
    if (gap(a.node, p) > GATHER_RANGE + 8) {
      s.action = null;
    } else {
      a.left -= dt;
      if (!a.struck && a.left < a.duration * .5) {
        a.struck = true;
        drawSwing(s, p.actAim, .19);
        a.node.shake = .20;
      }
      if (a.left <= 0) {
        finishGather(s, a.node);
        s.action = null;
      }
    }
  }
}
export function updateHunger(p, dt, dark) {
  p.hunger = Math.max(0, p.hunger - dt * blend(.47, .88, dark));
  if (p.hunger <= 0) p.health -= 2.8 * dt;
}

export function eat(state, item) {
  if (state.mode !== "play") return;
  if (!item) item = Object.keys(food).find(k => state.items[k]);
  if (!item || !state.items[item]) return notify(state, "No food in that slot.", true);
  const p = state.player;
  if (p.hunger >= 99.8 && p.health >= 100) return notify(state, "Already full and healthy.");
  state.items[item]--;
  p.hunger = Math.min(100, p.hunger + food[item][0]);
  p.health = Math.min(100, p.health + food[item][1]);
  addFloat(state, p.x, p.y - 32, `Ate ${labels[item]}`, "#e1f6ab");
  playSound("eat");
}

export function nearestNode(state, nodes) {
  let best = null, distance = GATHER_RANGE;
  for (const n of nodes) {
    if (!n.left) continue;
    const d = gap(n, state.player);
    if (d < distance) { best = n; distance = d; }
  }
  return best;
}
export function gather(state, n) {
  if (!n) { notify(state, "No resources within reach.", true); return; }
  if (gap(n, state.player) > GATHER_RANGE) { notify(state, "Move closer to gather.", true); return; }
  if (state.action?.node === n) return;
  const type = nodeTypes[n.kind];
  state.action = { node: n, left: type.time, duration: type.time, struck: false };
  state.player.actAim = Math.atan2(n.y - state.player.y, n.x - state.player.x);
  drawSwing(state, state.player.actAim, .27);
  playSound(n.kind === "pine" ? "chop" : n.kind === "rock" ? "mine" : "pluck");
}

function finishGather(state, n) {
  const type = nodeTypes[n.kind];
  n.left--;
  n.shake = .24;
  if (!n.left) n.readyAt = state.elapsed + type.regrow;
  state.items[type.item]++;
  if (type.item === "wood") state.stats.wood++;
  addFloat(state, n.x, n.y - 21, `+1 ${labels[type.item]}`);
  burst(state, n.x, n.y - 13, type.color, 7);
  playSound("pickup");
}

export const AXE_RANGE = 95;
export const labels = { wood: "Wood", stone: "Stone", berries: "Berries", mushroom: "Mushroom", meat: "Meat" };
const food = { berries: [26, 5], mushroom: [36, 9], meat: [49, 13] };

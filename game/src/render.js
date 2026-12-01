import {
  W, H, GATHER_RANGE, trailSign,
  backgroundDetails, drawNode, drawSign, hitNode, mushroom, stone, stump, worldMouse
} from "./world.js";
import { BEACON_RANGE, beacon, fireSources, hitBeacon } from "./beacon.js";
import { buildSite } from "./build.js";
import { AXE_RANGE } from "./player.js";
import { hitWolf } from "./wolves.js";
import { NIGHT_START, clockAt } from "./clock.js";
import { ellipse, line, poly } from "./canvas.js";
import { TAU, blend, clamp, gap, rgb } from "./math.js";

export function render(display, state, world, mouse, coverTime) {
  const { ctx, view } = display;
  const { terrain, ripples, brush, nodes, flies } = world;
  const clock = clockAt(state.elapsed), t = state.mode === "start" ? coverTime : state.pictureTime;
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.fillStyle = "#4a6850"; ctx.fillRect(0, 0, view.w, view.h);
  worldTransform(display);
  ctx.drawImage(terrain, 0, 0);
  backgroundDetails(ctx, ripples, t);
  const visible = [...brush, ...nodes, ...state.buildings, beacon, trailSign, state.player, ...state.wolves]
    .filter(o => isVisible(display, o.x, o.y, 145)).sort((a,b) => a.y - b.y);
  for (const o of visible) {
    if (o === state.player) survivor(ctx, o);
    else if (o === beacon) drawBeacon(ctx, state, t);
    else if (o === trailSign) drawSign(ctx);
    else if (o.kind === "stump") {
      ctx.save(); ctx.translate(o.x, o.y); ctx.scale(o.size, o.size); stump(ctx); ctx.restore();
    } else if (o.kind === "fire" || o.kind === "wall") building(ctx, o, t);
    else if (o.kind) drawNode(ctx, o);
    else wolf(ctx, o);
  }
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  dayLighting(display, state, clock, t);
  worldTransform(display);
  for (const w of state.wolves) if (isVisible(display, w.x, w.y, 60)) wolfEyes(ctx, w);
  drawEffects(display, state, flies, clock, t);
  visualInteractions(display, state, nodes, mouse);
}

export function createDisplay(canvas) {
  const ctx = canvas.getContext("2d", { alpha: false });
  const shadeCanvas = document.createElement("canvas");
  const shade = shadeCanvas.getContext("2d");
  const cam = { x: 0, y: 0, scale: 1 };
  const view = { w: 0, h: 0, dpr: 1 };
  return { canvas, ctx, shadeCanvas, shade, cam, view };
}

export function updateCamera({ cam, view }, state, factor) {
  const cover = state.mode === "start";
  const p = state.player, width = view.w / cam.scale, height = view.h / cam.scale;
  const x = width > W ? (W - width) / 2 : clamp(p.x - width * (cover ? .69 : .5), 0, W - width);
  const y = height > H ? (H - height) / 2 : clamp(p.y - height * .53, 0, H - height);
  cam.x = blend(cam.x, x, factor);
  cam.y = blend(cam.y, y, factor);
}

export function resize({ canvas, shadeCanvas, cam, view }) {
  view.w = canvas.clientWidth;
  view.h = canvas.clientHeight;
  view.dpr = Math.min(devicePixelRatio || 1, 1.75);
  canvas.width = shadeCanvas.width = Math.round(view.w * view.dpr);
  canvas.height = shadeCanvas.height = Math.round(view.h * view.dpr);
  cam.scale = clamp(view.h / 685, .84, 1.42);
}

function flame(c, x, y, size, t) {
  c.save(); c.translate(x, y); c.scale(size, size);
  const a = Math.sin(t * 11), b = Math.sin(t * 15 + 1);
  ellipse(c, 0, -6, 13, 8, "#ff783c65");
  c.beginPath(); c.moveTo(-11,1);
  c.bezierCurveTo(-20,-12,-7,-17,-9 + b*2,-29 + a*3);
  c.quadraticCurveTo(-2,-28,-3,-19);
  c.bezierCurveTo(4,-23,6 + a*2,-28,4 + b*3,-40 + a*3);
  c.bezierCurveTo(13,-33,19,-18,13,-12);
  c.quadraticCurveTo(19,-17,18,-21);
  c.quadraticCurveTo(25,-5,10,2); c.closePath();
  c.fillStyle = "#ee6c38"; c.fill();
  c.beginPath(); c.moveTo(-9,1); c.quadraticCurveTo(-14,-10,-6,-19);
  c.quadraticCurveTo(-6,-11,-1,-12);
  c.quadraticCurveTo(9,-19,7 + b*3,-30 + a*2);
  c.quadraticCurveTo(20,-14,11,-3); c.quadraticCurveTo(8,5,-9,1);
  c.fillStyle = "#ffb54f"; c.fill();
  c.beginPath(); c.moveTo(-6,2); c.quadraticCurveTo(-9,-4,-1,-12);
  c.quadraticCurveTo(0,-4,3,-8); c.quadraticCurveTo(7,-13,6,-19 + b*2);
  c.quadraticCurveTo(14,-7,7,0); c.closePath();
  c.fillStyle = "#fff0af"; c.fill();
  c.restore();
}
function drawBeacon(c, state, t) {
  c.save(); c.translate(beacon.x, beacon.y);
  ellipse(c, 16, 6, 52, 15, "#44493159", -.09);
  ellipse(c, 0, 3, 34, 14, "#6d5b486c");
  for (const dx of [-24, -12, 2, 16, 25]) stone(c, dx, 6 - Math.abs(dx) * .16, .58, dx > 0);
  for (const dx of [-18, -5, 9, 21]) stone(c, dx, -5 - Math.abs(dx) * .15, .51, dx < 0);
  line(c, "#473b30", 7, -20,-8, -12,-45, 12,-45, 22,-8);
  line(c, "#a27d52", 3.5, -21,-10, -12,-45, 12,-45, 21,-10);
  line(c, "#513f2f", 5, 16,-17, -15,-37, 16,-44);
  line(c, "#bb9662", 2, 15,-18, -13,-36, 15,-43);
  line(c, "#d6b785", 5, -16,-32, -10,-30);
  line(c, "#d6b785", 5, 11,-32, 16,-34);
  line(c, "#4d4835", 3, -30,3, -32,-55);
  line(c, "#d2a967", 1, -31,1, -33,-53);
  poly(c, [-33,-53, -52,-48 + Math.sin(t*2.9)*2, -47,-43, -52,-38, -33,-42], "#b75447", "#5c4036");
  line(c, "#ebad81", 1, -35,-50, -49,-47 + Math.sin(t*2.9)*1.4);
  if (state.fuel > 0) {
    if (clockAt(state.elapsed).dark < .75) {
      const p = c.createRadialGradient(0, -58, 1, 0, -58, 48);
      p.addColorStop(0, "#ffe19d8f"); p.addColorStop(1, "#ffad3c00");
      ellipse(c, 0, -58, 48, 48, p);
    }
    flame(c, 0, -55, .91 + Math.min(.22, state.fuel / 370), t);
  }
  ellipse(c, 0, -53, 24, 6, state.fuel > 0 ? "#a55b34" : "#353935");
  poly(c, [-24,-54,-18,-43,-12,-40,12,-40,18,-43,24,-54,14,-50,-14,-50], "#4d4940", "#343c34");
  for (const x of [-19, -11, -3, 5, 13, 21]) {
    line(c, state.fuel > 0 ? "#d69655" : "#84806a", 1.7, x,-53, x*.66,-43);
  }
  line(c, "#dbc797", 1.3, -24,-54, -12,-51, 12,-51, 24,-54);
  c.restore();
}

function campfire(c, t, lit) {
  ellipse(c, 4, 2, 23, 8, "#3c413458");
  ellipse(c, 0, -1, 17, 9, lit ? "#4d4333" : "#30322e");
  for (let i = 0; i < 10; i++) {
    const a = i * TAU / 10;
    stone(c, Math.cos(a) * 17, Math.sin(a) * 7, .21 + i % 3 * .035, i % 2);
  }
  line(c, lit ? "#76523a" : "#252823", 4, -10,1, 8,-6);
  line(c, lit ? "#866146" : "#42443e", 4, 9,0, -8,-6);
  if (lit) flame(c, 0, -4, .67, t);
  stone(c, -7, 5, .22, 1); stone(c, 4, 6, .22, 0);
}
function wall(c) {
  ellipse(c, 5, 1, 34, 8, "#283f345a");
  line(c, "#5d4432", 5, -30,-8, 30,-8);
  line(c, "#7b5235", 5, -29,-21, 29,-21);
  for (let i = 0; i < 7; i++) {
    const x = i * 8 - 24, top = i % 2 ? -32 : -37;
    poly(c, [x-4,1,x-5,top+9,x,top,x+4,top+7,x+4,1], i % 2 ? "#996344" : "#ad794e", "#58422e");
    poly(c, [x-4,top+9,x,top,x-1,top+12,x-2,0,x-4,0], "#d2aa6e");
    line(c, "#735037", 1, x+1,top+15, x+1,-3);
    ellipse(c, x, -10, 1.4, 1.1, "#f6df9c");
  }
  line(c, "#604831", 3.2, -30,-6, 30,-6);
  line(c, "#bf9a64", 1.3, -29,-7, 29,-7);
  line(c, "#d5b881", 2.3, -25,-22, -20,-18, -25,-17);
  line(c, "#d5b881", 2.3, 22,-22, 27,-18, 22,-16);
}
function building(ctx, b, t, ghost = false) {
  ctx.save(); ctx.translate(b.x, b.y);
  if (b.kind === "fire") campfire(ctx, ghost ? 0 : t, b.light > 0); else wall(ctx);
  ctx.restore();
}

function survivor(c, p) {
  const aim = p.swing > 0 ? p.actAim : p.aim;
  const dx = Math.cos(aim), dy = Math.sin(aim), face = dx < 0 ? -1 : 1;
  const pace = p.moving ? Math.sin(p.step) : 0;
  ellipse(c, p.x + 4, p.y + 1, 17, 6, "#233b3770");
  c.save(); c.translate(p.x, p.y - Math.abs(pace) * 1.7);
  if (p.invul > 0 && Math.sin(p.invul * 43) > .5) c.globalAlpha = .67;
  for (const i of [-1, 1]) {
    const fx = i * 5 + pace * dx * i * 4, fy = 2 + pace * dy * i * 3;
    line(c, "#2d3835", 6, i*4,-9, fx,fy-3);
    line(c, "#554638", 5.7, fx - 1,fy, fx + face*3,fy);
    line(c, "#e2b884", 1.2, fx,fy-1.4, fx + face*2,fy-1.4);
  }
  ellipse(c, 0, -15, 11, 12, "#28463d");
  ellipse(c, 1.8 * face, -16, 8.7, 10, "#547c6c");
  line(c, "#a9c28f", 1.3, -5,-13, 4,-12, 7,-15);
  const back = -5.8 * dx;
  const backH = dy < -.25 ? 11 : 9;
  ellipse(c, back, -17, 8, backH, "#483b2f");
  ellipse(c, back - 1, -18, 6.6, backH - 1.3, "#b78754");
  ellipse(c, back, -23, 6.3, 4, "#e2ab6c");
  line(c, "#6c513a", 1.4, back-4,-19, back+4,-19, back+3,-13, back-3,-13, back-4,-19);
  ellipse(c, back, -15.5, 1.2, 1.1, "#ffe0a3");
  line(c, "#263f38", 6, dx*6,-20, dx*12,-16 + dy*5);
  line(c, "#7a9c77", 3.8, dx*7,-20, dx*11,-17 + dy*5);
  ellipse(c, dx*12, -15 + dy * 5, 3, 3, "#ddaa7d");
  ellipse(c, dx * 2, -28, 8, 8, "#42392e");
  ellipse(c, dx * 3, -27, 6.4, 6, "#e1ae80");
  if (dy > -.44) ellipse(c, dx * 5 + face * 2, -27, 1, 1.2, "#332e29");
  line(c, "#f1c190", 1.3, dx*2,-24, dx*4+1,-24);
  ellipse(c, dx * 2, -33, 8.8, 4.8, "#53473a", -.04);
  ellipse(c, dx * 2 - 1, -34, 6.8, 3.8, "#bd8d56");
  ellipse(c, dx * 4 + face * 2, -30.5, 7.4, 2, "#d4a868", dy * .15);
  line(c, "#e48e56", 3.5, -6,-22, 1,-20, 7,-22);
  line(c, "#e48e56", 2.4, -6,-21, -10,-18, -13,-18 + pace * 2);
  const a = p.swing > 0 ? aim + blend(1.3, -.95, clamp(p.swing / .29, 0, 1)) : aim - .48;
  const armX = dx * 12, armY = -15 + dy * 5;
  c.save(); c.translate(armX, armY); c.rotate(a);
  line(c, "#614732", 3, -4,0, 15,0);
  line(c, "#d6a875", 1.1, 1,-.5, 15,-.5);
  poly(c, [10,-2,12,-8,19,-7,21,-1,17,2], "#adc0bd", "#415552");
  line(c, "#eef1cf", 1.05, 13,-7, 18,-6, 20,-2);
  c.restore(); c.restore();
  if (p.swing > .035) {
    c.beginPath(); c.ellipse(p.x, p.y - 10, 36, 23, 0, a - .57, a + .34);
    c.lineWidth = 3; c.strokeStyle = "#fff2ba98"; c.stroke();
  }
}

function wolf(c, w) {
  const f = Math.cos(w.angle) < 0 ? -1 : 1;
  const tilt = Math.sin(w.angle) * .37;
  const step = Math.sin(w.step);
  ellipse(c, w.x + 3, w.y + 1, 25, 7, "#151d265b");
  c.save(); c.translate(w.x,w.y - Math.abs(step) * 1.5); c.scale(f,1); c.rotate(tilt * f);
  c.lineCap = "round";
  for (const i of [-1,1]) {
    line(c, "#403b3c", 3.9, i*10,-11, i*10+step*i*5,-3, i*10+step*i*8,1);
    line(c, "#766f67", 3.5, i*13,-11, i*14-step*i*5,-3, i*14-step*i*7,2);
    line(c, "#aba194", 1.4, i*14-step*i*7,2, i*14-step*i*7+3,2);
  }
  poly(c, [-13,-16, -24,-17, -33,-12+step*4, -30,-9+step*4, -19,-11,-10,-11], "#65646b", "#2b3137");
  poly(c, [-19,-13,-15,-21,-4,-24,11,-21,15,-25,22,-23,25,-15,14,-9,6,-8,-1,-11,-11,-7],
    w.flash > .12 ? "#d5a087" : "#716d6b", "#2d3638");
  poly(c, [-16,-17,-12,-21,2,-23,12,-22,18,-25,19,-21,10,-15,-5,-17,-10,-14], "#99968a");
  poly(c, [12,-20,14,-30,14,-34,21,-28,23,-26,26,-31,29,-22,29,-20,36,-15,32,-10,22,-10,16,-12],
    "#8c887c", "#303736");
  poly(c, [14,-31,19,-27,16,-25], "#b69381");
  poly(c, [25,-28,28,-23,24,-24], "#a68c7e");
  poly(c, [20,-17,27,-16,35,-15,33,-11,26,-11,21,-13], "#c1b8a2");
  ellipse(c, 34,-14, 2.6,1.7,"#252b30");
  c.restore();
}
function wolfEyes(c, w) {
  const f = Math.cos(w.angle) < 0 ? -1 : 1;
  c.save();
  c.translate(w.x, w.y - Math.abs(Math.sin(w.step)) * 1.5);
  c.scale(f, 1); c.rotate(Math.sin(w.angle) * .37 * f);
  ellipse(c, 25, -20, 5, 3.3, w.brave ? "#ff494977" : "#ff8d4a4d", -.2);
  ellipse(c, 25, -20, 2.3, 1.4, w.brave ? "#ff5656" : "#ffac53", -.2);
  ellipse(c, 25.6, -20.3, .9, .8, w.brave ? "#ffd2cd" : "#ffffbc");
  c.restore();
  if (w.depart) return;
  for (let i = 0; i < 3; i++) {
    c.fillStyle = "#251d25e8"; c.fillRect(w.x - 14 + 10 * i, w.y - 47, 8, 5);
    c.fillStyle = i < w.hp ? "#ffb16f" : "#744a49"; c.fillRect(w.x - 13 + 10 * i, w.y - 46, 6, 3);
  }
}

function isVisible({ cam, view }, x, y, padding = 0) {
  return x > cam.x - padding && x < cam.x + view.w / cam.scale + padding &&
    y > cam.y - padding && y < cam.y + view.h / cam.scale + padding;
}

function dayLighting(display, state, clock, t) {
  const { ctx: c, view, cam, shade, shadeCanvas } = display;
  const dark = clock.dark;
  const w = view.w, h = view.h;
  if (clock.warm > .02 && dark < .98) {
    c.fillStyle = `rgba(255,161,84,${clock.warm * (1 - dark) * .17})`;
    c.fillRect(0, 0, w, h);
  }
  if (dark > .015) {
    // Paint darkness on a separate canvas and cut soft, overlapping pools out of it.
    shade.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    shade.clearRect(0, 0, w, h);
    shade.globalCompositeOperation = "source-over";
    shade.fillStyle = `rgba(14,22,46,${dark * .80})`;
    shade.fillRect(0, 0, w, h);
    const lamps = fireSources(state).filter(b => isVisible(display, b.x, b.y, b.light + 70));
    const cut = (x, y, radius, strength) => {
      const g = shade.createRadialGradient(x, y, 2, x, y, radius);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(.47, `rgba(0,0,0,${strength * .84})`);
      g.addColorStop(1, "#0000");
      ellipse(shade, x, y, radius, radius, g);
    };
    const p = state.player;
    const x = (p.x - cam.x) * cam.scale, y = (p.y - 10 - cam.y) * cam.scale;
    shade.globalCompositeOperation = "destination-out";
    cut(x, y, 123 * cam.scale, .61);
    for (const b of lamps) {
      const amplitude = 1 + .034 * Math.sin(t * 10 + b.x) + .014 * Math.sin(t * 17 + b.y);
      cut((b.x - cam.x) * cam.scale, (b.y - (b.kind === "beacon" ? 22 : 6) - cam.y) * cam.scale,
        b.light * cam.scale * 1.19 * amplitude, .98);
    }
    c.drawImage(shadeCanvas, 0, 0, w, h);
    for (const b of lamps) {
      const lx = (b.x - cam.x) * cam.scale, ly = (b.y - (b.kind === "beacon" ? 21 : 6) - cam.y) * cam.scale;
      const r = b.light * cam.scale * 1.11;
      const glow = c.createRadialGradient(lx, ly, 0, lx, ly, r);
      glow.addColorStop(0, `rgba(255,166,61,${dark * (.26 + Math.sin(t * 10) * .025)})`);
      glow.addColorStop(.55, `rgba(240,139,49,${dark * .14})`);
      glow.addColorStop(1, "#ffab2b00");
      ellipse(c, lx, ly, r, r, glow);
    }
  }
  const vignette = c.createRadialGradient(w * .51, h * .51, Math.min(w,h) * .30,
    w * .51, h * .51, Math.hypot(w,h) * .57);
  vignette.addColorStop(0, "#101a1900");
  vignette.addColorStop(1, `rgba(10,17,26,${.20 + dark * .51})`);
  c.fillStyle = vignette; c.fillRect(0, 0, w, h);
  if (state.hurt > 0) {
    const hit = c.createRadialGradient(w / 2,h / 2,h * .22,w / 2,h / 2,Math.hypot(w,h) * .54);
    hit.addColorStop(0,"#70191200"); hit.addColorStop(1,`rgba(177,48,39,${state.hurt * 1.15})`);
    c.fillStyle = hit; c.fillRect(0, 0, w, h);
  }
}
function ring(ctx, x, y, w, h, color, dotted = false) {
  ctx.save();
  if (dotted) ctx.setLineDash([4, 4]);
  ctx.strokeStyle = color; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.ellipse(x, y, w, h, 0, 0, TAU); ctx.stroke();
  ctx.restore();
}
function visualInteractions({ ctx, cam }, state, nodes, mouse) {
  if (state.mode !== "play") return;
  const aim = worldMouse(mouse, cam), p = state.player;
  if (state.build && mouse.inside) {
    const { spot, error } = buildSite(state, nodes, state.selected, aim.x, aim.y);
    const color = error ? "#ffc1a2" : "#ebffa8";
    ring(ctx, spot.x, spot.y, spot.kind === "wall" ? 38 : 21, 12, color, true);
    ctx.globalAlpha = .62; building(ctx, spot, 0, true); ctx.globalAlpha = 1;
    line(ctx, color, 1.2, spot.x - 4,spot.y + 15, spot.x + 4,spot.y + 15);
    line(ctx, color, 1.2, spot.x,spot.y + 11, spot.x,spot.y + 19);
  } else if (mouse.inside && mouse.moved) {
    const w = hitWolf(state, aim.x, aim.y);
    if (w) ring(ctx, w.x, w.y + 1, 26, 9, gap(w,p) <= AXE_RANGE ? "#ffbd88" : "#ffd0aa96");
    else if (hitBeacon(aim.x, aim.y)) ring(ctx, beacon.x, beacon.y + 2, 33, 14,
      gap(beacon, p) <= BEACON_RANGE ? "#fff2b2" : "#e6dcc29e", true);
    else {
      const n = hitNode(nodes, aim.x, aim.y);
      if (n) ring(ctx, n.x, n.y + 2, n.r + 6, 7, gap(n,p) <= GATHER_RANGE ? "#fff2b2" : "#e6dcc29e", true);
    }
  }
  if (state.action) {
    const a = state.action;
    const x = p.x - 17, y = p.y - 48;
    ctx.fillStyle = "#1e2820"; ctx.fillRect(x, y, 34, 6);
    ctx.fillStyle = "#f8d27f"; ctx.fillRect(x + 1, y + 1, 32 * clamp(1 - a.left / a.duration, 0, 1), 4);
  }
}
function drawEffects(display, state, flies, clock, t) {
  const { ctx } = display;
  if (clock.dark > .28) {
    for (const f of flies) {
      const x = f.x + Math.sin(t * .9 + f.p) * 17, y = f.y + Math.cos(t * 1.15 + f.p) * 9;
      if (!isVisible(display, x, y, 10)) continue;
      const a = clamp(Math.sin(t * 1.8 + f.p) * 1.3, 0, 1) * clock.dark;
      ellipse(ctx, x, y, 3.5, 3.5, `rgba(202,233,127,${a * .16})`);
      ellipse(ctx, x, y, 1.3, 1.3, `rgba(247,255,149,${a * .79})`);
    }
  }
  for (const e of state.particles) {
    ctx.globalAlpha = clamp(e.life / e.max, 0, 1);
    if (e.kind === "ember") {
      ellipse(ctx, e.x, e.y, 3.5, 3.5, "#ff995d3d");
      ellipse(ctx, e.x, e.y, 1.45, 1.35, e.color);
    } else {
      ctx.fillStyle = e.color; ctx.fillRect(e.x, e.y, 2.6, 1.9);
    }
  }
  ctx.globalAlpha = 1;
  for (const f of state.floated) {
    ctx.globalAlpha = clamp(f.life * 2.8, 0, 1);
    ctx.font = "bold 12px system-ui, sans-serif"; ctx.textAlign = "center";
    ctx.strokeStyle = "#222e25"; ctx.lineWidth = 3.2; ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}
function worldTransform({ ctx, cam, view }) {
  const k = cam.scale * view.dpr;
  ctx.setTransform(k, 0, 0, k, -cam.x * k, -cam.y * k);
}

export function drawSky(c, stars, clock) {
  const dusk = clock.dark, warm = clock.warm;
  const g = c.createLinearGradient(0, 0, 0, 78);
  g.addColorStop(0, rgb([81,145,157], [24,30,57], dusk));
  g.addColorStop(.67, rgb([175 + 57 * warm,200 - 38 * warm,164 - 34 * warm], [53,61,91], dusk));
  g.addColorStop(1, rgb([236,215 - 36 * warm,148 - 18 * warm], [120,93,101], dusk));
  c.fillStyle = g; c.fillRect(0, 0, 180, 84);
  if (dusk > .09) {
    c.globalAlpha = dusk;
    for (const s of stars) ellipse(c, s.x, s.y, s.r, s.r, "#eee8ce");
    c.globalAlpha = 1;
  }
  c.beginPath();
  c.moveTo(9, 59); c.bezierCurveTo(44, 6, 137, 6, 171, 59);
  c.setLineDash([2, 5]); c.strokeStyle = dusk > .51 ? "#eee1c759" : "#fff5d1a9"; c.lineWidth = 1.2; c.stroke();
  c.setLineDash([]);
  const moon = clock.progress >= NIGHT_START;
  const phase = moon ? (clock.progress - NIGHT_START) / (1 - NIGHT_START) : clock.progress / NIGHT_START;
  const x = blend(10, 170, phase), y = 58 - 38 * Math.sin(Math.PI * phase);
  if (moon) {
    ellipse(c, x, y, 14, 14, "#cbd8db30");
    ellipse(c, x, y, 8, 8, "#e7e4cc");
    ellipse(c, x - 2.6, y - 2.5, 2.3, 2.3, "#acb3b4");
    ellipse(c, x + 2.6, y + 2.6, 2.5, 1.7, "#b1b8bb");
  } else {
    ellipse(c, x, y, 14, 14, "#ffeca44f");
    ellipse(c, x, y, 8.5, 8.5, "#ffe49c");
  }
  poly(c, [0,66,21,49,39,59,61,47,83,60,102,54,120,63,149,45,169,59,180,56,180,84,0,84],
    rgb([102,133,106], [47,53,76], dusk));
  poly(c, [0,69,30,59,48,70,70,58,88,65,111,61,131,69,153,59,180,67,180,84,0,84],
    rgb([66,104,88], [33,43,61], dusk));
  for (const [a, b, h] of [[16,75,20],[27,77,16],[42,80,12],[132,79,17],[146,77,20],[163,77,25],[171,81,15]]) {
    poly(c, [a-7,b,a-4,b-7,a-5,b-7,a,b-h,a+5,b-7,a+4,b-7,a+7,b], rgb([46,78,70], [25,33,50], dusk));
  }
}
export function drawIcon(canvas, kind, muted = false) {
  const c = canvas.getContext("2d");
  c.clearRect(0, 0, 48, 48);
  c.lineCap = c.lineJoin = "round";
  switch (kind) {
    case "wood":
      for (const [x,y] of [[13,16],[10,28],[20,24]]) {
        poly(c,[x,y-5,x+19,y-9,x+24,y-5,x+23,y+2,x+4,y+6,x-3,y+3],"#a4744e","#5b4639");
        line(c,"#d19660",1.5,x+2,y-4,x+19,y-8);
        ellipse(c,x,y,5,5.5,"#6c4b3a");
        ellipse(c,x,y,4,4.2,"#d6a26c"); ellipse(c,x,y,2.2,2.4,"#9b6949");
      }
      break;
    case "stone":
      stone(c, 21, 34, .78, 0); stone(c, 32, 34, .45, 1);
      break;
    case "berries":
      poly(c,[23,19,13,12,9,4,19,7,25,13,29,6,39,3,36,11,29,17],"#77a16b");
      line(c,"#b9c982",1.6,16,10,25,19,32,9);
      for (const [x,y] of [[17,22],[30,23],[23,33]]) {
        ellipse(c,x,y,8,8,"#8e4c5c"); ellipse(c,x-1,y-1,6.7,6.4,"#cf6977");
        ellipse(c,x-2.5,y-3,2.3,1.6,"#f6a497");
      }
      break;
    case "mushroom":
      mushroom(c, 23, 37, 1.4);
      break;
    case "meat":
      poly(c,[15,30,12,30,9,27,5,28,4,33,7,36,3,39,6,43,11,42,14,35,19,33],"#ecdbc0","#927561");
      c.beginPath(); c.moveTo(14,31); c.bezierCurveTo(10,20,21,8,33,7); c.bezierCurveTo(47,9,47,25,34,31);
      c.quadraticCurveTo(24,38,14,31); c.fillStyle = "#a85656"; c.fill();
      ellipse(c, 29, 19, 12, 7.5, "#dc8677", -.44); ellipse(c, 34, 16, 5, 3, "#edaa94", -.37);
      break;
    case "fire":
      line(c,"#a67d54",4,12,40,35,35); line(c,"#8d644d",4,35,40,12,35);
      flame(c, 23, 36, .80, 1);
      break;
    case "wall":
      c.save(); c.translate(24,37); c.scale(.61,.72); wall(c); c.restore();
      break;
    case "hammer":
      line(c,"#be9164",7,12,39,30,18);
      poly(c,[15,10,22,4,39,16,40,26,32,29,27,24,28,20,19,14],"#d5c3a3","#746551");
      line(c,"#e8dfba",2,22,7,37,17);
      break;
    case "pause":
      c.fillStyle = "#eee6cc"; c.fillRect(13,8,7,32); c.fillRect(28,8,7,32);
      break;
    case "sound":
      poly(c,[5,18,14,18,25,9,25,39,14,30,5,30],"#eee6cc");
      if (muted) {
        line(c,"#e4a587",3,31,17,43,31); line(c,"#e4a587",3,43,17,31,31);
      } else {
        for (const r of [8,15]) {
          c.beginPath(); c.arc(28,24,r,-.85,.85); c.lineWidth = 2.7; c.strokeStyle = "#eee6cc"; c.stroke();
        }
      }
      break;
  }
}

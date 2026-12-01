import { TAU, clamp, dist, gap, pick, prng, range } from "./math.js";
import { ellipse, line, poly, strokePath } from "./canvas.js";
import { beacon } from "./beacon.js";

// Build a seeded valley so a restart preserves the landmarks and resource routes.
export function makeValley() {
  const terrain = document.createElement("canvas");
  const ground = terrain.getContext("2d");
  terrain.width = W;
  terrain.height = H;
  const brush = [], nodes = [], ripples = [], flies = [], stars = [];
  const rand = prng(60217);
  const addNode = (kind, x, y, size = 1, style = "") => {
    const type = nodeTypes[kind];
    nodes.push({ kind, x, y, size, style, r: type.r * size, seed: rand() * TAU,
      left: type.uses, readyAt: 0, shake: 0 });
  };
  const pineRows = [
    [664, 348, 1.18], [712, 392, .92], [596, 390, 1.2], [650, 431, .9],
    [557, 445, .95], [480, 381, 1.16], [532, 412, 1.1], [789, 320, 1.14],
    [889, 337, 1.28], [937, 375, .98], [1001, 341, 1.19], [1053, 397, 1.12],
    [1087, 456, .9], [1160, 419, 1.24], [1225, 461, 1.13], [1137, 506, 1.05],
    [1023, 596, 1.09], [1077, 646, .93], [1130, 685, 1.23], [1181, 645, 1.02],
    [950, 757, .98], [1007, 811, 1.19], [1054, 777, .87], [876, 829, 1.05],
    [807, 862, .96], [756, 835, 1.21], [699, 769, 1.03], [665, 833, 1.04],
    [552, 865, 1.18], [601, 917, 1], [380, 568, 1.02], [313, 591, 1.25],
    [262, 533, 1], [417, 529, .96], [250, 855, 1.02], [321, 904, 1.12]
  ];
  pineRows.forEach(([x, y, s], i) => addNode("pine", x, y, s, i % 9 === 1 || i % 11 === 4 ? "gold" : ""));
  [
    [949, 530, 1.15], [729, 470, .9], [681, 703, .95], [1036, 732, 1.05],
    [1194, 566, 1.3], [508, 547, .83], [391, 868, .86], [975, 410, .75],
    [871, 730, .67], [311, 422, 1.1], [1238, 766, 1.25], [726, 988, 1.1]
  ].forEach(([x, y, s]) => addNode("rock", x, y, s));
  [
    [755, 639], [914, 637], [937, 674], [682, 521], [1012, 470], [1071, 524],
    [640, 577], [595, 498], [489, 507], [580, 802], [741, 743], [825, 779],
    [1114, 743], [1163, 764], [1121, 359], [785, 399], [350, 520], [484, 881]
  ].forEach(([x, y]) => addNode("bush", x, y, range(rand, .85, 1.16)));
  [[797, 705], [889, 696], [686, 456], [1122, 457], [580, 545], [689, 876],
    [1017, 814], [370, 578], [1210, 627]].forEach(([x, y]) => addNode("mushroom", x, y, range(rand, .8, 1.15)));
  for (let i = 0; i < 340; i++) {
    const x = range(rand, 32, W - 32), y = range(rand, 38, H - 25);
    if (Math.hypot((x - 801) / 615, (y - 598) / 352) < 1 ||
        waterFactor(x, y) < 1.18 || nodes.some(n => dist(x, y, n.x, n.y) < 33)) continue;
    const kind = pick(rand, ["pine", "pine", "pine", "bush", "rock", "mushroom"]);
    addNode(kind, x, y, range(rand, .72, 1.33), rand() < .16 ? "gold" : "");
  }
  for (let i = 0; i < 74; i++) {
    const x = range(rand, 0, W), y = range(rand, 0, H);
    if (waterFactor(x, y) < 1.12 || dist(x, y, beacon.x, beacon.y) < 110 ||
        nodes.some(n => dist(x, y, n.x, n.y) < 25)) continue;
    brush.push({ kind: "stump", x, y, size: range(rand, .55, 1.15), seed: rand() * TAU });
  }
  for (let i = 0; i < 56; i++) {
    const x = range(rand, 190, 633), y = range(rand, 580, 874);
    if (waterFactor(x, y) < .93) ripples.push({ x, y, p: rand() * TAU, w: range(rand, 9, 50) });
  }
  for (let i = 0; i < 55; i++) {
    flies.push({ x: range(rand, 70, W - 70), y: range(rand, 65, H - 65), p: rand() * TAU });
  }
  for (let i = 0; i < 25; i++) stars.push({ x: range(rand, 7, 173), y: range(rand, 5, 57), r: range(rand, .7, 1.8) });
  paintGround(ground);

  function canStand(state, x, y, r) {
    if (x < r + 13 || x > W - r - 13 || y < r + 13 || y > H - r - 13 ||
        waterFactor(x, y) < 1 + r / 240) return false;
    if (obstacleGap(x, y, beacon) < beacon.r + r ||
        obstacleGap(x, y, trailSign) < trailSign.r + r) return false;
    for (const n of nodes) {
      const solid = n.left > 0 && (n.kind === "pine" || n.kind === "rock");
      if (solid && Math.abs(x - n.x) < 52 && Math.abs(y - n.y) < 52 &&
          obstacleGap(x, y, n) < n.r + r) return false;
    }
    for (const b of state.buildings) {
      if ((b.kind === "wall" || (b.kind === "fire" && b.light > 0)) && obstacleGap(x, y, b) < b.r + r) return false;
    }
    return true;
  }

  function move(state, body, dx, dy) {
    const a = body.x, b = body.y;
    if (canStand(state, body.x + dx, body.y, body.r)) body.x += dx;
    if (canStand(state, body.x, body.y + dy, body.r)) body.y += dy;
    return a !== body.x || b !== body.y;
  }

  return { terrain, brush, nodes, ripples, flies, stars, width: W, height: H, canStand, move };
}

export const W = 1600, H = 1200;
export const trailSign = { x: 740, y: 569, r: 12, kind: "sign" };
const pond = { x: 410, y: 734, rx: 211, ry: 115, tilt: -.31 };
export const GATHER_RANGE = 80;
export const nodeTypes = {
  pine: { item: "wood", uses: 5, time: .53, regrow: 166, r: 17, color: "#c98652" },
  rock: { item: "stone", uses: 4, time: .65, regrow: 153, r: 22, color: "#bac6c8" },
  bush: { item: "berries", uses: 3, time: .32, regrow: 89, r: 16, color: "#e98183" },
  mushroom: { item: "mushroom", uses: 1, time: .24, regrow: 132, r: 10, color: "#f1bc75" }
};

export function waterFactor(x, y) {
  const dx = x - pond.x, dy = y - pond.y;
  const c = Math.cos(pond.tilt), s = Math.sin(pond.tilt);
  return Math.hypot((dx * c + dy * s) / pond.rx, (-dx * s + dy * c) / pond.ry);
}
export function obstacleGap(x, y, object) {
  const ox = object.kind === "wall" ? clamp(x, object.x - 25, object.x + 25) : object.x;
  return dist(x, y, ox, object.y);
}

export function worldMouse(mouse, cam) {
  return { x: mouse.x / cam.scale + cam.x, y: mouse.y / cam.scale + cam.y };
}

export function hitNode(nodes, x, y) {
  let best = null, score = Infinity;
  for (const n of nodes) {
    if (!n.left) continue;
    const dx = (x - n.x) / ((n.kind === "pine" ? 32 : n.r + 11) * (n.kind === "pine" ? n.size : 1));
    const top = n.kind === "pine" ? 103 : n.kind === "rock" ? 27 : n.kind === "bush" ? 26 : 16;
    const h = (top * n.size + 12) / 2;
    const dy = (y - (n.y - h + 12)) / h;
    const d = dx * dx + dy * dy;
    if (d < 1 && d < score) { best = n; score = d; }
  }
  return best;
}

export function resetNodes(nodes) {
  for (const n of nodes) {
    n.left = nodeTypes[n.kind].uses;
    n.readyAt = 0;
    n.shake = 0;
  }
}
export function updateNodes(s, nodes, dt) {
  const p = s.player;
  for (const n of nodes) {
    n.shake = Math.max(0, n.shake - dt);
    if (!n.left && n.readyAt <= s.elapsed && gap(n, p) > n.r + p.r + 5 &&
        !s.buildings.some(b => obstacleGap(n.x, n.y, b) < b.r + n.r + 5)) n.left = nodeTypes[n.kind].uses;
  }
}

export function stone(c, x, y, scale, tone = 0) {
  c.save(); c.translate(x, y); c.scale(scale, scale);
  poly(c, [-18,-2, -15,-14, -8,-21, 5,-24, 17,-16, 22,-4, 14,3, -10,4],
    tone ? "#7d8c8b" : "#788c91", "#465f60");
  poly(c, [-15,-14, -8,-21, 5,-24, 17,-16, 8,-11, -5,-12],
    tone ? "#c0c8b2" : "#bccbd0");
  poly(c, [8,-11, 17,-16, 22,-4, 14,3, 7,-3], "#566f75");
  poly(c, [-15,-14, -5,-12, -8,-3, -16,-2], "#9baba7");
  line(c, "#dde0c0a0", 1.1, -8,-18, 3,-20, 9,-17);
  c.restore();
}

function paintGround(ground) {
  const rand = prng(20087);
  const c = ground;
  c.lineCap = c.lineJoin = "round";
  const base = c.createLinearGradient(250, 0, 1220, H);
  base.addColorStop(0, "#526e50"); base.addColorStop(.42, "#8da45b");
  base.addColorStop(.64, "#90a757"); base.addColorStop(1, "#497453");
  c.fillStyle = base; c.fillRect(0, 0, W, H);
  const meadow = c.createRadialGradient(825, 583, 55, 825, 583, 505);
  meadow.addColorStop(0, "#c1bf6c"); meadow.addColorStop(.58, "#a3b365"); meadow.addColorStop(1, "#a2b76300");
  c.fillStyle = meadow; c.fillRect(275, 70, 1100, 1050);
  for (let i = 0; i < 89; i++) {
    const x = rand() * W, y = rand() * H;
    const rx = range(rand, 22, 185), ry = range(rand, 11, 68);
    const p = new Path2D();
    p.moveTo(x - rx, y);
    p.bezierCurveTo(x - rx * .6, y - ry, x - rx * .35, y - ry * .81, x + rx * .53, y - ry * .59);
    p.bezierCurveTo(x + rx * 1.1, y - ry * .65, x + rx * 1.05, y + ry * .42, x + rx * .39, y + ry * .48);
    p.bezierCurveTo(x - rx * .20, y + ry, x - rx * 1.1, y + ry * .45, x - rx, y);
    c.fillStyle = pick(rand, ["#e0d48c1c", "#4c814824", "#427a5832", "#b3c86e2e", "#264f4823"]);
    c.fill(p);
  }
  for (let i = 0; i < 32; i++) {
    const x = rand() * W, y = rand() * H;
    if (dist(x, y, beacon.x, beacon.y) < 220) continue;
    c.beginPath(); c.moveTo(x - 44, y + 8); c.bezierCurveTo(x - 22, y - 26, x + 40, y - 24, x + 77, y);
    c.strokeStyle = "#294d3927"; c.lineWidth = 1.7; c.stroke();
    c.beginPath(); c.moveTo(x - 29, y + 8); c.quadraticCurveTo(x + 14, y - 22, x + 61, y);
    c.strokeStyle = "#f8e4ad30"; c.stroke();
  }
  const trail = new Path2D();
  trail.moveTo(22, 698); trail.bezierCurveTo(166, 647, 310, 546, 457, 573);
  trail.bezierCurveTo(590, 597, 650, 674, 816, 594);
  trail.bezierCurveTo(932, 531, 1044, 480, 1205, 514);
  trail.bezierCurveTo(1335, 552, 1390, 453, 1597, 438);
  trail.moveTo(784, 609); trail.bezierCurveTo(841, 721, 1018, 847, 1155, 895);
  trail.bezierCurveTo(1265, 940, 1315, 1047, 1300, 1201);
  trail.moveTo(856, 571); trail.bezierCurveTo(854, 462, 817, 403, 819, 316);
  trail.bezierCurveTo(824, 203, 954, 167, 947, 0);
  strokePath(c, trail, "#687c484c", 65);
  strokePath(c, trail, "#b4a36a", 53);
  strokePath(c, trail, "#cbb581", 41);
  strokePath(c, trail, "#dac08d", 30);
  strokePath(c, trail, "#e6cfa038", 16);
  const camp = new Path2D();
  camp.moveTo(752, 550); camp.bezierCurveTo(782, 505, 849, 509, 893, 528);
  camp.bezierCurveTo(920, 539, 914, 575, 895, 608);
  camp.bezierCurveTo(866, 631, 807, 634, 759, 602);
  camp.bezierCurveTo(749, 594, 739, 573, 752, 550);
  c.fillStyle = "#ccad73a0"; c.fill(camp);
  strokePath(c, camp, "#b09b655e", 6);

  for (let i = 0; i < 23500; i++) {
    const x = range(rand, 0, W), y = range(rand, 0, H);
    if (waterFactor(x, y) < 1.07) continue;
    c.fillStyle = pick(rand, ["#e8e6a630", "#283c2523", "#3a563831", "#f0d18436", "#597c4425"]);
    c.fillRect(x, y, range(rand, .55, 2.6), range(rand, .5, 1.25));
  }
  c.lineWidth = 54;
  for (let i = 0; i < 3500; i++) {
    const x = range(rand, 0, W), y = range(rand, 0, H);
    if (waterFactor(x, y) < 1.045) continue;
    const onPath = c.isPointInStroke(trail, x, y) || c.isPointInPath(camp, x, y);
    c.lineWidth = 54;
    if (onPath) {
      if (rand() < .64) ellipse(c, x, y, range(rand, .7, 2.3), .7, "#765e3d48");
      continue;
    }
    const s = range(rand, 1.9, 6.7);
    const green = pick(rand, ["#4e773f88", "#47745c94", "#d5d47fa8", "#6387489c", "#7e984d"]);
    line(c, green, .9, x - 3, y + 1, x - 2, y - s * .6, x, y, x + 2, y - s, x + 3, y - 1);
    c.lineWidth = 54;
    if (i % 14 === 0) {
      const flower = pick(rand, ["#fff5c7", "#f5dd72", "#eeb2a4", "#e6ec9d"]);
      line(c, "#427748", .9, x - 1,y + 3, x,y - s, x + 4,y - s + 3);
      c.lineWidth = 54;
      ellipse(c, x, y - s, 1.5, 1.25, flower);
      ellipse(c, x + 4, y - s + 3, 1.35, 1.15, flower);
    }
  }
  c.save();
  c.translate(pond.x, pond.y); c.rotate(pond.tilt);
  ellipse(c, 1, 2, pond.rx + 17, pond.ry + 13, "#788d5b");
  ellipse(c, 1, 0, pond.rx + 10, pond.ry + 8, "#c2b885");
  ellipse(c, 0, 0, pond.rx + 3, pond.ry + 3, "#83a89a");
  const water = c.createLinearGradient(-60, -95, 60, 100);
  water.addColorStop(0, "#6aa99a"); water.addColorStop(.42, "#356f73"); water.addColorStop(1, "#3f8787");
  ellipse(c, 0, 0, pond.rx, pond.ry, water);
  c.beginPath(); c.ellipse(0, 0, pond.rx - 3, pond.ry - 3, 0, 0, TAU); c.clip();
  for (let i = 0; i < 93; i++) {
    const x = range(rand, -pond.rx, pond.rx), y = range(rand, -pond.ry, pond.ry);
    ellipse(c, x, y, range(rand, 7, 49), range(rand, .3, 1.3), pick(rand, ["#d9debc42", "#8ec7b64f", "#22495148"]));
  }
  for (let i = 0; i < 24; i++) {
    const x = range(rand, -200, -114), y = range(rand, 10, 93), s = range(rand, 2, 6);
    ellipse(c, x, y, s, s * .56, "#62905b", -.2);
    line(c, "#3f685c", .9, x, y, x + s, y + 1);
    if (i % 5 === 0) ellipse(c, x, y - 2, 2.4, 1.6, "#efcca2");
  }
  c.restore();
  for (let i = 0; i < 120; i++) {
    const a = rand() * TAU, f = range(rand, 1, 1.115);
    const dx = Math.cos(a) * pond.rx * f, dy = Math.sin(a) * pond.ry * f;
    const x = pond.x + dx * Math.cos(pond.tilt) - dy * Math.sin(pond.tilt);
    const y = pond.y + dx * Math.sin(pond.tilt) + dy * Math.cos(pond.tilt);
    if (i % 9 === 0) { stone(c, x, y, range(rand, .15, .40), i % 2); continue; }
    if (Math.sin(a * 4) < -.18) continue;
    line(c, "#506f49", 1.1, x - 4,y - 8, x,y, x + 3,y - 11, x + 4,y - 2, x + 8,y - 6);
    if (i % 4 === 0) ellipse(c, x + 3, y - 10, 1.4, 2.6, "#876b46");
  }
  for (let i = 0; i < 78; i++) {
    const a = range(rand, 0, TAU), r = range(rand, 26, 52);
    const x = beacon.x + Math.cos(a) * r, y = beacon.y + Math.sin(a) * r * .59;
    if (i % 7 === 0) stone(c, x, y + 1, range(rand, .10, .24), i % 2);
    else ellipse(c, x, y, range(rand, 1, 4), .8, "#87715c63");
  }
  // A little abandoned gear gives the clearing a recognizable silhouette.
  poly(c, [787,557, 788,544, 811,540, 820,549, 818,560, 794,563], "#946648", "#5e4d33");
  poly(c, [788,544, 811,540, 820,549, 794,553], "#cd975a");
  line(c, "#674a37", 1.8, 799,543, 807,551, 806,561);
  line(c, "#674a37", 1.7, 792,547, 817,543);
  ellipse(c, 778, 552, 4, 2, "#526461");
}

export function stump(c) {
  ellipse(c, 4, 0, 16, 6, "#203c354a");
  poly(c, [-10,1,-8,-7,-6,-15,7,-16,9,-6,13,1,6,4,1,1,-7,4], "#705541", "#4d4936");
  ellipse(c, 0, -14, 8, 4, "#c19461", -.11);
  ellipse(c, 1, -14, 4.8, 2.1, "#775547", -.1);
  ellipse(c, 1, -14, 3.2, 1.25, "#d1a776", -.1);
}
const greenPine = ["#294f42", "#3f7453", "#548b58", "#7da76b", "#b2c37e"];
const goldPine = ["#694d38", "#9e6a3c", "#c08748", "#dfa356", "#efc678"];
function pine(c, n) {
  if (!n.left) { stump(c); return; }
  const colors = n.style === "gold" ? goldPine : greenPine;
  ellipse(c, 17, 0, 34, 10, "#294d3b56", -.04);
  ellipse(c, 4, 0, 20, 7, "#2c4e3f58");
  poly(c, [-9,3,-5,-15,-5,-66,5,-68,6,-14,10,1,2,2,-2,4], "#755740", "#4b4e38");
  line(c, "#b68b57", 2, -2,-37, -2,-11, -4,1);
  const drift = Math.sin(n.seed) * 5;
  for (let j = 0; j < 4; j++) {
    const top = -70 - j * 12;
    const width = 33 - j * 5;
    const bottom = -15 - j * 21;
    const x = drift * j / 3;
    poly(c, [x,top, x+width*.39,bottom-16, x+width*.72,bottom-10, x+width,bottom-4,
      x+width*.50,bottom, x+width*.25,bottom-2, x+width*.14,bottom+3, x-width*.25,bottom-1,
      x-width*.55,bottom+1, x-width,bottom-5, x-width*.61,bottom-12, x-width*.31,bottom-24],
      colors[j === 0 ? 0 : 1], "#273f3459");
    poly(c, [x,top+4, x-2,bottom-10, x-width*.20,bottom-4, x-width*.41,bottom-7,
      x-width*.85,bottom-5, x-width*.51,bottom-15, x-width*.32,bottom-24], colors[j === 0 ? 1 : 2]);
    poly(c, [x,top+6, x+width*.29,bottom-21, x+width*.70,bottom-11,
      x+width*.36,bottom-12, x+2,bottom-24], colors[j === 3 ? 3 : 2]);
    line(c, colors[j > 1 ? 4 : 3], .95, x-width*.60,bottom-8, x-width*.38,bottom-14, x-width*.23,bottom-20);
    line(c, colors[3], .8, x+width*.31,bottom-23, x+width*.49,bottom-17);
    line(c, colors[3], .8, x-1,bottom-9, x+width*.16,bottom-12, x+width*.29,bottom-10);
  }
}
function bush(c, n) {
  ellipse(c, 5, 0, 23, 6, "#304a394e");
  const crowns = [[-13,-8,11,8], [12,-9,10,8], [-6,-18,11,9], [7,-17,11,10], [0,-8,13,9]];
  crowns.forEach(([x,y,a,b], i) => {
    ellipse(c, x, y, a, b, i % 2 ? "#397452" : "#467849");
    ellipse(c, x - 2, y - 2, a * .77, b * .68, i % 2 ? "#5b9560" : "#72a65d", -.2);
    line(c, "#a9ba6a8e", 1, x - a * .5,y - 1, x - 1,y - b * .75, x + 3,y - b * .65);
  });
  if (!n.left) return;
  [[-12,-17],[-8,-13],[-16,-11],[8,-20],[14,-15],[11,-12],[0,-9],[4,-7],[-3,-7]].forEach(([x,y]) => {
    ellipse(c, x, y + .6, 2.6, 2.5, "#8e4653");
    ellipse(c, x - .5, y, 1.8, 1.8, "#ee8382");
    ellipse(c, x - .9, y - .6, .7, .6, "#ffd0a9");
  });
}
export function mushroom(c, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s);
  ellipse(c, 1, 0, 9, 3, "#3147335c");
  poly(c, [-3,0,-2,-10,2,-11,4,0,1,2], "#ece2be", "#857658");
  c.beginPath(); c.moveTo(-10,-8); c.bezierCurveTo(-9,-21,9,-22,10,-8);
  c.quadraticCurveTo(0,-3,-10,-8); c.fillStyle = "#ce7450"; c.fill();
  c.strokeStyle = "#724a3c"; c.lineWidth = 1; c.stroke();
  ellipse(c, 0, -9, 8, 2, "#efb578");
  ellipse(c, -4,-14, 2, 1.3, "#ffe5b4"); ellipse(c, 3,-15, 1.6, 1.3, "#ffe5b4");
  ellipse(c, 7,-12, 1.15, .9, "#ffe5b4");
  c.restore();
}
export function drawNode(ctx, n) {
  ctx.save(); ctx.translate(n.x, n.y);
  const bias = n.shake ? Math.sin(n.shake * 75) * n.shake * .24 : 0;
  ctx.transform(n.size, 0, bias, n.size, 0, 0);
  if (n.kind === "pine") pine(ctx, n);
  else if (n.kind === "bush") bush(ctx, n);
  else if (n.kind === "rock") {
    ellipse(ctx, 4, 1, n.left ? 31 : 15, n.left ? 9 : 4, "#2d3f3950");
    if (n.left) {
      stone(ctx, -10, -2, 1.12, 0); stone(ctx, 11, 0, .85, 1); stone(ctx, -16, 2, .4, 1);
      poly(ctx, [-13,-6,-8,-13,0,-13,-1,-9], "#b3b971a0");
    } else {
      stone(ctx, -6, 2, .36, 1); stone(ctx, 7, 1, .27, 0);
    }
  } else if (n.left) {
    mushroom(ctx, -4, 0, .82); mushroom(ctx, 7, -1, .56);
  }
  ctx.restore();
}

export function drawSign(c) {
  c.save(); c.translate(trailSign.x, trailSign.y); c.rotate(-.065);
  ellipse(c, 4, 0, 16, 5, "#3e583f55");
  line(c, "#6b503b", 6, 0,2, 0,-28);
  poly(c, [-23,-28,13,-29,23,-21,15,-15,-22,-15], "#635442", "#473e32");
  poly(c, [-22,-30,14,-30,23,-22,14,-17,-22,-17], "#a2774d", "#5d4735");
  c.fillStyle = "#ffebba"; c.font = "bold 8px Georgia"; c.textAlign = "center"; c.fillText("RESCUE", -1, -21);
  c.restore();
}

export function backgroundDetails(ctx, ripples, t) {
  for (const r of ripples) {
    const alpha = .10 + .14 * (Math.sin(t * 1.15 + r.p) * .5 + .5);
    const x = r.x + Math.sin(t * .55 + r.p) * 5;
    ellipse(ctx, x, r.y, r.w * .5, .55, `rgba(202,239,211,${alpha})`);
  }
}

import { TAU } from "./math.js";

export function ellipse(c, x, y, rx, ry, color, rotation = 0) {
  c.fillStyle = color;
  c.beginPath(); c.ellipse(x, y, rx, ry, rotation, 0, TAU); c.fill();
}
export function poly(c, coords, color, outline = "") {
  c.beginPath(); c.moveTo(coords[0], coords[1]);
  for (let i = 2; i < coords.length; i += 2) c.lineTo(coords[i], coords[i + 1]);
  c.closePath();
  c.fillStyle = color; c.fill();
  if (outline) { c.strokeStyle = outline; c.lineWidth = 1.2; c.stroke(); }
}
export function line(c, color, width, ...coords) {
  c.beginPath(); c.moveTo(coords[0], coords[1]);
  for (let i = 2; i < coords.length; i += 2) c.lineTo(coords[i], coords[i + 1]);
  c.strokeStyle = color; c.lineWidth = width; c.stroke();
}
export function strokePath(c, p, color, width) {
  c.strokeStyle = color; c.lineWidth = width; c.stroke(p);
}

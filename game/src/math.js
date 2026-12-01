export const TAU = Math.PI * 2;
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const blend = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => {
  const v = clamp((x - a) / (b - a), 0, 1);
  return v * v * (3 - 2 * v);
};
export const dist = (x, y, a, b) => Math.hypot(x - a, y - b);
export const gap = (a, b) => dist(a.x, a.y, b.x, b.y);
export const angleGap = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
export const rgb = (a, b, t) => `rgb(${a.map((c, i) => Math.round(blend(c, b[i], t))).join(",")})`;
export function prng(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export const range = (rand, a, b) => blend(a, b, rand());
export const pick = (rand, array) => array[Math.floor(rand() * array.length)];

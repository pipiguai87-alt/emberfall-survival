import { smooth } from "./math.js";

export const CYCLE = 180, NIGHT_START = .61, NIGHT_END = .95;

function lightPhase(progress) {
  return smooth(.50, .68, progress) * (1 - smooth(.89, 1, progress));
}
function warmPhase(progress) {
  return Math.max(
    smooth(.42, .55, progress) * (1 - smooth(.57, .74, progress)),
    smooth(.88, .96, progress) * (1 - smooth(.965, 1, progress))
  );
}
export function clockAt(time) {
  const progress = (time % CYCLE) / CYCLE;
  const hour = (6 + progress * 24) % 24;
  const label = progress < .065 || progress >= NIGHT_END ? "Dawn"
    : progress < .32 ? "Morning" : progress < .5 ? "Afternoon"
    : progress < NIGHT_START ? "Dusk" : "Night";
  return { progress, hour, label, dark: lightPhase(progress), warm: warmPhase(progress) };
}

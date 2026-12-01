import { range } from "./math.js";

export function playSound(name) {
  if (!audio || !master || muted) return;
  switch (name) {
    case "chop": tone("triangle", 114, 53, .15, .34); noise(900, 195, .12, .38); break;
    case "mine": tone("triangle", 750, 318, .12, .21); tone("sine", 1330, 710, .12, .13); noise(1400, 340, .12, .31); break;
    case "pluck": noise(4600, 990, .08, .22); break;
    case "pickup": tone("sine", 680, 870, .075, .17); tone("triangle", 870, 1170, .10, .11, .045); break;
    case "eat":
      for (let i = 0; i < 3; i++) { noise(1050 + i * 200, 340, .12, .31, i * .085); tone("sine", 132, 88, .10, .17, i * .085); }
      break;
    case "swing": noise(5600, 410, .20, .43); break;
    case "bite": noise(1000, 380, .21, .43); tone("triangle", 121, 62, .26, .29); break;
    case "growl": tone("sawtooth", 102, 63, .22, .095); noise(410, 209, .26, .25); break;
    case "howl": {
      const time = audio.currentTime, shift = range(Math.random, .84, 1.15);
      const osc = audio.createOscillator(), gain = audio.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(203 * shift, time);
      osc.frequency.exponentialRampToValueAtTime(409 * shift, time + .28);
      osc.frequency.exponentialRampToValueAtTime(366 * shift, time + .63);
      osc.frequency.exponentialRampToValueAtTime(244 * shift, time + 1.12);
      gain.gain.setValueAtTime(.001, time); gain.gain.exponentialRampToValueAtTime(.17, time + .26);
      gain.gain.exponentialRampToValueAtTime(.001, time + 1.12);
      osc.connect(gain); gain.connect(master); osc.start(time); osc.stop(time + 1.14);
      osc.onended = () => { osc.disconnect(); gain.disconnect(); };
      noise(640, 300, .65, .19, .14);
      break;
    }
    case "build": tone("triangle", 160, 60, .18, .30); noise(700, 260, .16, .34); tone("sine", 242, 181, .16, .18, .11); break;
    case "fuel": noise(1600, 450, .28, .22); tone("triangle", 295, 390, .19, .11); break;
    case "bird":
      tone("sine", 2100, 3200, .08, .040); tone("sine", 3200, 2400, .13, .043, .12);
      break;
    case "start": tone("sine", 292, 294, .29, .21); tone("triangle", 440, 440, .31, .11, .12); break;
    case "win":
      [261.63, 329.63, 392, 523.25, 659.25].forEach((f,i) => tone("triangle", f, f, .53 + i * .06, .15, i * .13));
      break;
    case "lose":
      [329.63, 261.63, 196, 146.83].forEach((f,i) => tone("triangle", f, f * .99, .52 + i * .08, .16, i * .17));
      break;
  }
}

// Short synthesized envelopes share one master gain, including all ambience.
let audio, master, noiseBuffer, muted = false;
export function initAudio() {
  try {
    if (!audio) {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      audio = new Audio();
      master = audio.createGain();
      master.gain.value = muted ? 0 : .42;
      master.connect(audio.destination);
      noiseBuffer = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
      const channel = noiseBuffer.getChannelData(0);
      for (let i = 0; i < channel.length; i++) channel[i] = range(Math.random, -1, 1);
    }
    if (audio.state === "suspended") audio.resume().catch(() => {});
  } catch {
    // Sound is optional; leave gameplay available if the browser denies audio.
  }
}
function tone(type, from, to, duration, level, wait = 0) {
  const time = audio.currentTime + wait;
  const osc = audio.createOscillator(), gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, time);
  osc.frequency.exponentialRampToValueAtTime(to, time + duration);
  gain.gain.setValueAtTime(.0001, time);
  gain.gain.exponentialRampToValueAtTime(level, time + Math.min(.06, duration * .22));
  gain.gain.exponentialRampToValueAtTime(.0001, time + duration);
  osc.connect(gain); gain.connect(master);
  osc.start(time); osc.stop(time + duration + .02);
  osc.onended = () => { osc.disconnect(); gain.disconnect(); };
}
function noise(from, to, duration, level, wait = 0) {
  if (!noiseBuffer) return;
  const time = audio.currentTime + wait;
  const src = audio.createBufferSource(), filter = audio.createBiquadFilter(), gain = audio.createGain();
  src.buffer = noiseBuffer;
  filter.type = "bandpass"; filter.Q.value = .85;
  filter.frequency.setValueAtTime(from, time);
  filter.frequency.exponentialRampToValueAtTime(to, time + duration);
  gain.gain.setValueAtTime(.0001, time);
  gain.gain.exponentialRampToValueAtTime(level, time + duration * .18);
  gain.gain.exponentialRampToValueAtTime(.0001, time + duration);
  src.connect(filter); filter.connect(gain); gain.connect(master);
  src.start(time, range(Math.random, 0, Math.max(0, .92 - duration))); src.stop(time + duration);
  src.onended = () => { src.disconnect(); filter.disconnect(); gain.disconnect(); };
}

export function toggleMute() {
  initAudio();
  muted = !muted;
  if (master) master.gain.setTargetAtTime(muted ? 0 : .42, audio.currentTime, .035);
  return muted;
}

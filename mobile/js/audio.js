let ac, master, buzzGain, buzzOsc, noiseBuf;
export let volume = .6;
export function initAudio() {
  if (ac) { ac.resume?.(); return; }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = volume; master.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    buzzOsc = ac.createOscillator(); buzzOsc.type = 'sawtooth'; buzzOsc.frequency.value = 170;
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 520; f.Q.value = .8;
    buzzGain = ac.createGain(); buzzGain.gain.value = 0;
    buzzOsc.connect(f).connect(buzzGain).connect(master); buzzOsc.start();
  } catch { ac = null; }
}
export function setVolume(v) { volume = v; if (master) master.gain.value = v; }
export function buzz(level, pitch) {
  if (!ac) return;
  buzzGain.gain.setTargetAtTime(level * .16, ac.currentTime, .04);
  buzzOsc.frequency.setTargetAtTime(150 + pitch * 90, ac.currentTime, .05);
}
function noise(dur, type, freq, gain) {
  if (!ac) return;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime;
  s.buffer = noiseBuf; f.type = type; f.frequency.value = freq;
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  s.connect(f).connect(g).connect(master); s.start(t, Math.random() * .5, dur);
}
function tone(freq, end, dur, gain, type = 'sine', delay = 0) {
  if (!ac) return;
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + delay;
  o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(end, t + dur);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur);
}
let lastThud = 0;
export const sfx = {
  swish() { noise(.16, 'bandpass', 1500, .35); },
  smack() { noise(.09, 'lowpass', 2600, 1); tone(190, 60, .12, .6); },
  warn() { tone(520, 780, .1, .16, 'square'); },
  crash() { noise(.35, 'highpass', 3200, .6); for (let i = 0; i < 5; i++) tone(1800 + Math.random() * 2600, 1500, .25, .12, 'triangle', i * .035); },
  thud(v) { const n = performance.now(); if (n - lastThud < 60) return; lastThud = n; tone(120, 50, .1, Math.min(.4, v / 60)); },
  dash() { noise(.12, 'highpass', 1800, .2); },
  munch() { noise(.05, 'bandpass', 900, .25); },
  splat() { noise(.2, 'lowpass', 700, 1); tone(300, 40, .4, .4, 'sawtooth'); },
  gong() { for (const f of [110, 164, 221, 333]) tone(f, f * .97, 1.8, .22); },
  cash() { tone(1300, 1300, .08, .2, 'square'); tone(1900, 1900, .25, .2, 'square', .08); }
};

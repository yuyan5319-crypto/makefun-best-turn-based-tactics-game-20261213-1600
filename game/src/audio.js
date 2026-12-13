// Tiny WebAudio synth: no audio files, every sound is an oscillator.
// Lantern chimes for the wardens, low ash thuds for the wraiths.
let ctx = null;
let muted = false;

function ensure() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted || !ensure()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  select() { tone(660, 0.07, 'triangle', 0.06); },
  step()   { tone(180, 0.05, 'triangle', 0.035); },
  swing()  { tone(900, 0.14, 'sawtooth', 0.05, 240); },
  hit()    { tone(140, 0.18, 'square', 0.10, 60); tone(520, 0.10, 'triangle', 0.07, 300); },
  miss()   { tone(1200, 0.16, 'sine', 0.05, 500); },
  heal()   { [523, 659, 784].forEach((f, i) => tone(f, 0.22, 'sine', 0.07, null, i * 0.09)); },
  death()  { tone(320, 0.5, 'sawtooth', 0.08, 50); },
  turn()   { tone(440, 0.16, 'triangle', 0.08); tone(880, 0.2, 'triangle', 0.06, null, 0.12); },
  enemy()  { tone(196, 0.3, 'triangle', 0.09, 147); },
  win()    { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, 'triangle', 0.09, null, i * 0.14)); },
  lose()   { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.09, null, i * 0.18)); },
  toggleMute() { muted = !muted; return muted; },
  get muted() { return muted; },
};

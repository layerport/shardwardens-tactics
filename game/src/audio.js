// audio.js — all sound is synthesised with WebAudio. No audio files, no network.
// Short oscillator blips: a pluck for moving, a thud for hits, a chime for healing,
// a low swell for the enemy turn, and a little fanfare for victory.
let ctx = null;
let muted = false;

function audioCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type, vol, when = 0, slideTo = 0) {
  const ac = audioCtx();
  if (!ac || muted) return;
  const t0 = ac.currentTime + when;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo > 0) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  move() { tone(520, 0.09, 'triangle', 0.12, 0, 660); },
  select() { tone(740, 0.06, 'sine', 0.1); },
  hit() { tone(180, 0.16, 'sawtooth', 0.16, 0, 70); tone(90, 0.2, 'square', 0.1); },
  miss() { tone(300, 0.12, 'sine', 0.08, 0, 190); },
  heal() { tone(660, 0.14, 'sine', 0.1); tone(880, 0.2, 'sine', 0.1, 0.09); },
  ability() { tone(440, 0.1, 'triangle', 0.12, 0, 880); tone(880, 0.16, 'triangle', 0.1, 0.08); },
  enemyTurn() { tone(140, 0.4, 'sawtooth', 0.1, 0, 90); },
  roundStart() { tone(523, 0.1, 'sine', 0.08); tone(784, 0.14, 'sine', 0.08, 0.08); },
  victory() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.28, 'triangle', 0.12, i * 0.13));
  },
  defeat() {
    [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, 'sine', 0.1, i * 0.16));
  },
  toggleMute() { muted = !muted; return muted; },
  isMuted() { return muted; },
};

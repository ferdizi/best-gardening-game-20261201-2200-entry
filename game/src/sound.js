// Petalbrook — synthesized sound. One job: every pluck, droplet and chime,
// made with WebAudio only. No audio files, no network.
let ctx = null;
let muted = false;

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

// Must be called from a user gesture at least once.
export function unlockAudio() {
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      ctx = null;
    }
  }
  if (ctx && ctx.state === 'suspended') void ctx.resume();
}

function tone(freq, dur, type, vol, when = 0, slideTo = null) {
  if (muted || !ctx) return;
  const t0 = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur, vol, filterFreq, when = 0) {
  if (muted || !ctx) return;
  const t0 = ctx.currentTime + when;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t0);
}

export function clickSound() {
  tone(620, 0.06, 'triangle', 0.12);
}

export function plantSound() {
  tone(220, 0.12, 'sine', 0.2, 0, 160);
  noiseBurst(0.08, 0.1, 900, 0.02);
}

export function waterSound() {
  noiseBurst(0.16, 0.16, 1400, 0);
  tone(880, 0.1, 'sine', 0.06, 0.05, 520);
  tone(740, 0.12, 'sine', 0.05, 0.12, 440);
}

export function harvestSound() {
  tone(523, 0.1, 'triangle', 0.16);
  tone(659, 0.1, 'triangle', 0.16, 0.07);
  tone(784, 0.16, 'triangle', 0.18, 0.14);
}

export function coinSound() {
  tone(988, 0.09, 'sine', 0.14);
  tone(1319, 0.14, 'sine', 0.12, 0.06);
}

export function weedSound() {
  noiseBurst(0.1, 0.14, 700, 0);
  tone(180, 0.1, 'sawtooth', 0.06, 0.02, 120);
}

export function errorSound() {
  tone(160, 0.14, 'square', 0.07, 0, 110);
}

export function seasonSound() {
  [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.12, i * 0.09));
}

export function daySound() {
  tone(392, 0.12, 'sine', 0.1);
  tone(523, 0.18, 'sine', 0.1, 0.1);
}

// Occasional birdsong while playing. Call once per frame with dt; it self-times.
let birdTimer = 4;
export function updateBirdsong(dt) {
  if (muted || !ctx) return;
  birdTimer -= dt;
  if (birdTimer > 0) return;
  birdTimer = 5 + Math.random() * 9;
  const base = 2200 + Math.random() * 1200;
  tone(base, 0.09, 'sine', 0.035, 0, base * 1.3);
  tone(base * 1.1, 0.07, 'sine', 0.03, 0.12, base * 0.9);
}

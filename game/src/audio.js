// Tidebound Duel — procedural WebAudio sound. No audio files: every
// effect is a few oscillators shaped by hand, mutable with M.

let ctx = null;
let muted = false;

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

/** One shaped tone: frequency glide, waveform, length, loudness. */
function tone(freqFrom, freqTo, seconds, type = 'sine', gain = 0.12, delay = 0) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqFrom, t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), t0 + seconds);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + seconds + 0.02);
}

/** A short filtered noise burst, for card slides and splashes. */
function noiseBurst(seconds, cutoff, gain = 0.08, delay = 0) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const buffer = ac.createBuffer(1, Math.max(1, ac.sampleRate * seconds), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = cutoff;
  const amp = ac.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  click() { tone(660, 520, 0.07, 'triangle', 0.06); },
  drawCard() { noiseBurst(0.16, 2400, 0.05); tone(420, 700, 0.12, 'sine', 0.04); },
  playCard() { noiseBurst(0.12, 1600, 0.09); tone(240, 180, 0.14, 'triangle', 0.1, 0.03); },
  flipCard() { noiseBurst(0.09, 3200, 0.06); },
  attack() { tone(180, 60, 0.22, 'sawtooth', 0.09); noiseBurst(0.18, 900, 0.1, 0.02); },
  hurt() { tone(300, 140, 0.18, 'square', 0.05); },
  heal() { tone(523, 784, 0.3, 'sine', 0.07); tone(784, 1046, 0.35, 'sine', 0.05, 0.1); },
  freeze() { tone(1400, 900, 0.35, 'sine', 0.06); tone(1900, 1500, 0.3, 'triangle', 0.04, 0.06); },
  resonance() { [523, 659, 784, 1046].forEach((f, i) => tone(f, f, 0.32, 'triangle', 0.09, i * 0.07)); },
  death() { tone(220, 55, 0.4, 'triangle', 0.1); noiseBurst(0.3, 600, 0.08); },
  turnStart() { tone(392, 587, 0.18, 'triangle', 0.06); },
  win() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, f, 0.5, 'triangle', 0.1, i * 0.13)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, f * 0.97, 0.55, 'sine', 0.1, i * 0.18)); },
};

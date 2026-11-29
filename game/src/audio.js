// Tumbleworks — audio: all sounds synthesized with WebAudio, no files.
// One clear job: make thuds, snaps, chimes and clicks.

let ctx = null;
let muted = false;

export function ensureAudio() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function setMuted(m) { muted = m; }
export function isMuted() { return muted; }

function noiseBuffer(ac, secs) {
  const buf = ac.createBuffer(1, Math.floor(ac.sampleRate * secs), ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  return buf;
}

export function playThud(power) {
  if (muted) return;
  const ac = ensureAudio();
  if (!ac) return;
  const t = ac.currentTime;
  const src = ac.createBufferSource();
  src.buffer = noiseBuffer(ac, 0.12);
  const filt = ac.createBiquadFilter();
  filt.type = 'lowpass';
  filt.frequency.value = 300 + power * 500;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(0.25 + power * 0.5, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
  src.connect(filt).connect(gain).connect(ac.destination);
  src.start(t);
  const osc = ac.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(90, t);
  osc.frequency.exponentialRampToValueAtTime(45, t + 0.12);
  const og = ac.createGain();
  og.gain.setValueAtTime(0.3 * power + 0.05, t);
  og.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
  osc.connect(og).connect(ac.destination);
  osc.start(t);
  osc.stop(t + 0.15);
}

export function playSnap() {
  if (muted) return;
  const ac = ensureAudio();
  if (!ac) return;
  const t = ac.currentTime;
  const src = ac.createBufferSource();
  src.buffer = noiseBuffer(ac, 0.07);
  const filt = ac.createBiquadFilter();
  filt.type = 'highpass';
  filt.frequency.value = 1200;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(0.35, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
  src.connect(filt).connect(gain).connect(ac.destination);
  src.start(t);
}

export function playClick() {
  if (muted) return;
  const ac = ensureAudio();
  if (!ac) return;
  const t = ac.currentTime;
  const osc = ac.createOscillator();
  osc.type = 'square';
  osc.frequency.value = 660;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(0.08, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
  osc.connect(gain).connect(ac.destination);
  osc.start(t);
  osc.stop(t + 0.06);
}

export function playChime() {
  if (muted) return;
  const ac = ensureAudio();
  if (!ac) return;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((f, i) => {
    const t = ac.currentTime + i * 0.12;
    const osc = ac.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = f;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    osc.connect(gain).connect(ac.destination);
    osc.start(t);
    osc.stop(t + 0.55);
  });
}

// Keeper of the Last Light — every sound synthesised live with WebAudio:
// lamp chimes, card whooshes, thunder, a low sea-drone under it all.
let ctx = null;
let muted = false;
let drone = null;

export function setMuted(m) { muted = m; if (drone) drone.gain.gain.value = m ? 0 : 0.035; }
export const isMuted = () => muted;

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    startDrone();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function startDrone() {
  const gain = ctx.createGain();
  gain.gain.value = muted ? 0 : 0.035;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = 320;
  const oscA = ctx.createOscillator(); oscA.type = 'sine'; oscA.frequency.value = 55;
  const oscB = ctx.createOscillator(); oscB.type = 'triangle'; oscB.frequency.value = 82.4;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.09;
  const lfoGain = ctx.createGain(); lfoGain.gain.value = 90;
  lfo.connect(lfoGain); lfoGain.connect(filter.frequency);
  oscA.connect(filter); oscB.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
  oscA.start(); oscB.start(); lfo.start();
  drone = { gain };
}

function tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
  const ac = ensure(); if (!ac || muted) return;
  const t = ac.currentTime + delay;
  const osc = ac.createOscillator(); const gain = ac.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain); gain.connect(ac.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}

function noise(dur, vol = 0.12, freq = 900, delay = 0) {
  const ac = ensure(); if (!ac || muted) return;
  const t = ac.currentTime + delay;
  const len = Math.floor(ac.sampleRate * dur);
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource(); src.buffer = buffer;
  const filter = ac.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq;
  const gain = ac.createGain(); gain.gain.value = vol;
  src.connect(filter); filter.connect(gain); gain.connect(ac.destination);
  src.start(t);
}

export const sfx = {
  unlock() { ensure(); },
  card() { noise(0.14, 0.1, 1600); tone(660, 0.09, 'triangle', 0.05, 880); },
  attack() { noise(0.2, 0.16, 700); tone(190, 0.22, 'sawtooth', 0.1, 70); },
  bigAttack() { noise(0.4, 0.2, 420); tone(120, 0.45, 'sawtooth', 0.16, 40); tone(523, 0.3, 'triangle', 0.1, 262, 0.05); },
  block() { tone(340, 0.14, 'square', 0.06, 260); noise(0.08, 0.06, 2400); },
  hurt() { tone(220, 0.25, 'sawtooth', 0.13, 110); noise(0.18, 0.1, 500); },
  poison() { tone(880, 0.3, 'sine', 0.07, 440); tone(1174, 0.25, 'sine', 0.05, 587, 0.08); },
  heal() { [523, 659, 784].forEach((f, i) => tone(f, 0.35, 'sine', 0.09, null, i * 0.09)); },
  gold() { tone(1318, 0.12, 'triangle', 0.1); tone(1760, 0.2, 'triangle', 0.09, null, 0.07); },
  relic() { [392, 523, 659, 1046].forEach((f, i) => tone(f, 0.5, 'triangle', 0.1, null, i * 0.11)); },
  thunder() { noise(1.1, 0.22, 140); tone(48, 1.0, 'sine', 0.2, 30); },
  bell() { tone(196, 1.4, 'sine', 0.16); tone(294, 1.1, 'sine', 0.07); tone(98, 1.6, 'sine', 0.1); },
  turn() { tone(440, 0.12, 'triangle', 0.07, 554); },
  victory() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.6, 'triangle', 0.12, null, i * 0.13)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.7, 'triangle', 0.12, null, i * 0.2)); },
  click() { tone(740, 0.06, 'triangle', 0.05); },
};

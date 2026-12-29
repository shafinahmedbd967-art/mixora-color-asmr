// Soft, generated sounds: paint drops, stirring, a chime and an optional ambient pad.
let ac: AudioContext | null = null;
let out: GainNode | null = null;
let stirGain: GainNode | null = null;
let stirFilter: BiquadFilterNode | null = null;
let pad: { gain: GainNode; stop: () => void } | null = null;
let enabled = true;

function ctx() {
  if (!ac) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ac = new AC();
    out = ac.createGain(); out.gain.value = 0.7; out.connect(ac.destination);
  }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}
function noise(a: AudioContext, secs: number, brown = false) {
  const len = Math.floor(a.sampleRate * secs), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; }
  return buf;
}

let lastBubble = 0, lastSquish = 0, lastClink = 0;
function bubble(a: AudioContext, t: number, vol: number) {
  if (!out) return;
  const o = a.createOscillator(), g = a.createGain(), f = 160 + Math.random() * 380;
  o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * (1.8 + Math.random()), t + 0.05);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.08);
}
function squish(a: AudioContext, t: number, vol: number) {
  if (!out) return;
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  s.buffer = noise(a, 0.25); f.type = 'bandpass'; f.Q.value = 4;
  f.frequency.setValueAtTime(260 + Math.random() * 120, t); f.frequency.exponentialRampToValueAtTime(900 + Math.random() * 500, t + 0.13);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
  s.connect(f); f.connect(g); g.connect(out); s.start(t); s.stop(t + 0.2);
}
function clink(a: AudioContext, t: number, vol: number) {
  if (!out) return;
  [2350, 3720, 5130, 6890].forEach((fr, i) => {
    const o = a.createOscillator(), g = a.createGain(); o.type = 'sine'; o.frequency.value = fr * (0.98 + Math.random() * 0.04);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol / (i + 1), t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5 - i * 0.08);
    o.connect(g); g.connect(out!); o.start(t); o.stop(t + 0.55);
  });
}

export const Sound = {
  get enabled() { return enabled; },
  setEnabled(v: boolean) {
    enabled = v;
    if (!v) { if (stirGain && ac) stirGain.gain.setTargetAtTime(0, ac.currentTime, 0.05); Sound.ambient(false); }
  },
  /** a thick drop of paint landing: a soft "blop" with a little bubble */
  drop(lightness = 0.5) {
    if (!enabled) return; const a = ctx(); if (!a || !out) return;
    const t = a.currentTime, o = a.createOscillator(), g = a.createGain();
    const f0 = 230 + lightness * 160 + Math.random() * 40;
    o.type = 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f0 * 0.45, t + 0.14);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.55, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.26);
    const s = a.createBufferSource(), f = a.createBiquadFilter(), sg = a.createGain();
    s.buffer = noise(a, 0.2, true); f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(200, t + 0.15);
    sg.gain.setValueAtTime(0.5, t); sg.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    s.connect(f); f.connect(sg); sg.connect(out); s.start(t);
    bubble(a, t + 0.09 + Math.random() * 0.08, 0.12);
  },
  /** spoon in thick paint; speed 0..1, nearRim adds the odd clink on the bowl */
  stir(speed: number, nearRim = false) {
    if (!enabled) return; const a = ctx(); if (!a || !out) return;
    if (!stirGain) {
      // a thick, wet layer: brown noise through a wobbling band-pass (the "squish")
      const s = a.createBufferSource(); s.buffer = noise(a, 4, true); s.loop = true;
      stirFilter = a.createBiquadFilter(); stirFilter.type = 'bandpass'; stirFilter.Q.value = 2.2; stirFilter.frequency.value = 420;
      const wob = a.createOscillator(), wg = a.createGain(); wob.frequency.value = 7.5; wg.gain.value = 180; wob.connect(wg); wg.connect(stirFilter.frequency); wob.start();
      const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1600;
      stirGain = a.createGain(); stirGain.gain.value = 0;
      s.connect(stirFilter); stirFilter.connect(lp); lp.connect(stirGain); stirGain.connect(out); s.start();
    }
    const v = Math.min(1, speed), t = a.currentTime;
    stirGain.gain.setTargetAtTime(0.2 + v * 0.9, t, 0.05);
    stirFilter!.frequency.setTargetAtTime(300 + v * 650, t, 0.08);
    const now = performance.now();
    // little air pockets popping as the paint folds
    if (now - lastBubble > 60 && Math.random() < 0.08 + v * 0.5) { lastBubble = now; bubble(a, t, 0.05 + v * 0.1); }
    // a wet squelch now and then
    if (now - lastSquish > 180 && Math.random() < 0.04 + v * 0.25) { lastSquish = now; squish(a, t, 0.12 + v * 0.25); }
    // the spoon touching the ceramic rim
    if (nearRim && v > 0.12 && now - lastClink > 380) { lastClink = now; clink(a, t, 0.05 + v * 0.06); }
  },
  stopStir() { if (ac && stirGain) stirGain.gain.setTargetAtTime(0, ac.currentTime, 0.12); },
  chime() {
    if (!enabled) return; const a = ctx(); if (!a || !out) return;
    const t = a.currentTime;
    [[659.25, 0], [880, 0.12], [1174.66, 0.24]].forEach(([f, d]) => {
      const o = a.createOscillator(), g = a.createGain(); o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.16, t + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 2.2);
      o.connect(g); g.connect(out!); o.start(t + d); o.stop(t + d + 2.3);
    });
  },
  /** a slow, warm chord for Drift mode */
  ambient(on: boolean) {
    const a = on ? ctx() : ac; if (!a || !out) return;
    if (on && enabled && !pad) {
      const g = a.createGain(); g.gain.value = 0; g.connect(out);
      const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.connect(g);
      const oscs = [130.81, 196, 261.63, 329.63, 392].map((f, i) => {
        const o = a.createOscillator(); o.type = i % 2 ? 'triangle' : 'sine'; o.frequency.value = f; o.detune.value = (Math.random() - 0.5) * 8;
        const og = a.createGain(); og.gain.value = 0.05; o.connect(og); og.connect(lp); o.start(); return o;
      });
      const lfo = a.createOscillator(), lg = a.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 400; lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
      g.gain.setTargetAtTime(0.5, a.currentTime, 2);
      pad = { gain: g, stop: () => { oscs.forEach((o) => o.stop()); lfo.stop(); } };
    } else if (!on && pad) {
      const p = pad; pad = null; p.gain.gain.setTargetAtTime(0, a.currentTime, 0.6); setTimeout(() => p.stop(), 3000);
    }
  }
};

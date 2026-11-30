// Synthesised sound effects, no audio assets: every sound is built from
// oscillators and noise through the Web Audio API, created on the first
// user gesture so browsers allow it.
export function createAudio() {
  let ctx = null;
  let master = null;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.25;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure()) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur);
  }

  function noise(dur, vol, low) {
    if (!ensure()) return;
    const t0 = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = low || 1200;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
  }

  return {
    /** Unlock audio on a user gesture (click or keypress). */
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume();
    },
    hit(heavy) {
      noise(heavy ? 0.16 : 0.09, heavy ? 0.9 : 0.55, heavy ? 700 : 1400);
      tone(heavy ? 110 : 170, 0.12, 'sine', 0.7, 55);
    },
    block() {
      tone(320, 0.08, 'square', 0.25, 220);
      noise(0.06, 0.3, 2400);
    },
    fireball() {
      tone(420, 0.28, 'sawtooth', 0.3, 90);
      noise(0.22, 0.25, 900);
    },
    jump() {
      tone(280, 0.12, 'sine', 0.2, 520);
    },
    ko() {
      tone(90, 0.5, 'sawtooth', 0.6, 40);
      noise(0.4, 0.7, 500);
    },
    round() {
      tone(523, 0.1, 'square', 0.3);
      setTimeout(() => tone(784, 0.16, 'square', 0.3), 110);
    },
    select() {
      tone(660, 0.05, 'square', 0.18);
    },
    confirm() {
      tone(523, 0.07, 'square', 0.25);
      setTimeout(() => tone(784, 0.1, 'square', 0.25), 70);
    },
    combo(count) {
      const base = 523 + Math.min(count, 6) * 60;
      tone(base, 0.08, 'square', 0.25);
      setTimeout(() => tone(base * 1.25, 0.1, 'square', 0.25), 70);
    },
    win() {
      const notes = [523, 659, 784, 1047];
      notes.forEach((freq, i) => setTimeout(() => tone(freq, 0.16, 'square', 0.28), i * 120));
    },
  };
}

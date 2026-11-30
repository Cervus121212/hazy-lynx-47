// Procedural sound: every effect is synthesized with WebAudio, no
// audio files. Created lazily on the first user gesture (autoplay
// policy); every call is a no-op until then, and M mutes everything.
export function createAudio() {
  let ctx = null, master = null, muted = false;
  let windSrc = null, windGain = null, fireGain = null;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      return true;
    } catch { return false; }
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ctx || muted) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), ctx.currentTime + dur);
    g.gain.setValueAtTime(vol || 0.2, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g); g.connect(master);
    o.start(); o.stop(ctx.currentTime + dur + 0.02);
  }

  function noise(dur, vol, filterFreq, type) {
    if (!ctx || muted) return;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = type || 'lowpass'; f.frequency.value = filterFreq || 800;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol || 0.2, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(); src.stop(ctx.currentTime + dur + 0.02);
  }

  return {
    unlock() { if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {}); },
    toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.5; return muted; },
    get muted() { return muted; },

    chop() { noise(0.08, 0.35, 900); tone(140, 0.07, 'triangle', 0.25, 70); },
    rockHit() { tone(220, 0.06, 'square', 0.12, 110); noise(0.05, 0.2, 2400, 'highpass'); },
    pickup() { tone(660, 0.09, 'sine', 0.18, 990); },
    craft() { tone(392, 0.12, 'triangle', 0.2); setTimeout(() => tone(523, 0.14, 'triangle', 0.2), 90); },
    cook() { noise(0.35, 0.15, 3000, 'bandpass'); },
    eat() { tone(330, 0.1, 'sine', 0.2, 260); setTimeout(() => tone(392, 0.12, 'sine', 0.18), 110); },
    hurt() { tone(160, 0.18, 'sawtooth', 0.3, 60); noise(0.12, 0.25, 500); },
    wolfDie() { tone(220, 0.4, 'sawtooth', 0.22, 55); },
    growl() { tone(75, 0.5, 'sawtooth', 0.14, 55); },
    swing() { noise(0.09, 0.12, 1800, 'bandpass'); },
    dawn() { tone(523, 0.25, 'sine', 0.18); setTimeout(() => tone(659, 0.3, 'sine', 0.18), 140); setTimeout(() => tone(784, 0.4, 'sine', 0.16), 280); },
    dusk() { tone(392, 0.3, 'sine', 0.16, 311); setTimeout(() => tone(311, 0.4, 'sine', 0.14), 160); },
    win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.2), i * 150)); },
    lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.18), i * 170)); },

    // Ambient wind loop + fire crackle near a campfire. Called each frame
    // with the player's distance to the nearest fire.
    ambience(dt, nearFireDist, raining) {
      if (!ctx || muted) return;
      if (!windSrc) {
        const len = ctx.sampleRate * 2;
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        let last = 0;
        for (let i = 0; i < len; i++) { last = (last + (Math.random() * 2 - 1) * 0.02) * 0.98; data[i] = last * 3; }
        windSrc = ctx.createBufferSource();
        windSrc.buffer = buf; windSrc.loop = true;
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
        windGain = ctx.createGain(); windGain.gain.value = 0.05;
        windSrc.connect(f); f.connect(windGain); windGain.connect(master);
        windSrc.start();
        fireGain = ctx.createGain(); fireGain.gain.value = 0;
        fireGain.connect(master);
      }
      const target = raining ? 0.09 : 0.045;
      windGain.gain.setTargetAtTime(target, ctx.currentTime, 0.5);
      const fireTarget = nearFireDist < 260 ? Math.max(0, 0.12 * (1 - nearFireDist / 260)) : 0;
      fireGain.gain.setTargetAtTime(fireTarget, ctx.currentTime, 0.3);
      // Occasional crackle pop when close to fire.
      if (nearFireDist < 200 && Math.random() < dt * 6) {
        const len = Math.floor(ctx.sampleRate * 0.03);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
        const s = ctx.createBufferSource(); s.buffer = buf;
        const g = ctx.createGain(); g.gain.value = 0.25;
        s.connect(g); g.connect(fireGain); s.start();
      }
    },
  };
}

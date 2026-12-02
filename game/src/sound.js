// sound.js — tiny synthesized sounds, no audio files.
// A small WebAudio helper: a blip per traced tile, a rising chime for a
// scored word, a low buzz for a rejected one. Nothing loads over the network.

export function createSound(game) {
  let ctx = null;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type = 'sine', vol = 0.08, when = 0) {
    if (game.muted) return;
    const ac = ensure();
    if (!ac) return;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    const t = ac.currentTime + when;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  return {
    tick() {
      tone(520 + Math.random() * 120, 0.06, 'triangle', 0.04);
    },
    good() {
      tone(523.25, 0.12, 'sine', 0.09);
      tone(659.25, 0.12, 'sine', 0.09, 0.07);
      tone(783.99, 0.2, 'sine', 0.1, 0.14);
    },
    levelUp() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.16, 'triangle', 0.09, i * 0.08));
    },
    bad() {
      tone(160, 0.18, 'sawtooth', 0.05);
    },
    over() {
      tone(392, 0.25, 'sine', 0.09);
      tone(329.63, 0.25, 'sine', 0.09, 0.2);
      tone(261.63, 0.45, 'sine', 0.1, 0.4);
    },
  };
}

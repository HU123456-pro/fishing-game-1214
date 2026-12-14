// Synthesised sound for Emberlake Angler: plops, nibbles, the bite alarm,
// reel clicks and coin chimes, all from WebAudio oscillators. No audio files.

export class LakeAudio {
  constructor() {
    this.context = null;
    this.muted = false;
  }

  ensureStarted() {
    if (!this.context) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (AudioCtor) this.context = new AudioCtor();
    }
    if (this.context && this.context.state === 'suspended') this.context.resume();
  }

  tone(freq, seconds, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
    if (!this.context || this.muted) return;
    const start = this.context.currentTime + delay;
    const osc = this.context.createOscillator();
    const amp = this.context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
    amp.gain.setValueAtTime(gain, start);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(amp).connect(this.context.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  }

  play(event) {
    if (event === 'cast') this.tone(520, 0.28, 'sine', 0.05, 980);
    else if (event === 'plop') this.tone(340, 0.18, 'sine', 0.14, 120);
    else if (event === 'nibble') this.tone(880, 0.07, 'triangle', 0.05);
    else if (event === 'bite') { this.tone(1180, 0.14, 'square', 0.07); this.tone(1180, 0.14, 'square', 0.07, null, 0.16); }
    else if (event === 'hook') this.tone(220, 0.3, 'sawtooth', 0.06, 440);
    else if (event === 'run') this.tone(1500, 0.09, 'triangle', 0.04, 1900);
    else if (event === 'caught') [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.1, null, i * 0.09));
    else if (event === 'coins') { this.tone(1568, 0.12, 'square', 0.05); this.tone(2093, 0.2, 'square', 0.05, null, 0.08); }
    else if (event === 'escape') this.tone(420, 0.3, 'sine', 0.09, 160);
    else if (event === 'day-end') [392, 330, 262].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.09, null, i * 0.16));
  }
}

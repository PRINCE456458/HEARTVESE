/**
 * HEARTVERSE — Web Audio Synthesizer & Sound Effects Engine
 * Works completely offline without external audio files, and supports custom audio URLs.
 */

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.sfxEnabled = true;
    this.musicEnabled = false;
    this.musicStyle = 'cosmic';
    this.customAudioUrl = '';
    this.musicTimer = null;
    this.musicGain = null;
    this.customAudioEl = null;
    this.stepIndex = 0;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  configure({ sfxEnabled, musicEnabled, musicStyle, customAudioUrl }) {
    if (typeof sfxEnabled === 'boolean') this.sfxEnabled = sfxEnabled;
    if (musicStyle) this.musicStyle = musicStyle;
    if (typeof customAudioUrl === 'string') this.customAudioUrl = customAudioUrl;
    if (typeof musicEnabled === 'boolean') {
      this.setMusic(musicEnabled);
    } else if (this.musicEnabled) {
      this.restartMusic();
    }
  }

  setSfx(enabled) {
    this.sfxEnabled = Boolean(enabled);
  }

  setMusic(enabled) {
    this.musicEnabled = Boolean(enabled);
    if (this.musicEnabled) {
      this.startMusic();
    } else {
      this.stopMusic();
    }
  }

  restartMusic() {
    if (!this.musicEnabled) return;
    this.stopMusic();
    this.startMusic();
  }

  startMusic() {
    this.stopMusic();
    if (this.musicStyle === 'custom' && this.customAudioUrl) {
      try {
        this.customAudioEl = new Audio(this.customAudioUrl);
        this.customAudioEl.loop = true;
        this.customAudioEl.volume = 0.42;
        this.customAudioEl.play().catch(() => {
          this.startSynthLoop();
        });
        return;
      } catch {
        // fallback to synth
      }
    }
    this.startSynthLoop();
  }

  startSynthLoop() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.musicGain = ctx.createGain();
    this.musicGain.gain.value = 0.12;
    this.musicGain.connect(ctx.destination);

    // Dreamy Fmaj7 -> G6 -> Em7 -> Am9 progression
    const chords = [
      [174.61, 220.0, 261.63, 329.63, 440.0],
      [196.0, 246.94, 293.66, 329.63, 493.88],
      [164.81, 196.0, 246.94, 293.66, 392.0],
      [220.0, 261.63, 329.63, 392.0, 493.88],
    ];

    const playStep = () => {
      if (!this.musicEnabled || !this.ctx || !this.musicGain) return;
      const chord = chords[this.stepIndex % chords.length];
      const now = this.ctx.currentTime;

      if (this.musicStyle === 'musicbox') {
        // Gentle bell arpeggio
        chord.forEach((freq, idx) => {
          this.triggerNote(freq * 2, now + idx * 0.36, 1.4, 'sine', 0.08);
        });
      } else {
        // Warm cosmic pad + sparkle
        chord.slice(0, 3).forEach((freq) => {
          this.triggerNote(freq, now, 3.3, 'triangle', 0.065);
        });
        const topFreq = chord[3 + (this.stepIndex % 2)];
        this.triggerNote(topFreq * 2, now + 0.9, 1.8, 'sine', 0.045);
      }

      this.stepIndex++;
    };

    playStep();
    this.musicTimer = window.setInterval(playStep, this.musicStyle === 'musicbox' ? 2200 : 3200);
  }

  triggerNote(freq, startTime, duration, type = 'sine', peak = 0.08) {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(peak, startTime + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.05);
  }

  stopMusic() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.customAudioEl) {
      this.customAudioEl.pause();
      this.customAudioEl = null;
    }
    if (this.musicGain) {
      try {
        this.musicGain.disconnect();
      } catch {
        // ignore
      }
      this.musicGain = null;
    }
  }

  playSfx(kind = 'click') {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const tone = (freq, delay, dur, type = 'sine', vol = 0.09) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + delay);
      gain.gain.setValueAtTime(0.0001, now + delay);
      gain.gain.exponentialRampToValueAtTime(vol, now + delay + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.03);
    };

    switch (kind) {
      case 'sparkle':
        tone(587.33, 0, 0.22, 'sine', 0.08);
        tone(880.0, 0.07, 0.26, 'sine', 0.08);
        tone(1174.66, 0.14, 0.35, 'triangle', 0.07);
        break;
      case 'unlock':
        tone(440, 0, 0.25, 'triangle', 0.09);
        tone(554.37, 0.09, 0.25, 'triangle', 0.09);
        tone(659.25, 0.18, 0.3, 'sine', 0.1);
        tone(880, 0.27, 0.45, 'sine', 0.1);
        break;
      case 'celebrate':
        [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
          tone(f, i * 0.08, 0.48, 'sine', 0.085);
        });
        break;
      case 'flip':
        tone(420, 0, 0.1, 'sine', 0.05);
        break;
      case 'soft':
        tone(340, 0, 0.14, 'sine', 0.045);
        break;
      default:
        tone(520, 0, 0.11, 'sine', 0.05);
        break;
    }
  }
}

export const soundEngine = new SoundEngine();

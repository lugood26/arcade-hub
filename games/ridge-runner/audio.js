/**
 * Ridge Runner — Procedural Web Audio Sound Engine
 * Generates lightweight sound effects with zero external audio files.
 */

class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = localStorage.getItem("ridgeRunnerMuted") === "true";
    this.windGain = null;
    this.windFilter = null;
    this.humOsc = null;
    this.humGain = null;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") {
        this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this._setupLoops();
  }

  _setupLoops() {
    if (!this.ctx) return;

    // Soft tire/chain hum
    this.humOsc = this.ctx.createOscillator();
    this.humGain = this.ctx.createGain();
    this.humOsc.type = "triangle";
    this.humOsc.frequency.value = 60;
    this.humGain.gain.value = 0;
    this.humOsc.connect(this.humGain);
    this.humGain.connect(this.ctx.destination);
    this.humOsc.start();

    // Filtered noise for mid-air wind whoosh
    const bufferSize = this.ctx.sampleRate * 2;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;

    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = "bandpass";
    this.windFilter.frequency.value = 400;
    this.windFilter.Q.value = 1.4;

    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0;

    noise.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.ctx.destination);
    noise.start();
  }

  toggleMute() {
    this.muted = !this.muted;
    localStorage.setItem("ridgeRunnerMuted", String(this.muted));
    if (this.muted) {
      this.stopLoops();
    }
    return this.muted;
  }

  stopLoops() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.humGain) this.humGain.gain.setTargetAtTime(0, now, 0.04);
    if (this.windGain) this.windGain.gain.setTargetAtTime(0, now, 0.04);
  }

  updateLoops(speed, isAirborne, isPlaying) {
    if (!this.ctx || this.muted || !isPlaying) {
      this.stopLoops();
      return;
    }
    const now = this.ctx.currentTime;
    const normSpeed = Math.min(speed / 900, 1);

    if (this.humGain && this.humOsc) {
      const targetHum = isAirborne ? 0 : normSpeed * 0.028;
      this.humOsc.frequency.setTargetAtTime(55 + normSpeed * 110, now, 0.05);
      this.humGain.gain.setTargetAtTime(targetHum, now, 0.05);
    }

    if (this.windGain && this.windFilter) {
      const targetWind = isAirborne ? 0.02 + normSpeed * 0.045 : normSpeed * 0.012;
      this.windFilter.frequency.setTargetAtTime(280 + normSpeed * 900, now, 0.06);
      this.windGain.gain.setTargetAtTime(targetWind, now, 0.06);
    }
  }

  _tone(freq, endFreq, duration, type = "sine", volume = 0.12, delay = 0) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(endFreq, 20), now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playJump() {
    this._tone(180, 340, 0.11, "sine", 0.09);
  }

  playCoin() {
    this._tone(880, 880, 0.07, "sine", 0.09, 0);
    this._tone(1320, 1320, 0.14, "sine", 0.1, 0.055);
  }

  playFlip() {
    this._tone(520, 780, 0.12, "triangle", 0.11, 0);
    this._tone(780, 1040, 0.16, "triangle", 0.11, 0.07);
  }

  playCleanLanding() {
    this._tone(440, 440, 0.09, "sine", 0.1, 0);
    this._tone(660, 660, 0.12, "sine", 0.1, 0.06);
    this._tone(880, 880, 0.18, "sine", 0.1, 0.12);
  }

  playWipeout() {
    this._tone(210, 65, 0.24, "sawtooth", 0.14, 0);
    this._tone(140, 48, 0.28, "triangle", 0.12, 0.06);
  }

  playFinish() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this._tone(n, n, 0.35, "triangle", 0.11, idx * 0.08);
    });
  }
}
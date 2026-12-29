// Procedural Web Audio API engine: background music + velocity-mapped SFX

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;

    this.musicEnabled = true;
    this.sfxEnabled = true;
    this.masterVolume = 0.7;
    this.musicVolume = 0.45;

    this._musicTimer = null;
    this._stepIndex = 0;
    this._bpm = 112;
    this._intense = false;
  }

  setIntense(enabled) {
    this._intense = enabled;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.musicGain = this.ctx.createGain();
    this.sfxGain = this.ctx.createGain();

    this.masterGain.gain.value = this.masterVolume;
    this.musicGain.gain.value = this.musicEnabled ? this.musicVolume : 0;
    this.sfxGain.gain.value = this.sfxEnabled ? 1 : 0;

    this.musicGain.connect(this.masterGain);
    this.sfxGain.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);

    if (this.musicEnabled) {
      this.startMusic();
      this.startWaterAmbience();
    }
  }

  setMasterVolume(val) {
    this.masterVolume = val;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(val, this.ctx.currentTime, 0.03);
    }
  }

  setMusicVolume(val) {
    this.musicVolume = val;
    if (this.musicGain && this.ctx) {
      const target = this.musicEnabled ? val : 0;
      this.musicGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.05);
    }
  }

  setMusicEnabled(enabled) {
    this.musicEnabled = enabled;
    if (!this.ctx) return;
    if (enabled) {
      this.musicGain.gain.setTargetAtTime(this.musicVolume, this.ctx.currentTime, 0.05);
      this.startMusic();
    } else {
      this.musicGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
      this.stopMusic();
    }
  }

  setSfxEnabled(enabled) {
    this.sfxEnabled = enabled;
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(enabled ? 1 : 0, this.ctx.currentTime, 0.03);
    }
  }

  setTempo(bpm) {
    const clamped = Math.max(70, Math.min(190, bpm));
    if (Math.abs(clamped - this._bpm) < 1) return;
    this._bpm = clamped;
    if (this._musicTimer && this.musicEnabled) {
      this.stopMusic();
      this.startMusic();
    }
  }

  startMusic() {
    if (!this.ctx || this._musicTimer) return;
    // Eighth-note pulse scaled by current BPM
    const stepMs = Math.round((60000 / this._bpm) / 2);
    const bassNotes = [146.83, 146.83, 174.61, 146.83, 130.81, 130.81, 110.0, 130.81]; // D3, F3, C3, A2
    const arpNotes = [293.66, 349.23, 440.0, 523.25, 440.0, 349.23, 392.0, 329.63]; // D4, F4, A4, C5...

    const tick = () => {
      if (!this.musicEnabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      const idx = this._stepIndex % 8;

      // Soft metronome bass on even steps (or driving every step in intense mode)
      if (idx % 2 === 0 || this._intense) {
        this._playTone(bassNotes[idx], 'triangle', now, 0.22, this._intense ? 0.34 : 0.28, this.musicGain, this._intense ? 780 : 520);
      }

      // Warm arpeggio pluck (with epic octave shimmer in intense mode)
      this._playTone(arpNotes[idx], 'sine', now, 0.18, 0.14, this.musicGain, 1200);
      if (this._intense && idx % 2 === 1) {
        this._playTone(arpNotes[idx] * 2, 'sine', now, 0.14, 0.06, this.musicGain, 2600);
      }

      // Subtle metronome click on beat 0 and 4
      if (idx % 4 === 0) {
        this._playClick(now, 0.06, this.musicGain);
      }

      // Atmospheric cavern pad swell on beat 0
      if (idx === 0) {
        this._playTone(146.83, 'sine', now, 2.0, 0.09, this.musicGain, 420); // D3
        this._playTone(220.0, 'sine', now, 2.0, 0.07, this.musicGain, 520);  // A3
        this._playTone(261.63, 'sine', now, 2.0, 0.05, this.musicGain, 620); // C4
      }

      this._stepIndex++;
    };

    tick();
    this._musicTimer = setInterval(tick, stepMs);
  }

  stopMusic() {
    if (this._musicTimer) {
      clearInterval(this._musicTimer);
      this._musicTimer = null;
    }
  }

  playLaunch() {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.14);

    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  playBounce(speed, kind) {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const intensity = Math.min(1, Math.max(0.15, speed / 700));

    if (kind === 'bumper') {
      const freq = 480 + intensity * 280;
      this._playTone(freq, 'triangle', now, 0.16, 0.28 * intensity, this.sfxGain, 2400);
    } else if (kind === 'segment') {
      const freq = 260 + intensity * 180;
      this._playTone(freq, 'sine', now, 0.1, 0.22 * intensity, this.sfxGain, 1400);
    } else {
      const freq = 160 + intensity * 90;
      this._playTone(freq, 'sine', now, 0.08, 0.16 * intensity, this.sfxGain, 800);
    }
  }

  playGoal() {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [440, 554.37, 659.25, 880]; // A major / bright chime
    notes.forEach((freq, i) => {
      this._playTone(freq, 'sine', now + i * 0.07, 0.35, 0.22, this.sfxGain, 3200);
    });
  }

  playVictoryMusic() {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const fanfare = [440, 554.37, 659.25, 880, 659.25, 880, 1108.73];
    fanfare.forEach((freq, i) => {
      this._playTone(freq, 'triangle', now + i * 0.11, 0.45, 0.2, this.sfxGain, 3400);
    });
  }

  playMechanicalTick(intensity = 0.7, tone = 'brass', weightRatio = 0.65) {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const vol = Math.max(0.05, Math.min(0.24, intensity * 0.22));
    const baseFreq = tone === 'crystal' ? 310 : tone === 'copper' ? 215 : 155;
    const pitch = baseFreq * (1.25 - weightRatio * 0.45);
    // Crisp escapement tick with per-pendulum pitch variation
    this._playClick(now, vol, this.sfxGain);
    this._playTone(pitch, tone === 'crystal' ? 'sine' : 'triangle', now, 0.055, vol * 0.65, this.sfxGain, 1200);
  }

  playWeightSlide() {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    this._playTone(620, 'sine', now, 0.025, 0.06, this.sfxGain, 1500);
  }

  playResonance() {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    // Harmonic fifth chord chime for synchronized platforms
    this._playTone(440, 'sine', now, 0.32, 0.14, this.sfxGain, 2400);
    this._playTone(659.25, 'sine', now + 0.03, 0.32, 0.12, this.sfxGain, 2800);
  }

  startWaterAmbience() {
    if (!this.ctx || this._waterSource) return;
    const bufferSize = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.25;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 420;
    filter.Q.value = 1.4;

    const gain = this.ctx.createGain();
    gain.gain.value = 0.08;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    src.start();
    this._waterSource = src;
  }

  playWaterSplash() {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    this._playTone(280, 'sine', now, 0.14, 0.16, this.sfxGain, 950);
    this._playTone(170, 'triangle', now + 0.03, 0.18, 0.12, this.sfxGain, 650);
  }

  playBubble() {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320 + Math.random() * 140, now);
    osc.frequency.exponentialRampToValueAtTime(680 + Math.random() * 180, now + 0.08);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playResinHarden() {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    this._playTone(390, 'triangle', now, 0.12, 0.14, this.sfxGain, 1600);
    this._playTone(585, 'sine', now + 0.04, 0.14, 0.1, this.sfxGain, 2200);
  }

  playWarningBeep() {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    this._playTone(520, 'square', now, 0.06, 0.08, this.sfxGain, 1100);
  }

  _playTone(freq, type, startTime, duration, volume, dest, cutoff = 1800) {
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, startTime);

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  _playClick(startTime, volume, dest) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1100, startTime);
    osc.frequency.exponentialRampToValueAtTime(300, startTime + 0.025);

    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.03);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + 0.035);
  }
}

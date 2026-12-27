// ============================================================
// ScrapSort: Beach to Factory — Prozedurales Web-Audio-System
// ============================================================

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;
    this.whiteBuffer = null;
    this.pinkBuffer = null;

    this.muted = false;
    this.volume = 0.65;
    this.currentPhase = 'beach';
    this.ambientsPaused = false;
    this.ambientsReady = false;

    this.oceanGain = null;
    this.factoryGain = null;
    this.droneGain = null;
    this.lastStepTs = 0;
  }

  // Beim ersten Klick/Tastendruck aufrufen (Browser-Autoplay-Freigabe)
  unlock() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -14;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 6;
      this.compressor.attack.value = 0.004;
      this.compressor.release.value = 0.16;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;

      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this._createNoiseBuffers();
      this._initAmbients();
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this._applyAmbientLevels();
    return true;
  }

  setMuted(flag) {
    this.muted = !!flag;
    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, now, 0.04);
    }
    return this.muted;
  }

  toggleMute() {
    return this.setMuted(!this.muted);
  }

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1, Number(val) || 0));
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.04);
    }
  }

  _ready() {
    if (this.muted) return false;
    if (!this.ctx) return false;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return true;
  }

  // Weißes und weiches rosa Rauschen einmalig cachen
  _createNoiseBuffers() {
    const sr = this.ctx.sampleRate;

    // 2s weißes Rauschen (Graben, Klicks, Schritte, Bohrer)
    this.whiteBuffer = this.ctx.createBuffer(1, sr * 2, sr);
    const wd = this.whiteBuffer.getChannelData(0);
    for (let i = 0; i < wd.length; i++) {
      wd[i] = Math.random() * 2 - 1;
    }

    // 4s rosa Rauschen (Meereswellen, Hallen-Belüftung)
    this.pinkBuffer = this.ctx.createBuffer(1, sr * 4, sr);
    const pd = this.pinkBuffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < pd.length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      pd[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.09;
      b6 = white * 0.115926;
    }
  }

  // Dauerhafte Hintergrund-Loops (sanft per Gain überblendet)
  _initAmbients() {
    if (this.ambientsReady || !this.ctx) return;
    this.ambientsReady = true;

    // 1. Meereswellen (langsamer Filter-Swell)
    const surfSrc = this.ctx.createBufferSource();
    surfSrc.buffer = this.pinkBuffer;
    surfSrc.loop = true;
    const surfFilter = this.ctx.createBiquadFilter();
    surfFilter.type = 'lowpass';
    surfFilter.frequency.value = 340;
    surfFilter.Q.value = 0.7;

    const surfLfo = this.ctx.createOscillator();
    surfLfo.type = 'sine';
    surfLfo.frequency.value = 0.14;
    const surfLfoGain = this.ctx.createGain();
    surfLfoGain.gain.value = 210;
    surfLfo.connect(surfLfoGain);
    surfLfoGain.connect(surfFilter.frequency);

    this.oceanGain = this.ctx.createGain();
    this.oceanGain.gain.value = 0;

    surfSrc.connect(surfFilter);
    surfFilter.connect(this.oceanGain);
    this.oceanGain.connect(this.compressor);
    surfSrc.start();
    surfLfo.start();

    // 2. Dezentes Fabrik-Grundsummen + Lüftung
    const fanSrc = this.ctx.createBufferSource();
    fanSrc.buffer = this.pinkBuffer;
    fanSrc.loop = true;
    const fanFilter = this.ctx.createBiquadFilter();
    fanFilter.type = 'lowpass';
    fanFilter.frequency.value = 150;

    const humOsc = this.ctx.createOscillator();
    humOsc.type = 'triangle';
    humOsc.frequency.value = 55;
    const humSubGain = this.ctx.createGain();
    humSubGain.gain.value = 0.14;

    this.factoryGain = this.ctx.createGain();
    this.factoryGain.gain.value = 0;

    fanSrc.connect(fanFilter);
    fanFilter.connect(this.factoryGain);
    humOsc.connect(humSubGain);
    humSubGain.connect(this.factoryGain);
    this.factoryGain.connect(this.compressor);
    fanSrc.start();
    humOsc.start();

    // 3. Lieferdrohnen-Surren (dynamisch nach Entfernung)
    const droneOsc1 = this.ctx.createOscillator();
    const droneOsc2 = this.ctx.createOscillator();
    droneOsc1.type = 'sawtooth';
    droneOsc2.type = 'triangle';
    droneOsc1.frequency.value = 118;
    droneOsc2.frequency.value = 123.5;

    const droneFilter = this.ctx.createBiquadFilter();
    droneFilter.type = 'bandpass';
    droneFilter.frequency.value = 340;
    droneFilter.Q.value = 1.6;

    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.value = 0;

    droneOsc1.connect(droneFilter);
    droneOsc2.connect(droneFilter);
    droneFilter.connect(this.droneGain);
    this.droneGain.connect(this.compressor);
    droneOsc1.start();
    droneOsc2.start();
  }

  _applyAmbientLevels() {
    if (!this.ctx || !this.ambientsReady) return;
    const now = this.ctx.currentTime;
    const dim = this.ambientsPaused ? 0.25 : 1.0;
    const oceanTarget = this.currentPhase === 'beach' ? 0.22 * dim : 0;
    const factoryTarget = this.currentPhase === 'factory' ? 0.065 * dim : 0;
    this.oceanGain.gain.setTargetAtTime(oceanTarget, now, 0.35);
    this.factoryGain.gain.setTargetAtTime(factoryTarget, now, 0.35);
  }

  setPhaseAmbient(phase) {
    this.currentPhase = phase === 'factory' ? 'factory' : 'beach';
    this._applyAmbientLevels();
    if (this.currentPhase === 'beach' && this.droneGain && this.ctx) {
      this.droneGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2);
    }
  }

  setAmbientPaused(paused) {
    this.ambientsPaused = !!paused;
    this._applyAmbientLevels();
  }

  updateDroneHum(droneCount = 0, nearestDist = 20) {
    if (!this.ctx || !this.droneGain) return;
    const now = this.ctx.currentTime;
    if (this.currentPhase !== 'factory' || droneCount <= 0 || this.muted || this.ambientsPaused) {
      this.droneGain.gain.setTargetAtTime(0, now, 0.15);
      return;
    }
    const proximity = Math.max(0.08, Math.min(1, 1 - nearestDist / 26));
    const countBoost = Math.min(1.25, 0.5 + droneCount * 0.25);
    const target = proximity * countBoost * 0.045;
    this.droneGain.gain.setTargetAtTime(target, now, 0.12);
  }

  // Hilfsfunktionen für kurze Einzelsounds
  _osc(type, fStart, fEnd, dur, vol, delay = 0) {
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, fStart), t0);
    if (fEnd !== fStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, fEnd), t0 + dur);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + Math.min(0.015, dur * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.compressor);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  _noise(dur, filterType, fStart, fEnd, q, vol, usePink = false, delay = 0) {
    const t0 = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = usePink ? this.pinkBuffer : this.whiteBuffer;
    src.loop = false;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(Math.max(40, fStart), t0);
    if (fEnd !== fStart) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, fEnd), t0 + dur);
    }
    filter.Q.value = q;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + Math.min(0.02, dur * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.compressor);
    const maxOffset = Math.max(0, src.buffer.duration - dur - 0.05);
    src.start(t0, Math.random() * maxOffset, dur + 0.03);
  }

  // ---- UI & Interaktion ----

  playClick() {
    if (!this._ready()) return;
    this._osc('triangle', 920, 480, 0.05, 0.09);
  }

  playRotate() {
    if (!this._ready()) return;
    this._osc('square', 360, 520, 0.045, 0.055);
  }

  playError() {
    if (!this._ready()) return;
    this._osc('sawtooth', 175, 145, 0.11, 0.075, 0);
    this._osc('sawtooth', 145, 120, 0.14, 0.07, 0.11);
  }

  playPlace() {
    if (!this._ready()) return;
    this._osc('triangle', 150, 62, 0.14, 0.22);
    this._noise(0.08, 'lowpass', 720, 220, 0.9, 0.12);
    this._osc('sine', 420, 520, 0.06, 0.06, 0.04);
  }

  playRemove() {
    if (!this._ready()) return;
    this._osc('triangle', 260, 110, 0.13, 0.15);
    this._noise(0.09, 'bandpass', 600, 260, 1.1, 0.08);
  }

  playPickup(category = 'scrap') {
    if (!this._ready()) return;
    if (category === 'relic') {
      // Heller Schatz-Klang für das erste Relikt & Strandfunde
      this._osc('sine', 880, 1320, 0.14, 0.12, 0);
      this._osc('triangle', 1320, 1760, 0.24, 0.1, 0.07);
    } else if (category === 'part') {
      // Elektronik-Teil
      this._osc('triangle', 640, 960, 0.09, 0.1, 0);
      this._osc('sine', 1120, 1480, 0.11, 0.08, 0.05);
    } else {
      // Metall-Klackern
      this._osc('triangle', 520, 310, 0.075, 0.12, 0);
      this._noise(0.045, 'highpass', 1800, 900, 1.8, 0.08, false, 0);
      this._osc('sine', 1240, 980, 0.08, 0.05, 0.02);
    }
  }

  // ---- Strand: Metalldetektor & Graben ----

  playDetectorBeep(strength = 0.5, isPro = false) {
    if (!this._ready()) return;
    const s = Math.max(0, Math.min(1, strength));
    const base = (isPro ? 620 : 510) + s * 640;
    const dur = 0.045 + (1 - s) * 0.045;
    this._osc('sine', base, base * 1.03, dur, 0.075 + s * 0.065);
    if (isPro && s > 0.55) {
      this._osc('triangle', base * 1.5, base * 1.5, dur * 0.8, 0.04);
    }
  }

  playDig() {
    if (!this._ready()) return;
    this._noise(0.22, 'bandpass', 1150, 380, 1.2, 0.18, false, 0);
    this._osc('sine', 135, 58, 0.15, 0.16, 0.04);
    this._noise(0.14, 'bandpass', 880, 420, 1.4, 0.12, false, 0.16);
  }

  // ---- Fabrik: Bohrer, Greifarm & Handel ----

  playDrill(duration = 0.55) {
    if (!this._ready()) return;
    const d = Math.max(0.2, Math.min(1.6, duration));
    this._osc('sawtooth', 74, 96, d, 0.09);
    this._osc('square', 48, 42, d, 0.045);
    this._noise(d, 'bandpass', 420, 260, 1.5, 0.14, true);
  }

  playDrillLayerBreak() {
    if (!this._ready()) return;
    this._osc('sawtooth', 110, 38, 0.55, 0.18, 0);
    this._noise(0.55, 'lowpass', 950, 140, 0.8, 0.24, false, 0);
    // Entdeckungs-Dreiklang für die neue Erdschicht
    this._osc('triangle', 440, 440, 0.16, 0.1, 0.25);
    this._osc('triangle', 554.37, 554.37, 0.16, 0.1, 0.36);
    this._osc('triangle', 659.25, 659.25, 0.32, 0.12, 0.47);
  }

  playGrabber() {
    if (!this._ready()) return;
    this._noise(0.14, 'highpass', 1500, 750, 1.3, 0.055, false, 0);
    this._osc('triangle', 320, 210, 0.09, 0.06, 0.06);
  }

  playCash() {
    if (!this._ready()) return;
    this._osc('sine', 1046.5, 1046.5, 0.14, 0.12, 0);
    this._osc('sine', 1318.5, 1318.5, 0.28, 0.13, 0.085);
    this._osc('triangle', 2093, 2093, 0.18, 0.05, 0.09);
  }

  playBuy() {
    if (!this._ready()) return;
    this.playCash();
    this._osc('triangle', 523.25, 659.25, 0.1, 0.07, 0.14);
  }

  playOrderComplete() {
    if (!this._ready()) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      this._osc('triangle', f, f, 0.22, 0.11, idx * 0.075);
    });
  }

  playStoryStep() {
    if (!this._ready()) return;
    this._osc('sine', 587.33, 587.33, 0.18, 0.09, 0);
    this._osc('sine', 880, 880, 0.32, 0.1, 0.11);
  }

  playDroneBuilt() {
    if (!this._ready()) return;
    this._osc('sawtooth', 120, 390, 0.5, 0.08, 0);
    this._osc('triangle', 523.25, 523.25, 0.2, 0.11, 0.18);
    this._osc('triangle', 659.25, 659.25, 0.2, 0.11, 0.28);
    this._osc('triangle', 1046.5, 1046.5, 0.42, 0.13, 0.38);
  }

  // ---- Bewegung ----

  playStep(surface = 'concrete', sprinting = false) {
    if (!this._ready()) return;
    const now = performance.now();
    const minGap = sprinting ? 260 : 390;
    if (now - this.lastStepTs < minGap) return;
    this.lastStepTs = now;

    const v = sprinting ? 0.085 : 0.052;
    if (surface === 'sand') {
      this._noise(0.11, 'bandpass', 700, 360, 0.9, v * 1.15, true);
    } else if (surface === 'wood') {
      this._osc('triangle', 145, 78, 0.07, v * 1.1);
      this._noise(0.05, 'lowpass', 620, 280, 1.0, v * 0.7);
    } else {
      // Beton / Asphalt
      this._noise(0.055, 'lowpass', 520, 180, 0.9, v * 0.9);
      this._osc('sine', 110, 62, 0.055, v * 0.6);
    }
  }

  playJump() {
    if (!this._ready()) return;
    this._noise(0.12, 'bandpass', 380, 820, 0.9, 0.055, true);
    this._osc('sine', 140, 210, 0.08, 0.05);
  }
}

export const audio = new SoundEngine();

import type { RadioStation, VehicleKind, WeaponId } from './types';

/**
 * Procedural Web Audio synthesizer:
 * Engine hum tuned per Indian vehicle, double-tone Indian horn, tire drift screech,
 * police siren, collision thud, cash pickup chime, footsteps, and slow-mo pitch drop.
 */
export class GameAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private masterFilter: BiquadFilterNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;
  private driftGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private hornActive = false;
  private hornOscA: OscillatorNode | null = null;
  private hornOscB: OscillatorNode | null = null;
  private hornGain: GainNode | null = null;
  private muted = false;
  private initialized = false;
  private sirenPhase = 0;
  private radioStation: RadioStation = 'off';
  private radioStep = 0;
  private radioAccum = 0;

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterFilter = this.ctx.createBiquadFilter();
      this.masterFilter.type = 'lowpass';
      this.masterFilter.frequency.value = 18000;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.42;

      this.masterFilter.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      // Engine loop
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      const engineFilter = this.ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 420;
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 55;
      this.engineSubOsc = this.ctx.createOscillator();
      this.engineSubOsc.type = 'triangle';
      this.engineSubOsc.frequency.value = 27.5;
      this.engineOsc.connect(engineFilter);
      this.engineSubOsc.connect(engineFilter);
      engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterFilter);
      this.engineOsc.start();
      this.engineSubOsc.start();

      // Indian dual-tone horn
      this.hornGain = this.ctx.createGain();
      this.hornGain.gain.value = 0;
      this.hornOscA = this.ctx.createOscillator();
      this.hornOscA.type = 'sawtooth';
      this.hornOscA.frequency.value = 415;
      this.hornOscB = this.ctx.createOscillator();
      this.hornOscB.type = 'sawtooth';
      this.hornOscB.frequency.value = 523;
      const hornFilter = this.ctx.createBiquadFilter();
      hornFilter.type = 'bandpass';
      hornFilter.frequency.value = 950;
      hornFilter.Q.value = 1.6;
      this.hornOscA.connect(hornFilter);
      this.hornOscB.connect(hornFilter);
      hornFilter.connect(this.hornGain);
      this.hornGain.connect(this.masterFilter);
      this.hornOscA.start();
      this.hornOscB.start();

      // Police siren
      this.sirenGain = this.ctx.createGain();
      this.sirenGain.gain.value = 0;
      this.sirenOsc = this.ctx.createOscillator();
      this.sirenOsc.type = 'sine';
      this.sirenOsc.frequency.value = 660;
      this.sirenOsc.connect(this.sirenGain);
      this.sirenGain.connect(this.masterFilter);
      this.sirenOsc.start();

      // Shared white noise buffer for tire screech & rain
      const bufSize = this.ctx.sampleRate * 2;
      const noiseBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;

      // Drift tire screech
      const driftSrc = this.ctx.createBufferSource();
      driftSrc.buffer = noiseBuf;
      driftSrc.loop = true;
      const driftFilter = this.ctx.createBiquadFilter();
      driftFilter.type = 'bandpass';
      driftFilter.frequency.value = 1850;
      driftFilter.Q.value = 4.2;
      this.driftGain = this.ctx.createGain();
      this.driftGain.gain.value = 0;
      driftSrc.connect(driftFilter);
      driftFilter.connect(this.driftGain);
      this.driftGain.connect(this.masterFilter);
      driftSrc.start();

      // Monsoon rain ambience
      const rainSrc = this.ctx.createBufferSource();
      rainSrc.buffer = noiseBuf;
      rainSrc.loop = true;
      const rainFilter = this.ctx.createBiquadFilter();
      rainFilter.type = 'lowpass';
      rainFilter.frequency.value = 1400;
      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.value = 0;
      rainSrc.connect(rainFilter);
      rainFilter.connect(this.rainGain);
      this.rainGain.connect(this.masterFilter);
      rainSrc.start();

      this.initialized = true;
    } catch {
      // Ignore audio init errors in restricted sandboxes
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.42, this.ctx.currentTime, 0.04);
    }
  }

  public setRadio(station: RadioStation): void {
    this.radioStation = station;
    this.radioStep = 0;
    this.radioAccum = 0;
  }

  public updateContinuous(params: {
    inVehicle: boolean;
    vehicleKind: VehicleKind | null;
    speedRatio: number;
    drifting: boolean;
    horn: boolean;
    wanted: number;
    rain: boolean;
    slowMo: boolean;
    dt: number;
  }): void {
    if (!this.initialized || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // Procedural Radio Station beat sequencer
    if (!this.muted && this.radioStation !== 'off') {
      const tempo = this.radioStation === 'mumbai_bass' ? 0.24 : 0.21;
      this.radioAccum += params.dt * (params.slowMo ? 0.55 : 1.0);
      if (this.radioAccum >= tempo) {
        this.radioAccum -= tempo;
        this.playRadioStep(this.radioStation, this.radioStep, params.slowMo);
        this.radioStep = (this.radioStep + 1) % 16;
      }
    }

    // Slow-mo muffled cinema filter
    if (this.masterFilter) {
      this.masterFilter.frequency.setTargetAtTime(params.slowMo ? 1100 : 18000, now, 0.08);
    }

    // Engine frequency per vehicle type
    if (this.engineOsc && this.engineSubOsc && this.engineGain) {
      const targetGain = params.inVehicle ? 0.11 + Math.min(0.14, params.speedRatio * 0.14) : 0;
      let baseFreq = 52;
      if (params.vehicleKind === 'auto') baseFreq = 86;
      else if (params.vehicleKind === 'auto_blue') baseFreq = 92;
      else if (params.vehicleKind === 'bike') baseFreq = 72;
      else if (params.vehicleKind === 'gt') baseFreq = 64;
      else if (params.vehicleKind === 'hypercar') baseFreq = 78;
      else if (params.vehicleKind === 'suv') baseFreq = 44;
      else if (params.vehicleKind === 'pickup') baseFreq = 40;
      else if (params.vehicleKind === 'bus') baseFreq = 36;
      else if (params.vehicleKind === 'truck') baseFreq = 33;
      const slowScale = params.slowMo ? 0.58 : 1.0;
      const freq = (baseFreq + params.speedRatio * 125) * slowScale;
      this.engineOsc.frequency.setTargetAtTime(freq, now, 0.06);
      this.engineSubOsc.frequency.setTargetAtTime(freq * 0.5, now, 0.06);
      this.engineGain.gain.setTargetAtTime(targetGain, now, 0.08);
    }

    // Indian double-tone horn
    if (this.hornGain && params.horn !== this.hornActive) {
      this.hornActive = params.horn;
      this.hornGain.gain.setTargetAtTime(params.horn ? 0.22 : 0, now, 0.015);
    }

    // Tire drift screech
    if (this.driftGain) {
      this.driftGain.gain.setTargetAtTime(
        params.inVehicle && params.drifting && params.speedRatio > 0.25 ? 0.12 : 0,
        now,
        0.04,
      );
    }

    // Police siren
    if (this.sirenOsc && this.sirenGain) {
      if (params.wanted > 0) {
        this.sirenPhase += params.dt * 3.8;
        const sFreq = 620 + Math.sin(this.sirenPhase) * 240;
        this.sirenOsc.frequency.setTargetAtTime(params.slowMo ? sFreq * 0.65 : sFreq, now, 0.04);
        this.sirenGain.gain.setTargetAtTime(Math.min(0.06, 0.025 + params.wanted * 0.008), now, 0.2);
      } else {
        this.sirenGain.gain.setTargetAtTime(0, now, 0.15);
      }
    }

    // Rain ambience
    if (this.rainGain) {
      this.rainGain.gain.setTargetAtTime(params.rain ? 0.14 : 0, now, 0.35);
    }
  }

  public playImpact(strength = 0.6): void {
    if (!this.initialized || !this.ctx || !this.masterFilter || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(115 + strength * 45, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.18);
    g.gain.setValueAtTime(Math.min(0.45, 0.14 + strength * 0.28), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g);
    g.connect(this.masterFilter);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public playCashChime(): void {
    if (!this.initialized || !this.ctx || !this.masterFilter || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      if (!this.ctx || !this.masterFilter) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.065);
      g.gain.setValueAtTime(0.14, now + i * 0.065);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.065 + 0.28);
      osc.connect(g);
      g.connect(this.masterFilter);
      osc.start(now + i * 0.065);
      osc.stop(now + i * 0.065 + 0.3);
    });
  }

  private playRadioStep(station: RadioStation, step: number, slowMo: boolean): void {
    if (!this.ctx || !this.masterFilter) return;
    const now = this.ctx.currentTime;
    const pitchScale = slowMo ? 0.72 : 1.0;

    if (station === 'mumbai_bass') {
      // Bouncy desi-trap bass & tabla-style pulse
      const bassNotes = [73.42, 0, 73.42, 87.31, 65.41, 0, 73.42, 98.0];
      const n = bassNotes[step % bassNotes.length];
      if (n > 0) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(n * pitchScale, now);
        g.gain.setValueAtTime(0.08, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
        osc.connect(g);
        g.connect(this.masterFilter);
        osc.start(now);
        osc.stop(now + 0.2);
      }
      if (step % 4 === 0) {
        const kick = this.ctx.createOscillator();
        const kg = this.ctx.createGain();
        kick.frequency.setValueAtTime(125 * pitchScale, now);
        kick.frequency.exponentialRampToValueAtTime(38, now + 0.12);
        kg.gain.setValueAtTime(0.11, now);
        kg.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        kick.connect(kg);
        kg.connect(this.masterFilter);
        kick.start(now);
        kick.stop(now + 0.15);
      }
      // Subtle sitar-inspired lead ping
      if (step === 2 || step === 6 || step === 10 || step === 14) {
        const lead = [293.66, 349.23, 392.0, 440.0][Math.floor(step / 4)];
        const lo = this.ctx.createOscillator();
        const lg = this.ctx.createGain();
        lo.type = 'sawtooth';
        lo.frequency.setValueAtTime(lead * pitchScale, now);
        const f = this.ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = 1400;
        lg.gain.setValueAtTime(0.028, now);
        lg.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        lo.connect(f);
        f.connect(lg);
        lg.connect(this.masterFilter);
        lo.start(now);
        lo.stop(now + 0.18);
      }
    } else if (station === 'vice_synth') {
      // Warm Miami Vice 80s retro synth arpeggio
      const arp = [110, 164.81, 220, 196, 110, 164.81, 246.94, 220];
      const fNote = arp[step % arp.length] * pitchScale;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(fNote, now);
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = 920;
      g.gain.setValueAtTime(0.042, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(filt);
      filt.connect(g);
      g.connect(this.masterFilter);
      osc.start(now);
      osc.stop(now + 0.19);
    }
  }

  public playWeapon(weapon: WeaponId): void {
    if (!this.initialized || !this.ctx || !this.masterFilter || this.muted) return;
    const now = this.ctx.currentTime;
    if (weapon === 'fists' || weapon === 'bat') {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(weapon === 'bat' ? 190 : 140, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.09);
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(g);
      g.connect(this.masterFilter);
      osc.start(now);
      osc.stop(now + 0.12);
      return;
    }
    if (weapon === 'jammer') {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1240, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.38);
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      osc.connect(g);
      g.connect(this.masterFilter);
      osc.start(now);
      osc.stop(now + 0.43);
      return;
    }
    // Loud punchy gunfire noise + sub kick (rocket boom, sniper crack, rifle bark)
    const dur =
      weapon === 'rocket'
        ? 0.48
        : weapon === 'sniper'
          ? 0.3
          : weapon === 'shotgun'
            ? 0.22
            : weapon === 'rifle'
              ? 0.14
              : weapon === 'pistol'
                ? 0.12
                : 0.075;
    const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (data.length * 0.32));
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value =
      weapon === 'rocket' ? 880 : weapon === 'sniper' ? 3200 : weapon === 'shotgun' ? 1800 : 2800;
    const ng = this.ctx.createGain();
    ng.gain.value = weapon === 'rocket' ? 0.5 : weapon === 'sniper' ? 0.34 : weapon === 'shotgun' ? 0.36 : 0.22;
    src.connect(filt);
    filt.connect(ng);
    ng.connect(this.masterFilter);
    src.start(now);

    const punch = this.ctx.createOscillator();
    const pg = this.ctx.createGain();
    punch.type = 'sine';
    punch.frequency.setValueAtTime(
      weapon === 'rocket' ? 95 : weapon === 'sniper' ? 210 : weapon === 'shotgun' ? 140 : 185,
      now,
    );
    punch.frequency.exponentialRampToValueAtTime(weapon === 'rocket' ? 22 : 34, now + dur);
    pg.gain.setValueAtTime(weapon === 'rocket' ? 0.42 : weapon === 'shotgun' ? 0.28 : 0.16, now);
    pg.gain.exponentialRampToValueAtTime(0.001, now + dur);
    punch.connect(pg);
    pg.connect(this.masterFilter);
    punch.start(now);
    punch.stop(now + dur + 0.02);
  }

  public playEagleEye(): void {
    if (!this.initialized || !this.ctx || !this.masterFilter || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.18);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(g);
    g.connect(this.masterFilter);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playDoorClick(): void {
    if (!this.initialized || !this.ctx || !this.masterFilter || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(70, now + 0.07);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g);
    g.connect(this.masterFilter);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.initialized = false;
  }
}

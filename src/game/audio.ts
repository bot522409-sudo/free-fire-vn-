import { WeaponId } from './types';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  public enabled = true;
  public masterVolume = 0.85;
  public sfxVolume = 0.9;

  public setVolumes(masterPct: number, sfxPct: number) {
    this.masterVolume = Math.max(0, Math.min(1, masterPct / 100));
    this.sfxVolume = Math.max(0, Math.min(1, sfxPct / 100));
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled || this.masterVolume <= 0.01) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.ctx && !this.noiseBuffer) {
      const sr = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, sr * 1.0, sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }
    return this.ctx;
  }

  public unlock() {
    this.ensureContext();
  }

  public playGunshot(weaponId: WeaponId, volumeScale = 1) {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const vol = Math.max(0.01, Math.min(1.2, volumeScale * this.masterVolume * this.sfxVolume));

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();

    if (weaponId === 'awm') {
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(3600, now);
      filter.frequency.exponentialRampToValueAtTime(220, now + 0.38);
      gain.gain.setValueAtTime(0.58 * vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(165, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.24);
      oscGain.gain.setValueAtTime(0.5 * vol, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      noise.start(now);
      noise.stop(now + 0.44);
      osc.start(now);
      osc.stop(now + 0.26);
    } else if (weaponId === 'm1887' || weaponId === 'm1014') {
      const punch = weaponId === 'm1887' ? 1 : 0.85;
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2800, now);
      filter.frequency.exponentialRampToValueAtTime(180, now + 0.28);
      gain.gain.setValueAtTime(0.62 * punch * vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(weaponId === 'm1887' ? 135 : 152, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.18);
      oscGain.gain.setValueAtTime(0.55 * punch * vol, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      noise.start(now);
      noise.stop(now + 0.31);
      osc.start(now);
      osc.stop(now + 0.21);
    } else if (weaponId === 'mp40' || weaponId === 'vector') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(weaponId === 'vector' ? 2650 : 2200, now);
      filter.Q.setValueAtTime(0.95, now);
      gain.gain.setValueAtTime(0.27 * vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      osc.type = 'square';
      osc.frequency.setValueAtTime(weaponId === 'vector' ? 245 : 210, now);
      osc.frequency.exponentialRampToValueAtTime(70, now + 0.055);
      oscGain.gain.setValueAtTime(0.17 * vol, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      noise.start(now);
      noise.stop(now + 0.095);
      osc.start(now);
      osc.stop(now + 0.065);
    } else if (weaponId === 'ak47' || weaponId === 'groza') {
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(weaponId === 'groza' ? 3800 : 3400, now);
      filter.frequency.exponentialRampToValueAtTime(280, now + 0.17);
      gain.gain.setValueAtTime(0.45 * vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(weaponId === 'groza' ? 175 : 160, now);
      osc.frequency.exponentialRampToValueAtTime(45, now + 0.12);
      oscGain.gain.setValueAtTime(0.35 * vol, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      noise.start(now);
      noise.stop(now + 0.19);
      osc.start(now);
      osc.stop(now + 0.14);
    } else if (weaponId === 'ump') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1850, now);
      filter.Q.setValueAtTime(1.1, now);
      gain.gain.setValueAtTime(0.26 * vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(195, now);
      osc.frequency.exponentialRampToValueAtTime(62, now + 0.07);
      oscGain.gain.setValueAtTime(0.2 * vol, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      noise.start(now);
      noise.stop(now + 0.11);
      osc.start(now);
      osc.stop(now + 0.08);
    } else {
      // SCAR-L & M4A1
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(weaponId === 'm4a1' ? 3500 : 3200, now);
      filter.frequency.exponentialRampToValueAtTime(380, now + 0.14);
      gain.gain.setValueAtTime(0.36 * vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(weaponId === 'm4a1' ? 198 : 185, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.1);
      oscGain.gain.setValueAtTime(0.28 * vol, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      noise.start(now);
      noise.stop(now + 0.17);
      osc.start(now);
      osc.stop(now + 0.12);
    }

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
  }

  public playFootstep(sprinting = false) {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(sprinting ? 480 : 340, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(sprinting ? 0.075 : 0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.065);
  }

  public playPurchase() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [659.25, 880, 1174.66];
    notes.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.06);
      gain.gain.setValueAtTime(0.16, now + idx * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 0.26);
    });
  }

  public playSpinTick() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(920, now);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  public playHitmarker(headshot: boolean) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (headshot) {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1480, now);
      osc.frequency.exponentialRampToValueAtTime(2150, now + 0.06);
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.start(now);
      osc.stop(now + 0.15);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(640, now);
      osc.frequency.exponentialRampToValueAtTime(280, now + 0.04);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.start(now);
      osc.stop(now + 0.06);
    }

    osc.connect(gain);
    gain.connect(ctx.destination);
  }

  public playReload() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const click = (offset: number, freq: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.5, now + offset + 0.045);
      gain.gain.setValueAtTime(0.11, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.05);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.055);
    };

    click(0.0, 520);
    click(0.35, 760);
  }

  public playGlooDeploy() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.22);
    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public playPickup() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(580, now);
    osc.frequency.setValueAtTime(860, now + 0.05);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playBooyah() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.09);
      gain.gain.setValueAtTime(0.18, now + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.48);
    });
  }

  public playKillFinisher(headshot: boolean, streak = 1) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Punchy sub-bass drop
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(headshot ? 190 : 145, now);
    sub.frequency.exponentialRampToValueAtTime(36, now + 0.34);
    subGain.gain.setValueAtTime(0.32, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.38);

    // Metallic rising kill chime scaled by combo streak
    const pitchBoost = Math.min(4, Math.max(0, streak - 1)) * 65;
    const chord = headshot
      ? [880 + pitchBoost, 1318.5 + pitchBoost, 1760 + pitchBoost]
      : [587.33 + pitchBoost, 880 + pitchBoost];
    chord.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = headshot ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.045);
      gain.gain.setValueAtTime(headshot ? 0.16 : 0.13, now + idx * 0.045);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.045 + 0.36);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.045);
      osc.stop(now + idx * 0.045 + 0.38);
    });
  }

  public dispose() {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

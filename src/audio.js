(function (root) {
  'use strict';

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.noiseBuffer = null;
      this.humNodes = null;
    }

    ensureContext() {
      if (this.muted) return null;
      if (typeof window === 'undefined') return null;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    getNoiseBuffer(ctx) {
      if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
        return this.noiseBuffer;
      }
      const len = ctx.sampleRate * 1.2;
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
      return buffer;
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
      if (this.muted) {
        this.stopDiveHum();
      }
    }

    isMuted() {
      return this.muted;
    }

    tone(ctx, freq, startOffset, duration, opts = {}) {
      const now = ctx.currentTime + startOffset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = opts.type || 'sine';
      osc.frequency.setValueAtTime(freq, now);
      if (opts.endFreq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.endFreq), now + duration);
      }

      const peak = opts.volume || 0.12;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + (opts.attack || 0.015));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      if (opts.filterFreq) {
        const filter = ctx.createBiquadFilter();
        filter.type = opts.filterType || 'lowpass';
        filter.frequency.setValueAtTime(opts.filterFreq, now);
        if (opts.q) filter.Q.setValueAtTime(opts.q, now);
        osc.connect(filter);
        filter.connect(gain);
      } else {
        osc.connect(gain);
      }

      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.03);
    }

    noise(ctx, startOffset, duration, opts = {}) {
      const now = ctx.currentTime + startOffset;
      const src = ctx.createBufferSource();
      src.buffer = this.getNoiseBuffer(ctx);

      const filter = ctx.createBiquadFilter();
      filter.type = opts.filterType || 'bandpass';
      filter.frequency.setValueAtTime(opts.freq || 800, now);
      if (opts.endFreq) {
        filter.frequency.exponentialRampToValueAtTime(Math.max(40, opts.endFreq), now + duration);
      }
      filter.Q.setValueAtTime(opts.q || 1.2, now);

      const gain = ctx.createGain();
      const peak = opts.volume || 0.1;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
      src.stop(now + duration + 0.02);
    }

    startDiveHum() {
      this.stopDiveHum();
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;

      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(115, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(240, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.045, now + 0.25);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);

      this.humNodes = { osc, filter, gain };
    }

    updateDiveHum(depth01, speedNorm) {
      if (!this.humNodes || !this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      const d = Math.max(0, Math.min(1, depth01 || 0));
      const s = Math.max(0, Math.min(1, speedNorm || 0));
      // Subtle deeper pitch as water pressure rises, gently fading down as submarine brakes
      const freq = 120 - d * 48 + s * 22;
      const vol = 0.014 + s * 0.042;
      this.humNodes.osc.frequency.setTargetAtTime(freq, now, 0.08);
      this.humNodes.gain.gain.setTargetAtTime(vol, now, 0.08);
    }

    stopDiveHum() {
      if (!this.humNodes) return;
      const { osc, gain } = this.humNodes;
      this.humNodes = null;
      if (this.ctx) {
        const now = this.ctx.currentTime;
        try {
          gain.gain.cancelScheduledValues(now);
          gain.gain.setTargetAtTime(0.0001, now, 0.05);
          osc.stop(now + 0.18);
        } catch (_err) {
          // Already stopped
        }
      }
    }

    playTick(depthProgress, approachProgress) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const p = Math.max(0, Math.min(1, approachProgress !== undefined ? approachProgress : depthProgress || 0));
      // Crisp game-show wheel / counter tick that climbs in pitch & clarity as you near the final number!
      const baseFreq = 360 + Math.pow(p, 1.35) * 520;
      const vol = 0.11 + p * 0.075;

      // Warm resonant body
      this.tone(ctx, baseFreq, 0, 0.065 + p * 0.04, {
        type: 'triangle',
        endFreq: baseFreq * 0.92,
        volume: vol,
        attack: 0.004,
      });

      // Crisp percussive click transient
      this.tone(ctx, baseFreq * 2.1, 0, 0.025, {
        type: 'sine',
        volume: vol * 0.45,
        attack: 0.002,
      });

      // Extra harmonic suspense shimmer during the final slow approach (>65% of journey)
      if (p > 0.65) {
        const extra = (p - 0.65) / 0.35;
        this.tone(ctx, baseFreq * 1.5, 0.012, 0.12 + extra * 0.08, {
          type: 'sine',
          volume: 0.045 + extra * 0.055,
          attack: 0.008,
        });
      }
    }

    playBubble(ctx, offset, baseFreq) {
      this.tone(ctx, baseFreq, offset, 0.11, {
        type: 'sine',
        endFreq: baseFreq * 1.85,
        volume: 0.09,
        attack: 0.01,
      });
    }

    playSonar(ctx, offset, freq) {
      this.tone(ctx, freq, offset, 0.65, { type: 'sine', volume: 0.12, attack: 0.01 });
      this.tone(ctx, freq, offset + 0.24, 0.5, { type: 'sine', volume: 0.05, attack: 0.01 });
    }

    playLayerPass(zoneId) {
      const ctx = this.ensureContext();
      if (!ctx) return;

      switch (zoneId) {
        case 'surface':
          this.noise(ctx, 0, 0.22, { filterType: 'bandpass', freq: 1100, endFreq: 480, volume: 0.065 });
          break;
        case 'coral':
          this.playBubble(ctx, 0, 310);
          this.playBubble(ctx, 0.09, 430);
          break;
        case 'twilight':
          this.tone(ctx, 740, 0, 0.45, { type: 'sine', volume: 0.075, attack: 0.01 });
          break;
        case 'midnight':
          this.tone(ctx, 196, 0, 0.52, { type: 'sine', endFreq: 146.83, volume: 0.09 });
          this.tone(ctx, 659.25, 0.05, 0.36, { type: 'sine', volume: 0.055 });
          break;
        case 'abyss':
          this.tone(ctx, 146.83, 0, 0.55, { type: 'sine', endFreq: 110, volume: 0.1 });
          this.tone(ctx, 587.33, 0.06, 0.38, { type: 'triangle', volume: 0.06 });
          break;
        case 'hadal':
          this.tone(ctx, 110, 0, 0.6, { type: 'sine', endFreq: 82.41, volume: 0.11 });
          this.noise(ctx, 0.04, 0.36, { filterType: 'bandpass', freq: 420, endFreq: 220, volume: 0.06 });
          break;
        case 'crust':
          this.noise(ctx, 0, 0.45, { filterType: 'lowpass', freq: 320, endFreq: 130, volume: 0.13 });
          this.tone(ctx, 92, 0, 0.42, { type: 'sawtooth', endFreq: 68, filterFreq: 260, volume: 0.09 });
          break;
        case 'upper-mantle':
          // Crystalline cavern chimes
          this.tone(ctx, 880, 0, 0.32, { type: 'triangle', volume: 0.075 });
          this.tone(ctx, 1174.66, 0.07, 0.38, { type: 'sine', volume: 0.07 });
          break;
        case 'mantle':
          this.noise(ctx, 0, 0.5, { filterType: 'lowpass', freq: 220, endFreq: 120, volume: 0.12 });
          this.tone(ctx, 82.41, 0, 0.5, { type: 'sawtooth', endFreq: 65, filterFreq: 240, volume: 0.09 });
          break;
        case 'outer-core':
          this.tone(ctx, 164.81, 0, 0.5, { type: 'sawtooth', endFreq: 246.94, filterFreq: 750, volume: 0.085 });
          this.tone(ctx, 493.88, 0.06, 0.38, { type: 'triangle', volume: 0.07 });
          break;
        case 'core':
          this.tone(ctx, 130.81, 0, 0.55, { type: 'sawtooth', endFreq: 196, filterFreq: 650, volume: 0.095 });
          this.tone(ctx, 392, 0.08, 0.42, { type: 'triangle', volume: 0.08 });
          break;
        case 'monkey':
          this.noise(ctx, 0, 0.35, { filterType: 'bandpass', freq: 520, endFreq: 160, volume: 0.14 });
          break;
        default:
          break;
      }
    }

    playZoneReveal(zoneId) {
      const ctx = this.ensureContext();
      if (!ctx) return;

      switch (zoneId) {
        case 'surface':
          this.noise(ctx, 0, 0.28, { filterType: 'bandpass', freq: 1400, endFreq: 420, volume: 0.09 });
          this.tone(ctx, 330, 0.04, 0.18, { type: 'sine', endFreq: 280, volume: 0.09 });
          break;

        case 'coral':
          this.playBubble(ctx, 0, 320);
          this.playBubble(ctx, 0.09, 440);
          this.tone(ctx, 523.25, 0.14, 0.26, { type: 'triangle', volume: 0.1 });
          this.tone(ctx, 659.25, 0.22, 0.3, { type: 'triangle', volume: 0.09 });
          break;

        case 'twilight':
          this.playSonar(ctx, 0, 880);
          this.tone(ctx, 392, 0.12, 0.42, { type: 'sine', volume: 0.08 });
          this.tone(ctx, 493.88, 0.2, 0.44, { type: 'triangle', volume: 0.09 });
          break;

        case 'midnight':
          this.playSonar(ctx, 0, 740);
          [349.23, 440, 523.25].forEach((f, i) => {
            this.tone(ctx, f, 0.1 + i * 0.08, 0.45, { type: 'triangle', volume: 0.09 });
          });
          break;

        case 'abyss':
          this.tone(ctx, 130.81, 0, 0.75, { type: 'sine', endFreq: 98, volume: 0.14 });
          this.playSonar(ctx, 0.05, 659.25);
          [523.25, 659.25, 783.99, 987.77].forEach((f, i) => {
            this.tone(ctx, f, 0.14 + i * 0.08, 0.42, { type: 'triangle', volume: 0.09 });
          });
          break;

        case 'hadal':
          this.tone(ctx, 98, 0, 0.85, { type: 'sine', endFreq: 73.42, volume: 0.15 });
          this.playSonar(ctx, 0.06, 587.33);
          [440, 554.37, 659.25, 880].forEach((f, i) => {
            this.tone(ctx, f, 0.14 + i * 0.08, 0.48, { type: 'triangle', volume: 0.09 });
          });
          break;

        case 'crust':
          this.noise(ctx, 0, 0.55, { filterType: 'lowpass', freq: 280, endFreq: 110, volume: 0.15 });
          [261.63, 329.63, 392.0, 523.25].forEach((f, i) => {
            this.tone(ctx, f, 0.12 + i * 0.075, 0.48, { type: 'triangle', volume: 0.095 });
          });
          break;

        case 'upper-mantle':
          // Sparkling crystal cavern chord!
          [587.33, 739.99, 880, 1174.66, 1479.98].forEach((f, i) => {
            this.tone(ctx, f, 0.06 + i * 0.065, 0.56, { type: 'triangle', volume: 0.09 });
          });
          break;

        case 'mantle':
          this.noise(ctx, 0, 0.65, { filterType: 'lowpass', freq: 240, endFreq: 110, volume: 0.16 });
          this.tone(ctx, 73.42, 0, 0.7, { type: 'sawtooth', endFreq: 55, filterFreq: 260, volume: 0.13 });
          [293.66, 440, 587.33, 739.99].forEach((f, i) => {
            this.tone(ctx, f, 0.16 + i * 0.075, 0.55, { type: 'sawtooth', filterFreq: 1600, volume: 0.08 });
          });
          break;

        case 'outer-core':
          this.noise(ctx, 0, 0.65, { filterType: 'lowpass', freq: 280, endFreq: 95, volume: 0.18 });
          [329.63, 493.88, 659.25, 830.61, 987.77].forEach((f, i) => {
            this.tone(ctx, f, 0.12 + i * 0.07, 0.68, { type: 'sawtooth', filterFreq: 2100, volume: 0.085 });
          });
          break;

        case 'core':
          this.noise(ctx, 0, 0.7, { filterType: 'lowpass', freq: 300, endFreq: 80, volume: 0.2 });
          this.tone(ctx, 65.41, 0, 0.9, { type: 'sine', endFreq: 48, volume: 0.18 });
          [261.63, 392.0, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
            this.tone(ctx, f, 0.12 + i * 0.07, 0.75, {
              type: i < 3 ? 'sawtooth' : 'triangle',
              filterFreq: 2400,
              volume: 0.09,
            });
          });
          break;

        case 'monkey':
          this.noise(ctx, 0, 0.5, { filterType: 'lowpass', freq: 280, endFreq: 70, volume: 0.22 });
          this.tone(ctx, 60, 0, 0.6, { type: 'sine', endFreq: 38, volume: 0.2 });

          [
            [180, 0.12, 0.13],
            [270, 0.24, 0.11],
            [240, 0.34, 0.1],
            [320, 0.44, 0.14],
            [190, 0.58, 0.14],
          ].forEach(([f, off, dur]) => {
            this.tone(ctx, f, off, dur, { type: 'sine', endFreq: f * 0.72, volume: 0.16, attack: 0.005 });
          });

          this.tone(ctx, 340, 0.22, 0.13, { type: 'sawtooth', endFreq: 640, filterFreq: 1200, q: 4, volume: 0.09 });
          this.tone(ctx, 370, 0.38, 0.13, { type: 'sawtooth', endFreq: 720, filterFreq: 1350, q: 4, volume: 0.1 });
          this.tone(ctx, 760, 0.54, 0.16, { type: 'sawtooth', endFreq: 480, filterFreq: 1500, q: 3.5, volume: 0.11 });
          this.tone(ctx, 840, 0.72, 0.22, { type: 'sawtooth', endFreq: 520, filterFreq: 1650, q: 3.5, volume: 0.11 });

          [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
            this.tone(ctx, f, 0.68 + i * 0.08, 0.65, { type: 'triangle', volume: 0.1 });
          });
          break;

        default:
          this.tone(ctx, 440, 0, 0.2, { type: 'sine', volume: 0.08 });
      }
    }

    playDuplicate() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      this.tone(ctx, 310, 0, 0.13, { type: 'square', filterFreq: 900, volume: 0.07 });
      this.tone(ctx, 230, 0.14, 0.18, { type: 'square', filterFreq: 800, volume: 0.07 });
    }

    playError() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      this.tone(ctx, 210, 0, 0.28, { type: 'sawtooth', endFreq: 135, filterFreq: 650, volume: 0.09 });
    }

    playTimerUrgent() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      this.tone(ctx, 740, 0, 0.06, { type: 'sine', volume: 0.05, attack: 0.005 });
    }

    playVictory() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      [392.0, 523.25, 659.25, 783.99].forEach((f, i) => {
        this.tone(ctx, f, i * 0.09, 0.36, { type: 'triangle', volume: 0.09 });
      });
    }

    playMonkeyJump() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      // Playful spring jump + cheeky monkey "uh-uh!"
      this.tone(ctx, 260, 0, 0.24, { type: 'sine', endFreq: 680, volume: 0.13, attack: 0.01 });
      this.tone(ctx, 380, 0.12, 0.13, { type: 'sawtooth', endFreq: 720, filterFreq: 1350, q: 3.5, volume: 0.09 });
      this.tone(ctx, 430, 0.27, 0.15, { type: 'sawtooth', endFreq: 790, filterFreq: 1450, q: 3.5, volume: 0.09 });
    }

    playBigSplash() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      // Big water splash + rising underwater bubbles
      this.noise(ctx, 0, 0.65, { filterType: 'bandpass', freq: 1800, endFreq: 260, q: 0.9, volume: 0.2 });
      this.tone(ctx, 180, 0, 0.28, { type: 'sine', endFreq: 75, volume: 0.14 });
      this.playBubble(ctx, 0.22, 280);
      this.playBubble(ctx, 0.34, 380);
      this.playBubble(ctx, 0.48, 510);
    }

    playSubLaunch() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      // Submarine engine dive whoosh + sonar ping
      this.noise(ctx, 0, 0.7, { filterType: 'lowpass', freq: 520, endFreq: 160, volume: 0.13 });
      this.tone(ctx, 150, 0, 0.65, { type: 'triangle', endFreq: 95, volume: 0.13 });
      this.playSonar(ctx, 0.15, 784);
    }

    playRescueBoard() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      // Joyful monkey hop aboard + cheerful ascending triad
      this.tone(ctx, 392, 0, 0.15, { type: 'triangle', endFreq: 523.25, volume: 0.12 });
      this.tone(ctx, 523.25, 0.12, 0.16, { type: 'triangle', volume: 0.12 });
      this.tone(ctx, 659.25, 0.24, 0.24, { type: 'triangle', volume: 0.13 });
    }

    playAscentWhoosh() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      // Rising bubbles & joyful upward propulsion back to the sunlit surface!
      this.noise(ctx, 0, 1.5, { filterType: 'bandpass', freq: 240, endFreq: 1600, q: 1.0, volume: 0.12 });
      this.tone(ctx, 180, 0, 1.55, { type: 'sine', endFreq: 640, volume: 0.1 });
      [0.15, 0.35, 0.58, 0.82, 1.08, 1.32].forEach((off, i) => {
        this.playBubble(ctx, off, 320 + i * 75);
      });
    }

    playRescueVictoryFanfare() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      // Surface splash burst + bright triumphant victory fanfare + cheeky celebratory monkey cheer!
      this.noise(ctx, 0, 0.5, { filterType: 'bandpass', freq: 1700, endFreq: 420, volume: 0.16 });
      const notes = [
        [523.25, 0.08, 0.16],
        [659.25, 0.22, 0.16],
        [783.99, 0.36, 0.18],
        [1046.5, 0.54, 0.55],
        [783.99, 0.82, 0.18],
        [1046.5, 1.0, 0.75],
      ];
      notes.forEach(([f, off, dur]) => {
        this.tone(ctx, f, off, dur, { type: 'triangle', volume: 0.12 });
        this.tone(ctx, f * 0.5, off, dur, { type: 'sine', volume: 0.08 });
      });
      // Celebratory monkey cheer on deck!
      this.tone(ctx, 420, 0.65, 0.13, { type: 'sawtooth', endFreq: 780, filterFreq: 1450, q: 3.5, volume: 0.08 });
      this.tone(ctx, 460, 0.82, 0.15, { type: 'sawtooth', endFreq: 860, filterFreq: 1550, q: 3.5, volume: 0.09 });
    }

    playDefeatTrombone() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      // Classic cartoon "wah-wah-wah-waaaah" descending sad brass!
      const notes = [
        [311.13, 0.0, 0.32, 302],    // Eb4
        [293.66, 0.34, 0.32, 285],   // D4
        [277.18, 0.68, 0.32, 268],   // Db4
        [261.63, 1.02, 0.88, 232],   // C4 sliding sadly down
      ];
      notes.forEach(([freq, off, dur, endF]) => {
        this.tone(ctx, freq, off, dur, {
          type: 'sawtooth',
          endFreq: endF,
          filterFreq: 880,
          q: 2.2,
          volume: 0.1,
          attack: 0.025,
        });
      });
      // Final dramatic underwater bloop
      this.playBubble(ctx, 1.45, 210);
    }

    playGhostAscend() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      // Gentle cartoon harp/angelic glissando as ghost monkey floats up to heaven!
      [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5].forEach((f, i) => {
        this.tone(ctx, f, i * 0.11, 0.55, { type: 'sine', volume: 0.065, attack: 0.02 });
      });
    }
  }

  const audioInstance = new SoundEngine();

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { SoundEngine, audio: audioInstance };
  }
  root.UmEmUmMilhao = root.UmEmUmMilhao || {};
  root.UmEmUmMilhao.Audio = audioInstance;
})(typeof window !== 'undefined' ? window : globalThis);

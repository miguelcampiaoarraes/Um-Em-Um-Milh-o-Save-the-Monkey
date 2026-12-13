(function (root) {
  'use strict';

  const MAX_BAND = 11; // 12 bands: index 0 (Superfície) .. 11 (Câmara do Macaco)

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  // Progressive suspense deceleration: smooth start, noticeably slower & tenser the closer it gets to the final number!
  function suspenseDecelEase(t) {
    return 1 - Math.pow(1 - clamp(t, 0, 1), 2.6);
  }

  function lerpColor(c1, c2, t) {
    const r = Math.round(lerp(c1[0], c2[0], t));
    const g = Math.round(lerp(c1[1], c2[1], t));
    const b = Math.round(lerp(c1[2], c2[2], t));
    return `rgb(${r}, ${g}, ${b})`;
  }

  // 12 atmospheric palettes smoothly transitioning across the entire planet
  const COLOR_STOPS = [
    { p: 0 / MAX_BAND, top: [15, 138, 178], bot: [10, 92, 138] },     // 0: Superfície
    { p: 1 / MAX_BAND, top: [11, 102, 152], bot: [8, 62, 114] },      // 1: Corais
    { p: 2 / MAX_BAND, top: [9, 54, 108], bot: [7, 29, 72] },         // 2: Crepuscular
    { p: 3 / MAX_BAND, top: [7, 26, 66], bot: [5, 14, 42] },          // 3: Meia-Noite
    { p: 4 / MAX_BAND, top: [6, 13, 38], bot: [3, 6, 22] },           // 4: Fossa Abissal
    { p: 5 / MAX_BAND, top: [9, 7, 26], bot: [16, 8, 30] },           // 5: Zona Hadal
    { p: 6 / MAX_BAND, top: [26, 17, 16], bot: [44, 24, 18] },        // 6: Crosta Terrestre
    { p: 7 / MAX_BAND, top: [34, 14, 48], bot: [58, 18, 66] },        // 7: Cavernas de Cristal
    { p: 8 / MAX_BAND, top: [52, 12, 18], bot: [128, 30, 14] },       // 8: Manto de Magma
    { p: 9 / MAX_BAND, top: [92, 26, 10], bot: [176, 74, 10] },       // 9: Núcleo Externo
    { p: 10 / MAX_BAND, top: [112, 38, 8], bot: [212, 118, 12] },     // 10: Núcleo Interno
    { p: 11 / MAX_BAND, top: [10, 58, 38], bot: [20, 100, 58] },      // 11: Câmara do Macaco
  ];

  function samplePalette(p) {
    const cp = clamp(p, 0, 1);
    for (let i = 0; i < COLOR_STOPS.length - 1; i++) {
      const a = COLOR_STOPS[i];
      const b = COLOR_STOPS[i + 1];
      if (cp >= a.p && cp <= b.p) {
        const local = (cp - a.p) / (b.p - a.p || 1);
        return {
          top: lerpColor(a.top, b.top, local),
          bot: lerpColor(a.bot, b.bot, local),
        };
      }
    }
    const last = COLOR_STOPS[COLOR_STOPS.length - 1];
    return {
      top: `rgb(${last.top.join(',')})`,
      bot: `rgb(${last.bot.join(',')})`,
    };
  }

  const BAND_INDEX_BY_ZONE = {
    surface: 0,
    coral: 1,
    twilight: 2,
    midnight: 3,
    abyss: 4,
    hadal: 5,
    crust: 6,
    'upper-mantle': 7,
    mantle: 8,
    'outer-core': 9,
    core: 10,
    monkey: 11,
  };

  const DURATION_BY_ZONE = {
    surface: 2000,
    coral: 3200,
    twilight: 4400,
    midnight: 5500,
    abyss: 6600,
    hadal: 7700,
    crust: 8800,
    'upper-mantle': 9900,
    mantle: 11000,
    'outer-core': 12200,
    core: 13500,
    monkey: 15000,
  };

  const RARE_CAMEOS = ['capybara', 'scubacat', 'penguin', 'ufo'];

  class DiveRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.width = window.innerWidth || 1280;
      this.height = window.innerHeight || 800;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      this.sceneMode = 'menu';

      // Depth camera: 0.0 = Superfície (band 0) .. 1.0 = Câmara Secreta do Macaco (band 11)
      this.currentDepth = 0;
      this.startDepth = 0;
      this.targetDepth = 0;
      this.diveStartTime = 0;
      this.diveDuration = 0;
      this.isDiving = false;
      this.activeZoneId = 'surface';
      this.monkeyActive = false;
      this.lastCrossedBand = 0;
      this.diveTilt = 0;
      this.currentSpeedNorm = 0;
      this.activeCameo = 'capybara';

      this.shakeUntil = 0;
      this.shakeIntensity = 0;
      this.rings = [];
      this.particles = [];
      this.wakeBubbles = [];
      this.confetti = [];
      this.splashDrops = [];
      this.introState = null;
      this.victoryState = null;
      this.defeatState = null;
      this.fireworks = [];
      this.time = 0;
      this.lastFrame = performance.now();
      this.rafId = null;

      this.onDiveProgress = null;
      this.onLayerCross = null;
      this.pendingArrival = null;

      this._initAmbientParticles();
      this.resize();
      this._boundResize = () => this.resize();
      window.addEventListener('resize', this._boundResize);
      this.start();
    }

    _initAmbientParticles() {
      this.particles = [];
      for (let i = 0; i < 74; i++) {
        this.particles.push({
          x: Math.random(),
          y: Math.random(),
          r: 1.2 + Math.random() * 3.2,
          speed: 0.016 + Math.random() * 0.065,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.22 + Math.random() * 0.55,
        });
      }
    }

    setSceneMode(mode) {
      this.sceneMode = mode;
      if (mode !== 'intro') {
        this.introState = null;
      }
      if (mode !== 'victory') {
        this.victoryState = null;
        this.fireworks = [];
      }
      if (mode !== 'defeat') {
        this.defeatState = null;
      }
      if (mode !== 'intro' && mode !== 'victory') {
        this.splashDrops = [];
      }
      if (mode === 'menu') {
        this.resetToSurface();
      } else if (mode === 'setup') {
        this.isDiving = false;
        this.monkeyActive = false;
        this.currentDepth = 0.055;
        this.targetDepth = 0.055;
      }
    }

    startVictoryCutscene(callbacks = {}) {
      this.isDiving = false;
      this.pendingArrival = null;
      this.sceneMode = 'victory';
      this.splashDrops = [];
      this.confetti = [];
      this.fireworks = [];
      this.rings = [];
      this.victoryState = {
        startTime: performance.now(),
        duration: 6800,
        firedBoard: false,
        firedAscend: false,
        firedSurface: false,
        lastFireworkMs: 0,
        onCue: callbacks.onCue || null,
        onComplete: callbacks.onComplete || null,
      };
    }

    skipVictoryCutscene(runComplete = true) {
      if (!this.victoryState) return;
      const done = this.victoryState.onComplete;
      this.victoryState = null;
      this.splashDrops = [];
      this.fireworks = [];
      if (runComplete && done) done();
    }

    startDefeatCutscene(callbacks = {}) {
      this.isDiving = false;
      this.pendingArrival = null;
      this.sceneMode = 'defeat';
      this.splashDrops = [];
      this.confetti = [];
      this.fireworks = [];
      this.rings = [];
      this.defeatState = {
        startTime: performance.now(),
        firedCollapse: false,
        firedGhost: false,
        onCue: callbacks.onCue || null,
        onComplete: callbacks.onComplete || null,
      };
    }

    skipDefeatCutscene(runComplete = true) {
      if (!this.defeatState) return;
      const done = this.defeatState.onComplete;
      this.defeatState = null;
      if (runComplete && done) done();
    }

    _spawnFirework(x, y) {
      const colors = ['#FFD166', '#FB7185', '#38BDF8', '#4ADE80', '#C084FC', '#FFFFFF'];
      const color = colors[Math.floor(Math.random() * colors.length)];
      for (let i = 0; i < 22; i++) {
        const ang = (Math.PI * 2 * i) / 22 + (Math.random() - 0.5) * 0.14;
        const speed = 70 + Math.random() * 140;
        this.fireworks.push({
          x,
          y,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed,
          r: 2 + Math.random() * 2.5,
          color,
          life: 1,
        });
      }
    }

    startIntroCutscene(callbacks = {}) {
      this.resetToSurface();
      this.sceneMode = 'intro';
      this.splashDrops = [];
      this.introState = {
        startTime: performance.now(),
        duration: 4800,
        firedJump: false,
        firedSplash: false,
        firedLaunch: false,
        onCue: callbacks.onCue || null,
        onComplete: callbacks.onComplete || null,
      };
    }

    skipIntroCutscene() {
      if (!this.introState) return;
      const done = this.introState.onComplete;
      this.introState = null;
      this.splashDrops = [];
      this.setSceneMode('setup');
      if (done) done();
    }

    _spawnWaterSplash(x, y) {
      this.splashDrops = [];
      for (let i = 0; i < 30; i++) {
        const angle = -Math.PI * (0.14 + Math.random() * 0.72);
        const speed = 130 + Math.random() * 240;
        this.splashDrops.push({
          x: x + (Math.random() - 0.5) * 28,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          r: 2.5 + Math.random() * 4.5,
          life: 1,
        });
      }
      this.rings.push({
        x,
        y,
        radius: 10,
        maxRadius: 160,
        alpha: 0.85,
        color: '#E0F2FE',
      });
    }

    resize() {
      if (!this.canvas) return;
      this.width = Math.max(320, window.innerWidth || 1280);
      this.height = Math.max(480, window.innerHeight || 800);
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    start() {
      if (this.rafId) return;
      this.lastFrame = performance.now();
      const loop = (now) => {
        const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
        this.lastFrame = now;
        this.update(dt, now);
        this.draw(now);
        this.rafId = requestAnimationFrame(loop);
      };
      this.rafId = requestAnimationFrame(loop);
    }

    resetToSurface() {
      this.currentDepth = 0;
      this.startDepth = 0;
      this.targetDepth = 0;
      this.isDiving = false;
      this.activeZoneId = 'surface';
      this.monkeyActive = false;
      this.lastCrossedBand = 0;
      this.diveTilt = 0;
      this.currentSpeedNorm = 0;
      this.pendingArrival = null;
      this.onDiveProgress = null;
      this.onLayerCross = null;
      this.rings = [];
      this.wakeBubbles = [];
      this.confetti = [];
    }

    getStageCenter() {
      const cx = this.width * 0.5;
      const cy = Math.max(126, Math.min(206, this.height * 0.235));
      return { cx, cy };
    }

    getBandHeight() {
      return Math.max(820, Math.round(this.height * 1.15));
    }

    mapTargetToBandCoord(depthProgress, zoneId) {
      if (zoneId === 'monkey') return 1;
      if (zoneId in BAND_INDEX_BY_ZONE) {
        const base = BAND_INDEX_BY_ZONE[zoneId] / MAX_BAND;
        const nudge = clamp((depthProgress || 0) * 0.02, 0, 0.02);
        return clamp(base + nudge, 0.008, 0.96);
      }
      return clamp(depthProgress || 0, 0.008, 1);
    }

    diveTo(targetProgress, zoneId, callbacks = {}) {
      const target = this.mapTargetToBandCoord(targetProgress, zoneId);
      this.startDepth = 0;
      this.currentDepth = 0;
      this.targetDepth = target;
      this.activeZoneId = zoneId;
      this.monkeyActive = false;
      this.lastCrossedBand = 0;
      this.diveStartTime = performance.now();
      this.activeCameo = RARE_CAMEOS[Math.floor(Math.random() * RARE_CAMEOS.length)];
      this.diveDuration = DURATION_BY_ZONE[zoneId] || 6000;

      this.isDiving = true;
      this.onDiveProgress = callbacks.onProgress || null;
      this.onLayerCross = callbacks.onLayerCross || null;
      this.pendingArrival = callbacks.onArrive || null;
      this.confetti = [];
      this.wakeBubbles = [];
    }

    finishNow() {
      if (!this.isDiving) return;
      this.isDiving = false;
      this.currentDepth = this.targetDepth;
      this.currentSpeedNorm = 0;
      this._triggerArrivalEffects();
      if (this.pendingArrival) {
        const cb = this.pendingArrival;
        this.pendingArrival = null;
        cb();
      }
    }

    _triggerArrivalEffects() {
      const z = this.activeZoneId;
      if (z === 'mantle' || z === 'crust' || z === 'upper-mantle') {
        this.triggerShake(5, 360);
        this.spawnRing(z === 'upper-mantle' ? '#E879F9' : '#FB923C');
      } else if (z === 'outer-core' || z === 'core') {
        this.triggerShake(8, 520);
        this.spawnRing('#F5B700');
        this.spawnRing('#FFF3B0', this.width * 0.5);
      } else if (z === 'monkey') {
        this.monkeyActive = true;
        this.triggerShake(10, 560);
        this.spawnRing('#FFD166', this.width * 0.54);
        this.spawnMonkeyCelebration();
      } else if (z === 'midnight' || z === 'abyss' || z === 'hadal') {
        this.spawnRing('#A78BFA', 360);
      } else {
        this.spawnRing('#BAE6FD', 240);
      }
    }

    triggerShake(intensity, durationMs) {
      this.shakeIntensity = intensity;
      this.shakeUntil = performance.now() + durationMs;
    }

    spawnRing(color, maxRadius) {
      const { cx, cy } = this.getStageCenter();
      this.rings.push({
        x: cx,
        y: cy,
        radius: 16,
        maxRadius: maxRadius || Math.min(this.width, this.height) * 0.56,
        alpha: 0.78,
        color: color || '#F5B700',
      });
    }

    spawnMonkeyCelebration() {
      const { cx, cy } = this.getStageCenter();
      this.confetti = [];
      const colors = ['#FFD166', '#2EC4B6', '#F5B700', '#FF9F1C', '#F7F4EB', '#4ADE80'];
      for (let i = 0; i < 68; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 90 + Math.random() * 290;
        this.confetti.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 90,
          size: 4 + Math.random() * 6,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 9,
          color: colors[i % colors.length],
          isBanana: i % 5 === 0,
          life: 1,
        });
      }
    }

    update(dt, now) {
      this.time += dt;
      const prevDepth = this.currentDepth;

      // Update Defeat Cutscene (Cartoon flop -> adorable Ghost Monkey with halo ascends!)
      if (this.sceneMode === 'defeat' && this.defeatState) {
        const dtState = this.defeatState;
        const elapsed = now - dtState.startTime;

        if (!dtState.firedCollapse && elapsed >= 60) {
          dtState.firedCollapse = true;
          if (dtState.onCue) dtState.onCue('collapse');
        }
        if (!dtState.firedGhost && elapsed >= 1700) {
          dtState.firedGhost = true;
          if (dtState.onCue) dtState.onCue('ghost');
        }

        for (const p of this.particles) {
          p.y -= p.speed * dt * 0.7;
          if (p.y < -0.05) {
            p.y = 1.05;
            p.x = Math.random();
          }
        }

        // Stay in defeat scene peacefully until the player chooses the next theme!
        return;
      }

      // Update Victory Cutscene (Rescue Monkey -> Rocket up to Surface -> Surface Celebration!)
      if (this.sceneMode === 'victory' && this.victoryState) {
        const vt = this.victoryState;
        const elapsed = now - vt.startTime;

        if (!vt.firedBoard && elapsed >= 60) {
          vt.firedBoard = true;
          if (vt.onCue) vt.onCue('board');
        }
        if (!vt.firedAscend && elapsed >= 1300) {
          vt.firedAscend = true;
          if (vt.onCue) vt.onCue('ascend');
        }
        if (!vt.firedSurface && elapsed >= 3450) {
          vt.firedSurface = true;
          this._spawnWaterSplash(this.width * 0.5, this.height * 0.54);
          this.triggerShake(5, 260);
          this.spawnMonkeyCelebration();
          this._spawnFirework(this.width * 0.28, this.height * 0.22);
          this._spawnFirework(this.width * 0.72, this.height * 0.2);
          vt.lastFireworkMs = elapsed;
          if (vt.onCue) vt.onCue('surface');
        }

        // Extra celebratory fireworks bursts while celebrating on the surface!
        if (elapsed > 3700 && elapsed < 6200 && elapsed - vt.lastFireworkMs >= 750) {
          vt.lastFireworkMs = elapsed;
          const fx = this.width * (0.2 + Math.random() * 0.6);
          const fy = this.height * (0.14 + Math.random() * 0.22);
          this._spawnFirework(fx, fy);
        }

        // Splash droplets
        for (let i = this.splashDrops.length - 1; i >= 0; i--) {
          const drop = this.splashDrops[i];
          drop.x += drop.vx * dt;
          drop.y += drop.vy * dt;
          drop.vy += 520 * dt;
          drop.life -= dt * 0.85;
          if (drop.life <= 0) this.splashDrops.splice(i, 1);
        }

        // Fireworks
        for (let i = this.fireworks.length - 1; i >= 0; i--) {
          const fw = this.fireworks[i];
          fw.x += fw.vx * dt;
          fw.y += fw.vy * dt;
          fw.vy += 120 * dt;
          fw.life -= dt * 0.9;
          if (fw.life <= 0) this.fireworks.splice(i, 1);
        }

        // Confetti & bananas
        for (let i = this.confetti.length - 1; i >= 0; i--) {
          const c = this.confetti[i];
          c.x += c.vx * dt;
          c.y += c.vy * dt;
          c.vy += 150 * dt;
          c.rot += c.vrot * dt;
          c.life -= dt * 0.24;
          if (c.life <= 0) this.confetti.splice(i, 1);
        }

        // Rings
        for (let i = this.rings.length - 1; i >= 0; i--) {
          const ring = this.rings[i];
          ring.radius += dt * 280;
          ring.alpha -= dt * 1.05;
          if (ring.alpha <= 0 || ring.radius >= ring.maxRadius) this.rings.splice(i, 1);
        }

        // Ambient particles rush downward during fast upward ascent!
        const ascending = elapsed >= 1300 && elapsed < 3450;
        for (const p of this.particles) {
          p.y += (ascending ? 0.95 : -p.speed) * dt;
          if (p.y > 1.06) {
            p.y = -0.05;
            p.x = Math.random();
          } else if (p.y < -0.06) {
            p.y = 1.05;
            p.x = Math.random();
          }
        }

        if (elapsed >= vt.duration) {
          const done = vt.onComplete;
          this.victoryState = null;
          this.splashDrops = [];
          this.fireworks = [];
          if (done) done();
        }
        return;
      }

      // Update Intro Cutscene (Monkey jumps into the sea -> splashes & sinks -> submarine launches to rescue!)
      if (this.sceneMode === 'intro' && this.introState) {
        const st = this.introState;
        const elapsed = now - st.startTime;

        if (!st.firedJump && elapsed >= 60) {
          st.firedJump = true;
          if (st.onCue) st.onCue('jump');
        }
        if (!st.firedSplash && elapsed >= 1220) {
          st.firedSplash = true;
          this._spawnWaterSplash(this.width * 0.5 + 36, this.height * 0.42);
          this.triggerShake(4, 240);
          if (st.onCue) st.onCue('splash');
        }
        if (!st.firedLaunch && elapsed >= 3000) {
          st.firedLaunch = true;
          if (st.onCue) st.onCue('launch');
        }

        // Update splash droplets
        for (let i = this.splashDrops.length - 1; i >= 0; i--) {
          const drop = this.splashDrops[i];
          drop.x += drop.vx * dt;
          drop.y += drop.vy * dt;
          drop.vy += 520 * dt;
          drop.life -= dt * 0.85;
          if (drop.life <= 0) this.splashDrops.splice(i, 1);
        }

        // Expanding rings during splash
        for (let i = this.rings.length - 1; i >= 0; i--) {
          const ring = this.rings[i];
          ring.radius += dt * 260;
          ring.alpha -= dt * 1.1;
          if (ring.alpha <= 0 || ring.radius >= ring.maxRadius) this.rings.splice(i, 1);
        }

        // Ambient bubbles drift up
        for (const p of this.particles) {
          p.y -= p.speed * dt * (elapsed > 3000 ? 3.5 : 1.0);
          if (p.y < -0.05) {
            p.y = 1.05;
            p.x = Math.random();
          }
        }

        if (elapsed >= st.duration) {
          const done = st.onComplete;
          this.introState = null;
          this.splashDrops = [];
          this.setSceneMode('setup');
          if (done) done();
        }
        return;
      }

      if (this.isDiving) {
        const elapsed = now - this.diveStartTime;
        const t = clamp(elapsed / this.diveDuration, 0, 1);
        const eased = suspenseDecelEase(t);
        this.currentDepth = lerp(this.startDepth, this.targetDepth, eased);
        this.currentSpeedNorm = clamp(Math.pow(1 - t, 1.5), 0, 1);

        const currentBand = Math.min(MAX_BAND, Math.floor(this.currentDepth * MAX_BAND + 0.34));
        if (currentBand > this.lastCrossedBand) {
          for (let b = this.lastCrossedBand + 1; b <= currentBand; b++) {
            this.lastCrossedBand = b;
            if (b === 6) this.triggerShake(3.5, 260); // Breaching crust!
            if (b === 8) this.triggerShake(4, 280);   // Entering magma!
            if (b === 10) this.triggerShake(5, 320);  // Entering inner core!
            if (this.onLayerCross) {
              this.onLayerCross(b);
            }
          }
        }

        if (this.onDiveProgress) {
          this.onDiveProgress(eased, this.currentDepth, t, this.currentSpeedNorm);
        }

        const bubbleRate = 8 + this.currentSpeedNorm * 28;
        if (Math.random() < dt * bubbleRate) {
          const { cx, cy } = this.getStageCenter();
          this.wakeBubbles.push({
            x: cx + (Math.random() - 0.5) * 18,
            y: cy - 22,
            r: 1.8 + Math.random() * 4.0,
            vy: -(45 + this.currentSpeedNorm * 115 + Math.random() * 40),
            vx: (Math.random() - 0.5) * 24,
            alpha: 0.7,
          });
        }

        if (t >= 1) {
          this.isDiving = false;
          this.currentDepth = this.targetDepth;
          this.currentSpeedNorm = 0;
          this._triggerArrivalEffects();
          if (this.pendingArrival) {
            const cb = this.pendingArrival;
            this.pendingArrival = null;
            cb();
          }
        }
      } else {
        this.currentSpeedNorm = 0;
      }

      const targetTilt = this.isDiving ? 0.04 + this.currentSpeedNorm * 0.16 : 0;
      this.diveTilt = lerp(this.diveTilt, targetTilt, Math.min(1, dt * 6));

      const depthDelta = Math.max(0, this.currentDepth - prevDepth);
      const cameraScrollNorm = depthDelta * MAX_BAND * (this.getBandHeight() / Math.max(1, this.height));
      for (const p of this.particles) {
        p.y -= p.speed * dt + cameraScrollNorm * 0.7;
        if (p.y < -0.06) {
          p.y += 1.12;
          p.x = Math.random();
        }
      }

      for (let i = this.wakeBubbles.length - 1; i >= 0; i--) {
        const b = this.wakeBubbles[i];
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.alpha -= dt * 0.85;
        if (b.alpha <= 0 || b.y < -20) {
          this.wakeBubbles.splice(i, 1);
        }
      }

      for (let i = this.rings.length - 1; i >= 0; i--) {
        const ring = this.rings[i];
        ring.radius += dt * 390;
        ring.alpha -= dt * 1.1;
        if (ring.alpha <= 0 || ring.radius >= ring.maxRadius) {
          this.rings.splice(i, 1);
        }
      }

      for (let i = this.confetti.length - 1; i >= 0; i--) {
        const c = this.confetti[i];
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.vy += 190 * dt;
        c.rot += c.vrot * dt;
        c.life -= dt * 0.28;
        if (c.life <= 0) {
          this.confetti.splice(i, 1);
        }
      }
    }

    draw(now) {
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;
      const d = this.currentDepth;
      const { cx, cy } = this.getStageCenter();
      const bandH = this.getBandHeight();
      const cameraY = d * MAX_BAND * bandH;
      const bandScreenY = (bandIndex) => bandIndex * bandH - cameraY + cy;

      ctx.save();

      if (now < this.shakeUntil) {
        const remaining = (this.shakeUntil - now) / 500;
        const mag = this.shakeIntensity * clamp(remaining, 0.15, 1);
        ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
      }

      // Dedicated full-screen Intro & Victory Cutscene renderers
      if (this.sceneMode === 'intro' && this.introState) {
        this._drawIntroCutscene(ctx, w, h, now);
        ctx.restore();
        return;
      }
      if (this.sceneMode === 'victory' && this.victoryState) {
        this._drawVictoryCutscene(ctx, w, h, now);
        ctx.restore();
        return;
      }
      if (this.sceneMode === 'defeat' && this.defeatState) {
        this._drawDefeatCutscene(ctx, w, h, now);
        ctx.restore();
        return;
      }

      // 1. Continuous 12-layer gradient backdrop
      const pal = samplePalette(d);
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, pal.top);
      grad.addColorStop(1, pal.bot);
      ctx.fillStyle = grad;
      ctx.fillRect(-24, -24, w + 48, h + 48);

      const vig = ctx.createRadialGradient(w * 0.5, h * 0.45, Math.min(w, h) * 0.22, w * 0.5, h * 0.5, Math.max(w, h) * 0.85);
      vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vig.addColorStop(1, 'rgba(2, 8, 23, 0.34)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);

      // 2. ALL 12 EXPANSIVE PLANETARY BIOMES
      const visible = (y) => y > -bandH && y < h + bandH;

      const y0 = bandScreenY(0);
      if (visible(y0)) this._drawBandSurface(ctx, w, h, y0 - cy, bandH);

      const y1 = bandScreenY(1);
      if (visible(y1)) this._drawBandCoral(ctx, w, h, y1, bandH);

      const y2 = bandScreenY(2);
      if (visible(y2)) this._drawBandTwilight(ctx, w, h, y2, bandH);

      const y3 = bandScreenY(3);
      if (visible(y3)) this._drawBandMidnight(ctx, w, h, y3, bandH);

      const y4 = bandScreenY(4);
      if (visible(y4)) this._drawBandAbyss(ctx, w, h, y4, bandH);

      const y5 = bandScreenY(5);
      if (visible(y5)) this._drawBandHadal(ctx, w, h, y5, bandH);

      const yCrustBorder = bandScreenY(5.52);
      if (yCrustBorder > -260 && yCrustBorder < h + 260) {
        this._drawOceanFloorCrust(ctx, w, yCrustBorder);
      }

      const y6 = bandScreenY(6);
      if (visible(y6)) this._drawBandCrust(ctx, w, h, y6, bandH);

      const y7 = bandScreenY(7);
      if (visible(y7)) this._drawBandCrystalCaverns(ctx, w, h, y7, bandH);

      const y8 = bandScreenY(8);
      if (visible(y8)) this._drawBandMagma(ctx, w, h, y8, bandH);

      const y9 = bandScreenY(9);
      if (visible(y9)) this._drawBandOuterCore(ctx, w, h, cx, y9, bandH);

      const y10 = bandScreenY(10);
      if (visible(y10)) this._drawBandEarthCore(ctx, w, h, cx, y10, bandH);

      const y11 = bandScreenY(11);
      if (visible(y11)) this._drawBandSecretMonkey(ctx, w, h, cx, y11);

      // 3. Ambient particles
      this._drawParticles(ctx, w, h, d);

      // 4. Submarine wake bubbles
      for (const b of this.wakeBubbles) {
        ctx.save();
        ctx.strokeStyle = d > 6 / MAX_BAND ? `rgba(255, 224, 130, ${b.alpha})` : `rgba(255, 255, 255, ${b.alpha})`;
        ctx.fillStyle = d > 6 / MAX_BAND ? `rgba(255, 209, 102, ${b.alpha * 0.25})` : `rgba(255, 255, 255, ${b.alpha * 0.18})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // 5. Impact / sonar rings
      for (const ring of this.rings) {
        ctx.save();
        ctx.strokeStyle = ring.color;
        ctx.globalAlpha = clamp(ring.alpha, 0, 1);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 6. Yellow Submarine Probe (shown in gameplay AND calmly hovering in setup!)
      if (this.sceneMode === 'game' || this.sceneMode === 'setup') {
        const monkeyOffset = this.monkeyActive ? -Math.min(180, w * 0.22) : 0;
        const probeX = cx + monkeyOffset;
        const baseY = this.sceneMode === 'setup' ? Math.max(96, h * 0.14) : cy;
        const diveDropOffset = this.isDiving ? 6 + this.currentSpeedNorm * 14 : 0;
        const probeY = baseY + diveDropOffset + Math.sin(this.time * (this.isDiving ? 3.5 : 2.3)) * 5;
        this._drawProbe(ctx, probeX, probeY, d, this.isDiving, this.diveTilt, this.currentSpeedNorm);
      }

      // On the clean Title Screen, show our little monkey waving happily on a wooden raft near the top waves!
      if (this.sceneMode === 'menu') {
        const raftX = cx;
        const raftY = Math.max(96, h * 0.15) + Math.sin(this.time * 2.1) * 5;
        this._drawMenuMonkeyRaft(ctx, raftX, raftY);
      }

      // 7. Confetti & golden bananas
      for (const c of this.confetti) {
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        ctx.globalAlpha = clamp(c.life, 0, 1);
        if (c.isBanana) {
          this._drawMiniBanana(ctx, 0, 0, 1.15);
        } else {
          ctx.fillStyle = c.color;
          ctx.fillRect(-c.size / 2, -c.size / 3, c.size, c.size * 0.65);
        }
        ctx.restore();
      }

      ctx.restore();
    }

    // BAND 0: SUPERFÍCIE
    _drawBandSurface(ctx, w, h, topY, bandH) {
      ctx.save();
      ctx.translate(0, topY);

      for (let i = 0; i < 5; i++) {
        const bx = w * (0.08 + i * 0.21) + Math.sin(this.time * 0.5 + i) * 24;
        const beamGrad = ctx.createLinearGradient(bx, 0, bx + 95, bandH * 0.72);
        beamGrad.addColorStop(0, 'rgba(224, 247, 255, 0.2)');
        beamGrad.addColorStop(1, 'rgba(224, 247, 255, 0)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(bx - 22, 0);
        ctx.lineTo(bx + 36, 0);
        ctx.lineTo(bx + 170, bandH * 0.72);
        ctx.lineTo(bx + 24, bandH * 0.72);
        ctx.closePath();
        ctx.fill();
      }

      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.beginPath();
      ctx.moveTo(0, -40);
      for (let x = 0; x <= w; x += 28) {
        const y = 26 + Math.sin(x * 0.012 + this.time * 1.9) * 6 + Math.cos(x * 0.007 - this.time * 1.1) * 4;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, -40);
      ctx.closePath();
      ctx.fill();

      const duckX = Math.max(230, w * 0.24);
      const duckY = 26 + Math.sin(duckX * 0.012 + this.time * 1.9) * 6;
      this._drawRubberDuck(ctx, duckX, duckY - 4);

      if (this.activeCameo === 'capybara' && w >= 680) {
        const capX = w * 0.78;
        const capY = 30 + Math.sin(capX * 0.012 + this.time * 1.9) * 6;
        this._drawCapybaraFloat(ctx, capX, capY);
      }

      if (w >= 640) {
        const divX = w * 0.8 + Math.sin(this.time * 0.8) * 14;
        const divY = bandH * 0.44 + Math.cos(this.time * 1.3) * 8;
        this._drawTinyDiver(ctx, divX, divY);
      }

      ctx.restore();
    }

    // BAND 1: ZONA DOS CORAIS
    _drawBandCoral(ctx, w, h, centerY, bandH) {
      ctx.save();

      ctx.fillStyle = 'rgba(6, 40, 78, 0.52)';
      ctx.beginPath();
      ctx.moveTo(0, centerY + bandH * 0.34);
      ctx.quadraticCurveTo(120, centerY + 30, 50, centerY - 120);
      ctx.quadraticCurveTo(165, centerY + 20, 210, centerY + bandH * 0.34);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(w, centerY + bandH * 0.36);
      ctx.quadraticCurveTo(w - 135, centerY + 20, w - 52, centerY - 135);
      ctx.quadraticCurveTo(w - 175, centerY + 30, w - 220, centerY + bandH * 0.36);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(45, 212, 191, 0.48)';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        const kx = 24 + i * 24;
        const sway = Math.sin(this.time * 2 + i) * 12;
        ctx.beginPath();
        ctx.moveTo(kx, centerY + bandH * 0.32);
        ctx.quadraticCurveTo(kx + sway, centerY + 60, kx + sway * 0.6, centerY - 60);
        ctx.stroke();
      }

      const tx = ((this.time * 24 + w * 0.12) % (w + 180)) - 90;
      const ty = centerY - bandH * 0.22 + Math.sin(this.time * 1.4) * 14;
      this._drawSeaTurtle(ctx, tx, ty);

      ctx.fillStyle = 'rgba(186, 230, 253, 0.45)';
      for (let i = 0; i < 10; i++) {
        const dir = i % 2 === 0 ? 1 : -1;
        const fx = ((this.time * (26 + i * 5) * dir + i * 155) % (w + 100) + (w + 100)) % (w + 100) - 50;
        const fy = centerY - bandH * 0.28 + (i % 6) * 95 + Math.sin(this.time * 2.4 + i) * 8;
        ctx.save();
        ctx.translate(fx, fy);
        ctx.scale(dir, 1);
        ctx.beginPath();
        ctx.ellipse(0, 0, 12, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-10, 0);
        ctx.lineTo(-18, -5.5);
        ctx.lineTo(-18, 5.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      if (w >= 640) this._drawTreasureChest(ctx, 84, centerY + bandH * 0.14);
      if (w >= 680) this._drawUnderwaterPineapple(ctx, w - 185, centerY + bandH * 0.16);

      if (this.activeCameo === 'penguin' && w >= 640) {
        const px = w - (((this.time * 52) % (w + 140)) - 70);
        const py = centerY + bandH * 0.02 + Math.sin(this.time * 4) * 10;
        this._drawCoolPenguin(ctx, px, py);
      }

      this._drawZoneWatermark(ctx, 26, centerY - bandH * 0.36, 'ZONA DOS CORAIS · 50–200 m', 'rgba(186, 230, 253, 0.38)');
      ctx.restore();
    }

    // BAND 2: ZONA CREPUSCULAR
    _drawBandTwilight(ctx, w, h, centerY, bandH) {
      ctx.save();

      const wx = ((this.time * 20 + w * 0.25) % (w + 400)) - 200;
      const wy = centerY - bandH * 0.2 + Math.sin(this.time * 0.8) * 14;
      ctx.save();
      ctx.translate(wx, wy);
      ctx.fillStyle = 'rgba(14, 38, 86, 0.62)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 92, 28, -0.04, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-80, 2);
      ctx.lineTo(-124, -20);
      ctx.lineTo(-110, 2);
      ctx.lineTo(-126, 22);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(16, 24, 24, 8, 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(186, 230, 253, 0.55)';
      ctx.beginPath();
      ctx.arc(62, -4, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const mx = w - (((this.time * 28 + 120) % (w + 260)) - 130);
      const my = centerY + bandH * 0.22 + Math.sin(this.time * 1.6) * 12;
      this._drawMantaRay(ctx, mx, my);

      const jellies = [
        [w * 0.13, centerY - bandH * 0.08, 1.15],
        [w * 0.82, centerY - bandH * 0.14, 1.2],
        [w * 0.18, centerY + bandH * 0.2, 0.9],
      ];
      for (let i = 0; i < jellies.length; i++) {
        const [jx, jyBase, sc] = jellies[i];
        const jy = jyBase + Math.sin(this.time * 1.5 + i * 1.6) * 14;
        ctx.save();
        ctx.translate(jx, jy);
        ctx.scale(sc, sc);
        ctx.fillStyle = 'rgba(147, 197, 253, 0.34)';
        ctx.beginPath();
        ctx.arc(0, 0, 18, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(147, 197, 253, 0.42)';
        ctx.lineWidth = 1.6;
        for (let t = -2; t <= 2; t++) {
          ctx.beginPath();
          ctx.moveTo(t * 5.5, 0);
          ctx.quadraticCurveTo(t * 5.5 + Math.sin(this.time * 2.5 + t) * 6, 18, t * 4.5, 36);
          ctx.stroke();
        }
        ctx.restore();
      }

      if (w >= 640) this._drawMessageBottle(ctx, w * 0.14, centerY + bandH * 0.04 + Math.sin(this.time * 1.8) * 9);
      if (this.activeCameo === 'scubacat' && w >= 680) {
        this._drawScubaCat(ctx, w * 0.8 + Math.sin(this.time * 0.9) * 14, centerY + bandH * 0.03 + Math.cos(this.time * 1.5) * 10);
      }

      this._drawZoneWatermark(ctx, 26, centerY - bandH * 0.36, 'ZONA CREPUSCULAR · 200–1.000 m', 'rgba(147, 197, 253, 0.38)');
      ctx.restore();
    }

    // BAND 3: ZONA DA MEIA-NOITE — Cachalote & Naufrágio Pirata!
    _drawBandMidnight(ctx, w, h, centerY, bandH) {
      ctx.save();

      // WILDLIFE: Massive Sperm Whale (Cachalote) gliding through dark midnight waters
      const swX = w - (((this.time * 16 + 160) % (w + 380)) - 190);
      const swY = centerY - bandH * 0.18 + Math.sin(this.time * 0.7) * 10;
      ctx.save();
      ctx.translate(swX, swY);
      ctx.fillStyle = 'rgba(15, 28, 68, 0.72)';
      ctx.beginPath();
      ctx.roundRect(-84, -22, 128, 42, [26, 12, 18, 22]);
      ctx.fill();
      // Tail
      ctx.beginPath();
      ctx.moveTo(40, 0);
      ctx.lineTo(86, -18);
      ctx.lineTo(74, 0);
      ctx.lineTo(86, 18);
      ctx.closePath();
      ctx.fill();
      // Small eye
      ctx.fillStyle = 'rgba(165, 180, 252, 0.45)';
      ctx.beginPath();
      ctx.arc(-52, 4, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // EASTER EGG: Ghostly Sunken Pirate Galleon silhouette on the left!
      if (w >= 680) {
        this._drawSunkenShip(ctx, 118, centerY + bandH * 0.14);
      }

      // EASTER EGG: Vintage Diving Bell hanging on right side
      if (w >= 680) {
        this._drawVintageDivingBell(ctx, w - 185, centerY - bandH * 0.02 + Math.sin(this.time * 1.1) * 7);
      }

      this._drawZoneWatermark(ctx, 26, centerY - bandH * 0.36, 'ZONA DA MEIA-NOITE · 1.000–4.000 m', 'rgba(129, 140, 248, 0.42)');
      ctx.restore();
    }

    // BAND 4: FOSSA ABISSAL — Giant Squid, Anglerfish & Sunken UFO!
    _drawBandAbyss(ctx, w, h, centerY, bandH) {
      ctx.save();

      const edgeW = Math.min(125, w * 0.11);
      ctx.fillStyle = 'rgba(2, 5, 18, 0.68)';
      ctx.beginPath();
      ctx.moveTo(0, centerY - bandH * 0.48);
      ctx.lineTo(edgeW * 0.7, centerY - bandH * 0.15);
      ctx.lineTo(edgeW, centerY + bandH * 0.1);
      ctx.lineTo(edgeW * 0.65, centerY + bandH * 0.48);
      ctx.lineTo(0, centerY + bandH * 0.48);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(w, centerY - bandH * 0.48);
      ctx.lineTo(w - edgeW * 0.7, centerY - bandH * 0.12);
      ctx.lineTo(w - edgeW, centerY + bandH * 0.14);
      ctx.lineTo(w - edgeW * 0.6, centerY + bandH * 0.48);
      ctx.lineTo(w, centerY + bandH * 0.48);
      ctx.closePath();
      ctx.fill();

      if (w >= 640) this._drawGiantSquid(ctx, w * 0.14, centerY - bandH * 0.12);

      // Anglerfish on right
      const ax = w * 0.78 + Math.sin(this.time * 1.1) * 10;
      const ay = centerY + bandH * 0.04 + Math.cos(this.time * 1.2) * 8;
      ctx.fillStyle = 'rgba(12, 20, 48, 0.92)';
      ctx.beginPath();
      ctx.ellipse(ax + 24, ay + 14, 34, 24, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(224, 242, 254, 0.55)';
      ctx.beginPath();
      ctx.moveTo(ax - 2, ay + 16);
      ctx.lineTo(ax + 3, ay + 11);
      ctx.lineTo(ax + 7, ay + 18);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(129, 140, 248, 0.58)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ax + 8, ay - 4);
      ctx.quadraticCurveTo(ax - 18, ay - 30, ax - 24, ay - 2);
      ctx.stroke();
      const glow = ctx.createRadialGradient(ax - 24, ay - 2, 1, ax - 24, ay - 2, 36);
      glow.addColorStop(0, 'rgba(165, 243, 252, 0.98)');
      glow.addColorStop(0.42, 'rgba(129, 140, 248, 0.48)');
      glow.addColorStop(1, 'rgba(129, 140, 248, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(ax - 24, ay - 2, 36, 0, Math.PI * 2);
      ctx.fill();

      if (w >= 680) {
        this._drawSunkenUFO(ctx, this.activeCameo === 'ufo' ? w * 0.78 : w * 0.16, centerY + bandH * 0.24);
      }

      this._drawZoneWatermark(ctx, 26, centerY - bandH * 0.36, 'FOSSA ABISSAL · 4.000–6.000 m', 'rgba(167, 139, 250, 0.42)');
      ctx.restore();
    }

    // BAND 5: ZONA HADAL (FOSSA DAS MARIANAS) — Hydrothermal Vents & Ghost Snailfish!
    _drawBandHadal(ctx, w, h, centerY, bandH) {
      ctx.save();

      // Hydrothermal chimneys (black smokers) on left & right bottom
      if (w >= 640) {
        this._drawHydrothermalVent(ctx, 92, centerY + bandH * 0.22);
        this._drawHydrothermalVent(ctx, w - 180, centerY + bandH * 0.26);
      }

      // Translucent bioluminescent ghost snailfish drifting slowly
      const gx = ((this.time * 16 + 80) % (w + 160)) - 80;
      const gy = centerY - bandH * 0.1 + Math.sin(this.time * 1.9) * 12;
      ctx.save();
      ctx.translate(gx, gy);
      ctx.fillStyle = 'rgba(216, 180, 254, 0.36)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 20, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(233, 213, 255, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-18, 0);
      ctx.quadraticCurveTo(-34, Math.sin(this.time * 5) * 7, -44, 0);
      ctx.stroke();
      ctx.restore();

      // EASTER EGG: Little sunken milestone sign "11.000m" on left trench!
      if (w >= 680) {
        ctx.save();
        ctx.translate(155, centerY - bandH * 0.06);
        ctx.rotate(-0.08);
        ctx.fillStyle = 'rgba(192, 132, 252, 0.24)';
        ctx.strokeStyle = 'rgba(216, 180, 254, 0.6)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(-34, -12, 68, 22, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#F3E8FF';
        ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('11.000 m', 0, 3);
        ctx.restore();
      }

      this._drawZoneWatermark(ctx, 26, centerY - bandH * 0.36, 'ZONA HADAL · 6.000–11.000 m', 'rgba(192, 132, 252, 0.46)');
      ctx.restore();
    }

    // OCEAN FLOOR CRUST BORDER
    _drawOceanFloorCrust(ctx, w, crustY) {
      ctx.save();
      ctx.fillStyle = '#1A1110';
      ctx.beginPath();
      ctx.moveTo(0, crustY - 14);
      ctx.lineTo(w * 0.22, crustY - 32);
      ctx.lineTo(w * 0.37, crustY - 10);
      ctx.lineTo(w * 0.44, crustY + 34);
      ctx.lineTo(w * 0.56, crustY + 34);
      ctx.lineTo(w * 0.63, crustY - 12);
      ctx.lineTo(w * 0.82, crustY - 34);
      ctx.lineTo(w, crustY - 12);
      ctx.lineTo(w, crustY + 78);
      ctx.lineTo(0, crustY + 78);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(217, 119, 6, 0.72)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(w * 0.14, crustY - 22);
      ctx.lineTo(w * 0.24, crustY + 18);
      ctx.lineTo(w * 0.18, crustY + 62);
      ctx.moveTo(w * 0.8, crustY - 20);
      ctx.lineTo(w * 0.72, crustY + 18);
      ctx.lineTo(w * 0.78, crustY + 64);
      ctx.stroke();
      ctx.restore();
    }

    // BAND 6: CROSTA TERRESTRE — Basalt Tunnels, T-Rex Fossil & Buried Golden Amphora!
    _drawBandCrust(ctx, w, h, centerY, bandH) {
      ctx.save();
      const top = centerY - bandH * 0.5;
      const bot = centerY + bandH * 0.52;
      const edgeW = Math.min(150, w * 0.13);

      ctx.fillStyle = 'rgba(18, 11, 10, 0.85)';
      ctx.beginPath();
      ctx.moveTo(0, top);
      ctx.lineTo(edgeW, top);
      ctx.lineTo(edgeW * 0.7, centerY);
      ctx.lineTo(edgeW * 1.1, bot);
      ctx.lineTo(0, bot);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(w, top);
      ctx.lineTo(w - edgeW, top);
      ctx.lineTo(w - edgeW * 0.65, centerY);
      ctx.lineTo(w - edgeW * 1.08, bot);
      ctx.lineTo(w, bot);
      ctx.closePath();
      ctx.fill();

      // T-Rex Fossil embedded cleanly in left rock strata!
      if (w >= 640) this._drawDinoFossil(ctx, Math.max(92, edgeW * 0.85), centerY - bandH * 0.08);

      // Buried ancient golden crown/relic embedded on right wall!
      if (w >= 680) this._drawBuriedRelic(ctx, w - Math.max(178, edgeW + 40), centerY + bandH * 0.1);

      this._drawZoneWatermark(ctx, 26, centerY - bandH * 0.36, 'CROSTA TERRESTRE · 11–70 km', 'rgba(251, 191, 36, 0.45)');
      ctx.restore();
    }

    // BAND 7: CAVERNAS DE CRISTAL (MANTO SUPERIOR) — Giant Glowing Crystals & Miner Mole!
    _drawBandCrystalCaverns(ctx, w, h, centerY, bandH) {
      ctx.save();
      const top = centerY - bandH * 0.5;
      const bot = centerY + bandH * 0.52;
      const edgeW = Math.min(155, w * 0.14);

      ctx.fillStyle = 'rgba(20, 8, 32, 0.82)';
      ctx.beginPath();
      ctx.moveTo(0, top);
      ctx.lineTo(edgeW, top);
      ctx.lineTo(edgeW * 0.62, centerY - 60);
      ctx.lineTo(edgeW * 1.06, centerY + 80);
      ctx.lineTo(edgeW * 0.65, bot);
      ctx.lineTo(0, bot);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(w, top);
      ctx.lineTo(w - edgeW, top);
      ctx.lineTo(w - edgeW * 0.58, centerY - 50);
      ctx.lineTo(w - edgeW * 1.04, centerY + 90);
      ctx.lineTo(w - edgeW * 0.6, bot);
      ctx.lineTo(w, bot);
      ctx.closePath();
      ctx.fill();

      if (w >= 640) {
        this._drawCrystalCluster(ctx, edgeW * 0.85, centerY + bandH * 0.08);
        this._drawCrystalCluster(ctx, w - edgeW * 0.85, centerY - bandH * 0.18);
      }
      if (w >= 680) {
        this._drawMinerMole(ctx, w - Math.max(195, edgeW + 48), centerY + bandH * 0.14);
      }

      this._drawZoneWatermark(ctx, 26, centerY - bandH * 0.36, 'CAVERNAS DE CRISTAL · 70–670 km', 'rgba(232, 121, 249, 0.48)');
      ctx.restore();
    }

    // BAND 8: MANTO DE MAGMA — Molten Lava Veins & Fire Salamander!
    _drawBandMagma(ctx, w, h, centerY, bandH) {
      ctx.save();
      const top = centerY - bandH * 0.5;
      const bot = centerY + bandH * 0.52;
      const edgeW = Math.min(155, w * 0.14);

      ctx.fillStyle = 'rgba(22, 6, 10, 0.84)';
      ctx.beginPath();
      ctx.moveTo(0, top);
      ctx.lineTo(edgeW, top);
      ctx.lineTo(edgeW * 0.55, centerY - bandH * 0.12);
      ctx.lineTo(edgeW * 1.12, centerY + bandH * 0.14);
      ctx.lineTo(edgeW * 0.6, bot);
      ctx.lineTo(0, bot);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(w, top);
      ctx.lineTo(w - edgeW, top);
      ctx.lineTo(w - edgeW * 0.5, centerY - bandH * 0.15);
      ctx.lineTo(w - edgeW * 1.08, centerY + bandH * 0.15);
      ctx.lineTo(w - edgeW * 0.55, bot);
      ctx.lineTo(w, bot);
      ctx.closePath();
      ctx.fill();

      const pulse = 0.68 + Math.sin(this.time * 4.2) * 0.25;
      ctx.strokeStyle = `rgba(255, 138, 43, ${pulse})`;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(edgeW * 0.3, top + 60);
      ctx.lineTo(edgeW * 0.78, centerY - 50);
      ctx.lineTo(edgeW * 0.34, centerY + 140);
      ctx.moveTo(w - edgeW * 0.32, top + 75);
      ctx.lineTo(w - edgeW * 0.78, centerY);
      ctx.lineTo(w - edgeW * 0.34, centerY + 150);
      ctx.stroke();

      // Glowing Fire Salamander Easter Egg swimming across the magma glow!
      if (w >= 640) {
        const sx = 96 + Math.sin(this.time * 1.4) * 16;
        const sy = centerY + bandH * 0.02;
        this._drawFireSalamander(ctx, sx, sy);
      }

      this._drawZoneWatermark(ctx, 26, centerY - bandH * 0.36, 'MANTO DE MAGMA · 670–2.900 km', 'rgba(253, 186, 116, 0.48)');
      ctx.restore();
    }

    // BAND 9: NÚCLEO EXTERNO — Liquid Iron & Swirling Magnetic Field Arcs!
    _drawBandOuterCore(ctx, w, h, cx, centerY, bandH) {
      ctx.save();
      const r = Math.min(w, h) * 0.26;
      const glow = ctx.createRadialGradient(cx, centerY, 20, cx, centerY, r * 2.1);
      glow.addColorStop(0, 'rgba(251, 191, 36, 0.36)');
      glow.addColorStop(0.55, 'rgba(234, 88, 12, 0.16)');
      glow.addColorStop(1, 'rgba(154, 52, 18, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, centerY, r * 2.1, 0, Math.PI * 2);
      ctx.fill();

      // Swirling golden magnetic plasma ribbons
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.42)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.ellipse(cx, centerY, r * (0.9 + i * 0.35), r * (0.34 + i * 0.12), this.time * (0.35 + i * 0.12) * (i % 2 ? -1 : 1), 0, Math.PI * 2);
        ctx.stroke();
      }

      this._drawZoneWatermark(ctx, 26, centerY - bandH * 0.36, 'NÚCLEO EXTERNO · 2.900–5.150 km', 'rgba(253, 224, 71, 0.5)');
      ctx.restore();
    }

    // BAND 10: NÚCLEO INTERNO DA TERRA
    _drawBandEarthCore(ctx, w, h, cx, centerY, bandH) {
      ctx.save();
      const pulse = 1 + Math.sin(this.time * 4.5) * 0.04;
      const r = Math.min(w, h) * 0.135 * pulse;

      const corona = ctx.createRadialGradient(cx, centerY, r * 0.2, cx, centerY, r * 3.1);
      corona.addColorStop(0, 'rgba(255, 250, 214, 0.92)');
      corona.addColorStop(0.28, 'rgba(245, 183, 0, 0.62)');
      corona.addColorStop(0.65, 'rgba(234, 88, 12, 0.2)');
      corona.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = corona;
      ctx.beginPath();
      ctx.arc(cx, centerY, r * 3.1, 0, Math.PI * 2);
      ctx.fill();

      const coreGrad = ctx.createRadialGradient(cx - r * 0.2, centerY - r * 0.2, r * 0.1, cx, centerY, r);
      coreGrad.addColorStop(0, '#FFFDF0');
      coreGrad.addColorStop(0.55, '#FFD166');
      coreGrad.addColorStop(1, '#F97316');
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(cx, centerY, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 245, 200, 0.44)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(cx, centerY, r * 1.75, r * 0.48, this.time * 0.45, 0, Math.PI * 2);
      ctx.stroke();

      const ringAng = this.time * 1.3;
      const rx = cx + Math.cos(ringAng) * (r * 1.72);
      const ry = centerY + Math.sin(ringAng) * (r * 0.56);
      ctx.strokeStyle = '#FFF9C4';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(rx, ry, 8, 0, Math.PI * 2);
      ctx.stroke();

      this._drawZoneWatermark(ctx, 26, centerY - bandH * 0.34, 'NÚCLEO DA TERRA · 6.371 km', 'rgba(255, 237, 179, 0.54)');
      ctx.restore();
    }

    // BAND 11: CÂMARA SECRETA DO MACACO
    _drawBandSecretMonkey(ctx, w, h, cx, centerY) {
      ctx.save();

      const aura = ctx.createRadialGradient(cx, centerY, 16, cx, centerY, Math.min(w, h) * 0.44);
      aura.addColorStop(0, 'rgba(255, 232, 130, 0.52)');
      aura.addColorStop(0.55, 'rgba(46, 196, 182, 0.16)');
      aura.addColorStop(1, 'rgba(10, 58, 38, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx, centerY, Math.min(w, h) * 0.44, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(cx, centerY);
      ctx.rotate(this.time * 0.3);
      ctx.fillStyle = 'rgba(255, 209, 102, 0.11)';
      for (let i = 0; i < 12; i++) {
        ctx.rotate((Math.PI * 2) / 12);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-18, -Math.max(w, h) * 0.65);
        ctx.lineTo(18, -Math.max(w, h) * 0.65);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      if (w >= 680) {
        this._drawGoldenLeaf(ctx, 70, centerY + 40, -0.4);
        this._drawGoldenLeaf(ctx, w - 160, centerY + 40, 0.4);
      }

      for (let i = 0; i < 6; i++) {
        const ang = this.time * 1.45 + (i * Math.PI * 2) / 6;
        const bx = cx + Math.cos(ang) * 108;
        const by = centerY + Math.sin(ang) * 46;
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(ang + 0.6);
        this._drawMiniBanana(ctx, 0, 0, 1.3);
        ctx.restore();
      }

      const bounce = Math.abs(Math.sin(this.time * 5.0)) * -9;
      const tilt = Math.sin(this.time * 2.5) * 0.07;
      ctx.save();
      ctx.translate(cx, centerY + 6 + bounce);
      ctx.rotate(tilt);

      ctx.fillStyle = '#7C4A22';
      ctx.beginPath();
      ctx.arc(-42, -5, 15, 0, Math.PI * 2);
      ctx.arc(42, -5, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F2C18D';
      ctx.beginPath();
      ctx.arc(-42, -5, 8.5, 0, Math.PI * 2);
      ctx.arc(42, -5, 8.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#7C4A22';
      ctx.beginPath();
      ctx.ellipse(0, 0, 42, 38, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#F2C18D';
      ctx.beginPath();
      ctx.arc(-13, -7, 16, 0, Math.PI * 2);
      ctx.arc(13, -7, 16, 0, Math.PI * 2);
      ctx.ellipse(0, 13, 28, 20, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#0B1633';
      ctx.strokeStyle = '#FFD166';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(-28, -18, 23, 16, 5);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(5, -18, 23, 16, 5);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-5, -11);
      ctx.lineTo(5, -11);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255,255,255,0.68)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-22, -14);
      ctx.lineTo(-17, -7);
      ctx.moveTo(11, -14);
      ctx.lineTo(16, -7);
      ctx.stroke();

      ctx.fillStyle = '#5A3214';
      ctx.beginPath();
      ctx.arc(-4.5, 5, 2.2, 0, Math.PI * 2);
      ctx.arc(4.5, 5, 2.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#4A250C';
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 11, 15, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, 12, 12, 0.2 * Math.PI, 0.8 * Math.PI);
      ctx.closePath();
      ctx.fill();

      ctx.save();
      ctx.translate(0, -37);
      ctx.rotate(-0.05);
      ctx.fillStyle = '#FFD166';
      ctx.strokeStyle = '#B45309';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-20, 6);
      ctx.lineTo(-24, -14);
      ctx.lineTo(-9, -3);
      ctx.lineTo(0, -20);
      ctx.lineTo(9, -3);
      ctx.lineTo(24, -14);
      ctx.lineTo(20, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#E84855';
      ctx.beginPath();
      ctx.arc(0, -3, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2EC4B6';
      ctx.beginPath();
      ctx.arc(-12, 0, 2.5, 0, Math.PI * 2);
      ctx.arc(12, 0, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.restore();
      ctx.restore();
    }

    // ===============================================================
    // INTRO CUTSCENE: Monkey leaps into the sea -> Submarine dives to help!
    // ===============================================================
    _drawIntroCutscene(ctx, w, h, now) {
      const st = this.introState;
      const elapsed = Math.max(0, now - st.startTime);
      const cx = w * 0.5;

      // In Phase 3 (3.0s -> 4.8s), camera smoothly plunges down underwater!
      const diveT = clamp((elapsed - 3000) / 1800, 0, 1);
      const diveEase = 1 - Math.pow(1 - diveT, 2.2);
      const waterY = h * 0.42 - diveEase * (h * 0.62);

      // 1. Coastal sunlit sky above waterY
      if (waterY > 0) {
        const skyGrad = ctx.createLinearGradient(0, 0, 0, waterY);
        skyGrad.addColorStop(0, '#38BDF8');
        skyGrad.addColorStop(0.65, '#7DD3FC');
        skyGrad.addColorStop(1, '#BAE6FD');
        ctx.fillStyle = skyGrad;
        ctx.fillRect(-20, -20, w + 40, waterY + 30);

        // Soft warm coastal sun glow
        const sunGrad = ctx.createRadialGradient(w * 0.82, waterY * 0.35, 8, w * 0.82, waterY * 0.35, 140);
        sunGrad.addColorStop(0, 'rgba(255, 251, 214, 0.95)');
        sunGrad.addColorStop(0.4, 'rgba(253, 224, 71, 0.32)');
        sunGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = sunGrad;
        ctx.beginPath();
        ctx.arc(w * 0.82, waterY * 0.35, 140, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Luminous ocean below waterY (deepening slightly as submarine launches!)
      const oceanTop = lerpColor([15, 144, 184], [11, 102, 152], diveEase);
      const oceanBot = lerpColor([9, 88, 134], [8, 56, 110], diveEase);
      const oceanGrad = ctx.createLinearGradient(0, Math.max(0, waterY), 0, h);
      oceanGrad.addColorStop(0, oceanTop);
      oceanGrad.addColorStop(1, oceanBot);
      ctx.fillStyle = oceanGrad;
      ctx.fillRect(-20, Math.max(-20, waterY - 8), w + 40, h - Math.min(0, waterY) + 40);

      // Sunbeams underwater
      for (let i = 0; i < 4; i++) {
        const bx = w * (0.14 + i * 0.23) + Math.sin(this.time * 0.8 + i) * 18;
        const beamGrad = ctx.createLinearGradient(bx, waterY, bx + 70, h);
        beamGrad.addColorStop(0, 'rgba(224, 247, 255, 0.2)');
        beamGrad.addColorStop(1, 'rgba(224, 247, 255, 0)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(bx - 18, waterY);
        ctx.lineTo(bx + 28, waterY);
        ctx.lineTo(bx + 120, h);
        ctx.lineTo(bx + 20, h);
        ctx.closePath();
        ctx.fill();
      }

      // 3. Little wooden boat / pier on the left floating on waterY
      if (waterY > -120) {
        const boatX = cx - Math.min(185, w * 0.22);
        const boatY = waterY - 4 + Math.sin(this.time * 2.4) * 3;
        ctx.save();
        ctx.translate(boatX, boatY);
        ctx.rotate(Math.sin(this.time * 2.4) * 0.04);
        // Wooden hull
        ctx.fillStyle = '#92400E';
        ctx.beginPath();
        ctx.moveTo(-64, -8);
        ctx.lineTo(64, -8);
        ctx.lineTo(46, 16);
        ctx.lineTo(-48, 16);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#B45309';
        ctx.fillRect(-66, -12, 132, 6);
        // Little mast & sail flag
        ctx.strokeStyle = '#78350F';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-26, -12);
        ctx.lineTo(-26, -54);
        ctx.stroke();
        ctx.fillStyle = '#F5B700';
        ctx.beginPath();
        ctx.moveTo(-24, -52);
        ctx.lineTo(12, -41);
        ctx.lineTo(-24, -30);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // 4. Shimmering golden banana tempting the monkey down in the ocean!
      if (elapsed < 3400) {
        const banT = clamp((elapsed - 1220) / 1800, 0, 1);
        const banX = cx + 52 + Math.sin(this.time * 3) * 10;
        const banY = waterY + 75 + banT * (h * 0.65);
        this._drawMiniBanana(ctx, banX, banY, 1.45);
      }

      // 5. THE MONKEY: Phase 1 leaps from boat into the sea! Phase 2 sinks happily waving!
      const startX = cx - Math.min(165, w * 0.2);
      const splashX = cx + 36;
      if (elapsed < 1220) {
        const jt = clamp(elapsed / 1220, 0, 1);
        const mx = lerp(startX, splashX, jt);
        // High joyful parabolic jump arc into the sky and down to waterY!
        const arcHeight = Math.min(175, h * 0.24);
        const my = waterY - 26 - Math.sin(jt * Math.PI) * arcHeight + jt * 32;
        const rot = -0.3 + jt * 1.45;
        this._drawCuteMiniMonkey(ctx, mx, my, 0.72, rot, true);
      } else if (elapsed < 3450) {
        const sinkT = clamp((elapsed - 1220) / 2100, 0, 1);
        const mx = splashX + Math.sin(sinkT * Math.PI * 2.5) * 26;
        const my = waterY + 12 + sinkT * (h * 0.78);
        const rot = Math.sin(this.time * 4.5) * 0.22;
        this._drawCuteMiniMonkey(ctx, mx, my, 0.68, rot, true);

        // Little air bubbles floating up from the monkey!
        for (let i = 0; i < 3; i++) {
          const by = my - 26 - ((elapsed * 0.08 + i * 24) % 72);
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.arc(mx + (i - 1) * 10, by, 3 + i, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // 6. Undulating translucent surface wave rim at waterY
      if (waterY > -40 && waterY < h + 40) {
        ctx.fillStyle = 'rgba(224, 242, 254, 0.28)';
        ctx.beginPath();
        ctx.moveTo(0, waterY + 18);
        for (let x = 0; x <= w; x += 24) {
          const wy = waterY + Math.sin(x * 0.015 + this.time * 2.6) * 5;
          ctx.lineTo(x, wy);
        }
        ctx.lineTo(w, waterY + 18);
        ctx.closePath();
        ctx.fill();
      }

      // 7. Big water splash droplets & ripples!
      for (const drop of this.splashDrops) {
        ctx.save();
        ctx.fillStyle = `rgba(224, 242, 254, ${clamp(drop.life, 0, 1)})`;
        ctx.beginPath();
        ctx.arc(drop.x, drop.y, drop.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      for (const ring of this.rings) {
        ctx.save();
        ctx.strokeStyle = ring.color;
        ctx.globalAlpha = clamp(ring.alpha, 0, 1);
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(ring.x, ring.y, ring.radius, ring.radius * 0.28, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 8. Yellow Submarine launching to rescue the monkey!
      const subStartX = cx - Math.min(250, w * 0.28);
      const subMoveT = clamp((elapsed - 2500) / 1400, 0, 1);
      const subMoveEase = 1 - Math.pow(1 - subMoveT, 2.2);
      const subX = lerp(subStartX, cx, subMoveEase);
      const subY =
        elapsed < 3000
          ? waterY + 34 + Math.sin(this.time * 2.4) * 5
          : lerp(waterY + 34, Math.max(115, h * 0.24), diveEase);
      const isLaunching = elapsed >= 3000;
      const subTilt = isLaunching ? 0.22 * (1 - diveT * 0.5) : 0;
      this._drawProbe(ctx, subX, subY, 0.05, isLaunching, subTilt, isLaunching ? 0.9 : 0);

      // Ambient underwater bubbles
      this._drawParticles(ctx, w, h, 0.04);
    }

    // ===============================================================
    // VICTORY CUTSCENE: Rescue Monkey -> Ascend to Surface -> Party on Boat!
    // ===============================================================
    _drawVictoryCutscene(ctx, w, h, now) {
      const vt = this.victoryState;
      const elapsed = Math.max(0, now - vt.startTime);
      const cx = w * 0.5;
      const cy = h * 0.44;

      // Phase 1 (0..1.3s): Emerald Secret Chamber boarding
      // Phase 2 (1.3s..3.45s): Fast joyous ascent back to the surface
      // Phase 3 (3.45s..6.8s): Sunlit surface celebration with fireworks & dancing monkey on boat!
      if (elapsed < 3450) {
        const ascendT = clamp((elapsed - 1300) / 2150, 0, 1);
        const ascendEase = ascendT * ascendT * (3 - 2 * ascendT);

        // Background smoothly brightens from Secret Chamber emerald -> deep sapphire -> bright turquoise!
        let bgTop;
        let bgBot;
        if (ascendEase < 0.5) {
          const lt = ascendEase * 2;
          bgTop = lerpColor([10, 58, 38], [11, 68, 126], lt);
          bgBot = lerpColor([20, 100, 58], [8, 38, 88], lt);
        } else {
          const lt = (ascendEase - 0.5) * 2;
          bgTop = lerpColor([11, 68, 126], [28, 166, 206], lt);
          bgBot = lerpColor([8, 38, 88], [14, 118, 166], lt);
        }

        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, bgTop);
        grad.addColorStop(1, bgBot);
        ctx.fillStyle = grad;
        ctx.fillRect(-20, -20, w + 40, h + 40);

        // Downward rushing speed lines during ascent
        if (elapsed >= 1300) {
          ctx.save();
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
          ctx.lineWidth = 1.6;
          for (let i = 0; i < 16; i++) {
            const lx = (i * 107 + this.time * 22) % w;
            const ly = (i * 139 + this.time * 720) % h;
            ctx.beginPath();
            ctx.moveTo(lx, ly);
            ctx.lineTo(lx, ly + 42);
            ctx.stroke();
          }
          ctx.restore();
        }

        // Boarding phase: submarine glides to center and monkey hops onto hatch!
        const boardT = clamp(elapsed / 1200, 0, 1);
        const boardEase = 1 - Math.pow(1 - boardT, 2.2);
        const subX = lerp(cx - Math.min(180, w * 0.22), cx, boardEase);
        const subY = cy + 28 - (elapsed >= 1300 ? Math.sin(ascendEase * Math.PI) * 32 : 0);

        // Upward golden thruster flame firing DOWNWARD during ascent!
        if (elapsed >= 1300) {
          const flame = ctx.createLinearGradient(subX, subY + 24, subX, subY + 115);
          flame.addColorStop(0, 'rgba(255, 224, 102, 0.95)');
          flame.addColorStop(0.5, 'rgba(251, 146, 60, 0.6)');
          flame.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.fillStyle = flame;
          ctx.beginPath();
          ctx.moveTo(subX - 11, subY + 22);
          ctx.lineTo(subX + 11, subY + 22);
          ctx.lineTo(subX, subY + 110 + Math.sin(this.time * 32) * 14);
          ctx.closePath();
          ctx.fill();
        }

        this._drawProbe(ctx, subX, subY, 0.05, false, 0, 0);

        // Monkey hopping onto the submarine and riding upward inside a glowing bubble helmet!
        const monkeyX = lerp(cx + 24, subX, boardEase);
        const hopArc = elapsed < 1200 ? Math.sin(boardT * Math.PI) * 58 : 0;
        const monkeyY = lerp(cy + 14, subY - 38, boardEase) - hopArc;
        this._drawCuteMiniMonkey(ctx, monkeyX, monkeyY, 0.62, Math.sin(this.time * 5) * 0.08, true);

        // Protective bubble helmet once aboard for the fast ascent!
        if (elapsed >= 1050) {
          ctx.save();
          ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
          ctx.fillStyle = 'rgba(186, 230, 253, 0.14)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(monkeyX, monkeyY - 2, 34, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        this._drawParticles(ctx, w, h, 0.04);
        return;
      }

      // PHASE 3 (3.45s .. 6.8s): SUNLIT SURFACE VICTORY CELEBRATION!
      const surfT = clamp((elapsed - 3450) / 850, 0, 1);
      const surfEase = 1 - Math.pow(1 - surfT, 2.6);
      const waterY = lerp(-40, h * 0.54, surfEase);

      // Golden-hour bright victory coastal sky
      const skyGrad = ctx.createLinearGradient(0, 0, 0, Math.max(20, waterY));
      skyGrad.addColorStop(0, '#0EA5E9');
      skyGrad.addColorStop(0.6, '#38BDF8');
      skyGrad.addColorStop(1, '#FEF08A');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(-20, -20, w + 40, Math.max(20, waterY + 30));

      // Warm radiant sun
      const sunGrad = ctx.createRadialGradient(w * 0.5, waterY * 0.52, 16, w * 0.5, waterY * 0.52, 210);
      sunGrad.addColorStop(0, 'rgba(255, 253, 224, 0.92)');
      sunGrad.addColorStop(0.42, 'rgba(253, 224, 71, 0.34)');
      sunGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(w * 0.5, waterY * 0.52, 210, 0, Math.PI * 2);
      ctx.fill();

      // Sparkling turquoise ocean below waterY
      const seaGrad = ctx.createLinearGradient(0, waterY, 0, h);
      seaGrad.addColorStop(0, '#0EA5C6');
      seaGrad.addColorStop(1, '#0B5A86');
      ctx.fillStyle = seaGrad;
      ctx.fillRect(-20, waterY, w + 40, h - waterY + 40);

      // Fireworks bursting in the sunny sky!
      for (const fw of this.fireworks) {
        ctx.save();
        ctx.fillStyle = fw.color;
        ctx.globalAlpha = clamp(fw.life, 0, 1);
        ctx.beginPath();
        ctx.arc(fw.x, fw.y, fw.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Wooden Victory Boat floating right at center!
      const boatX = cx;
      const boatY = waterY - 2 + Math.sin(this.time * 2.5) * 4;
      ctx.save();
      ctx.translate(boatX, boatY);
      ctx.rotate(Math.sin(this.time * 2.5) * 0.035);
      ctx.fillStyle = '#92400E';
      ctx.beginPath();
      ctx.moveTo(-76, -8);
      ctx.lineTo(76, -8);
      ctx.lineTo(54, 18);
      ctx.lineTo(-56, 18);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#B45309';
      ctx.fillRect(-78, -13, 156, 7);
      // Mast + celebratory golden pennant
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-40, -13);
      ctx.lineTo(-40, -70);
      ctx.stroke();
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.moveTo(-38, -68);
      ctx.lineTo(6, -54);
      ctx.lineTo(-38, -40);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Happy dancing Monkey safely back on the boat holding a golden banana!
      const danceBounce = Math.abs(Math.sin(this.time * 6.5)) * -14;
      this._drawCuteMiniMonkey(ctx, boatX + 6, boatY - 38 + danceBounce, 0.78, Math.sin(this.time * 3.2) * 0.09, true);
      this._drawMiniBanana(ctx, boatX + 46, boatY - 46 + danceBounce, 1.5);

      // Proud Yellow Submarine floating beside the boat on the left!
      const subX = cx - Math.min(185, w * 0.24);
      const subY = waterY + 6 + Math.sin(this.time * 2.2 + 1) * 5;
      this._drawProbe(ctx, subX, subY, 0.02, false, -0.04, 0);

      // Happy Rubber Duck bobbing on the right!
      this._drawRubberDuck(ctx, cx + Math.min(170, w * 0.22), waterY - 4);

      // Surface wave rim
      ctx.fillStyle = 'rgba(224, 242, 254, 0.28)';
      ctx.beginPath();
      ctx.moveTo(0, waterY + 18);
      for (let x = 0; x <= w; x += 24) {
        const wy = waterY + Math.sin(x * 0.015 + this.time * 2.6) * 5;
        ctx.lineTo(x, wy);
      }
      ctx.lineTo(w, waterY + 18);
      ctx.closePath();
      ctx.fill();

      // Splash droplets & confetti/bananas raining across the sky!
      for (const drop of this.splashDrops) {
        ctx.save();
        ctx.fillStyle = `rgba(224, 242, 254, ${clamp(drop.life, 0, 1)})`;
        ctx.beginPath();
        ctx.arc(drop.x, drop.y, drop.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      for (const c of this.confetti) {
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        ctx.globalAlpha = clamp(c.life, 0, 1);
        if (c.isBanana) {
          this._drawMiniBanana(ctx, 0, 0, 1.15);
        } else {
          ctx.fillStyle = c.color;
          ctx.fillRect(-c.size / 2, -c.size / 3, c.size, c.size * 0.65);
        }
        ctx.restore();
      }
    }

    // ===============================================================
    // DEFEAT CUTSCENE: Cartoon X-eyes flop -> Cute Ghost Monkey with Halo!
    // ===============================================================
    _drawDefeatCutscene(ctx, w, h, now) {
      const ds = this.defeatState;
      const elapsed = Math.max(0, now - ds.startTime);
      const cx = w * 0.5;
      const floorY = h * 0.54;

      // Deep moody midnight-abyss backdrop
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#07122E');
      grad.addColorStop(0.55, '#0B1738');
      grad.addColorStop(1, '#151226');
      ctx.fillStyle = grad;
      ctx.fillRect(-20, -20, w + 40, h + 40);

      // Soft heavenly light beam descending from top once ghost rises (1.6s+)
      if (elapsed > 1500) {
        const beamAlpha = clamp((elapsed - 1500) / 900, 0, 0.24);
        const beamGrad = ctx.createLinearGradient(cx, 0, cx, floorY);
        beamGrad.addColorStop(0, `rgba(224, 242, 254, ${beamAlpha})`);
        beamGrad.addColorStop(1, 'rgba(224, 242, 254, 0)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(cx - 55, 0);
        ctx.lineTo(cx + 55, 0);
        ctx.lineTo(cx + 130, floorY + 20);
        ctx.lineTo(cx - 130, floorY + 20);
        ctx.closePath();
        ctx.fill();
      }

      // Ocean floor rock ledge
      ctx.fillStyle = '#0F0D1F';
      ctx.beginPath();
      ctx.moveTo(0, floorY + 26);
      ctx.quadraticCurveTo(cx * 0.5, floorY - 8, cx, floorY + 4);
      ctx.quadraticCurveTo(cx * 1.5, floorY - 10, w, floorY + 24);
      ctx.lineTo(w, h + 20);
      ctx.lineTo(0, h + 20);
      ctx.closePath();
      ctx.fill();

      // Our yellow submarine hovering sadly on the left (slightly tilted down)
      const subX = cx - Math.min(200, w * 0.25);
      const subY = floorY - 72 + Math.sin(this.time * 1.6) * 4;
      this._drawProbe(ctx, subX, subY, 0.4, false, 0.12, 0);

      // Phase 1 (0..1.5s): Monkey wobbles comically and flops onto back with X-eyes!
      const flopT = clamp((elapsed - 450) / 850, 0, 1);
      const flopEase = flopT * flopT * (3 - 2 * flopT);
      const wobble = elapsed < 450 ? Math.sin(elapsed * 0.032) * 0.22 : 0;
      const monkeyRot = wobble + flopEase * (Math.PI * 0.5);
      const monkeyY = floorY - 26 + flopEase * 18;
      this._drawCartoonFloppedMonkey(ctx, cx, monkeyY, 0.72, monkeyRot, flopT > 0.35);

      // Fallen golden crown lying next to him on the ocean floor
      const crownT = clamp((elapsed - 650) / 650, 0, 1);
      const crownX = cx + lerp(0, 56, crownT);
      const crownY = lerp(floorY - 58, floorY + 4, crownT * crownT);
      ctx.save();
      ctx.translate(crownX, crownY);
      ctx.rotate(crownT * 0.65);
      ctx.fillStyle = '#FFD166';
      ctx.strokeStyle = '#B45309';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-11, 4);
      ctx.lineTo(-14, -7);
      ctx.lineTo(-4, -1);
      ctx.lineTo(0, -10);
      ctx.lineTo(4, -1);
      ctx.lineTo(14, -7);
      ctx.lineTo(11, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Phase 2 (1.65s+): Cute Ghost Monkey rises into the light beam and hovers peacefully until user clicks!
      if (elapsed >= 1650) {
        const riseT = clamp((elapsed - 1650) / 2600, 0, 1);
        const riseEase = 1 - Math.pow(1 - riseT, 2.2);
        const hoverY = Math.max(120, h * 0.21);
        const ghostAlpha = riseT < 0.2 ? riseT / 0.2 : 0.9;
        const gx = cx + Math.sin(this.time * 1.4) * 18;
        const gy = lerp(floorY - 22, hoverY, riseEase) + Math.sin(this.time * 2.4) * 8;
        this._drawGhostMonkey(ctx, gx, gy, 0.74, ghostAlpha);
      }

      this._drawParticles(ctx, w, h, 0.45);
    }

    _drawCartoonFloppedMonkey(ctx, x, y, scale, rot, showXEyes) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.scale(scale, scale);

      // Limp arms
      ctx.strokeStyle = '#7C4A22';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-24, 24);
      ctx.lineTo(-46, 36);
      ctx.moveTo(24, 24);
      ctx.lineTo(46, 36);
      ctx.stroke();

      // Body
      ctx.fillStyle = '#7C4A22';
      ctx.beginPath();
      ctx.ellipse(0, 34, 26, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F2C18D';
      ctx.beginPath();
      ctx.ellipse(0, 36, 16, 14, 0, 0, Math.PI * 2);
      ctx.fill();

      // Ears & Head
      ctx.fillStyle = '#7C4A22';
      ctx.beginPath();
      ctx.arc(-36, -6, 13, 0, Math.PI * 2);
      ctx.arc(36, -6, 13, 0, Math.PI * 2);
      ctx.ellipse(0, 0, 36, 32, 0, 0, Math.PI * 2);
      ctx.fill();

      // Face mask
      ctx.fillStyle = '#F2C18D';
      ctx.beginPath();
      ctx.arc(-11, -6, 14, 0, Math.PI * 2);
      ctx.arc(11, -6, 14, 0, Math.PI * 2);
      ctx.ellipse(0, 11, 24, 17, 0, 0, Math.PI * 2);
      ctx.fill();

      // Classic Cartoon X-eyes (or dizzy eyes)
      ctx.strokeStyle = '#3B1E0D';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      if (showXEyes) {
        // Left X
        ctx.beginPath();
        ctx.moveTo(-17, -12);
        ctx.lineTo(-7, -2);
        ctx.moveTo(-7, -12);
        ctx.lineTo(-17, -2);
        // Right X
        ctx.moveTo(7, -12);
        ctx.lineTo(17, -2);
        ctx.moveTo(17, -12);
        ctx.lineTo(7, -2);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(-12, -7, 4.5, 0, Math.PI * 2);
        ctx.arc(12, -7, 4.5, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Wavy mouth + silly cartoon tongue sticking out
      ctx.beginPath();
      ctx.moveTo(-11, 13);
      ctx.quadraticCurveTo(0, 8, 11, 13);
      ctx.stroke();
      if (showXEyes) {
        ctx.fillStyle = '#FB7185';
        ctx.beginPath();
        ctx.ellipse(5, 18, 5, 7, 0.2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    _drawGhostMonkey(ctx, x, y, scale, alpha) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      ctx.globalAlpha = clamp(alpha, 0, 1);

      // Soft ghostly aura
      const aura = ctx.createRadialGradient(0, 6, 8, 0, 6, 64);
      aura.addColorStop(0, 'rgba(224, 242, 254, 0.45)');
      aura.addColorStop(1, 'rgba(224, 242, 254, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 6, 64, 0, Math.PI * 2);
      ctx.fill();

      // Tiny flapping cartoon angel wings!
      const wingFlap = Math.sin(this.time * 12) * 0.25;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
      ctx.save();
      ctx.translate(-32, 10);
      ctx.rotate(-0.3 + wingFlap);
      ctx.beginPath();
      ctx.ellipse(-12, 0, 18, 9, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.translate(32, 10);
      ctx.rotate(0.3 - wingFlap);
      ctx.beginPath();
      ctx.ellipse(12, 0, 18, 9, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Translucent wispy ghost body
      ctx.fillStyle = 'rgba(224, 242, 254, 0.82)';
      ctx.beginPath();
      ctx.arc(-34, -6, 12, 0, Math.PI * 2);
      ctx.arc(34, -6, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, -4, 34, Math.PI, 0);
      ctx.lineTo(30, 44);
      ctx.quadraticCurveTo(18, 34, 10, 46);
      ctx.quadraticCurveTo(0, 34, -10, 46);
      ctx.quadraticCurveTo(-18, 34, -30, 44);
      ctx.closePath();
      ctx.fill();

      // Peaceful closed eyes & serene smile
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-11, -4, 5, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(11, -4, 5, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 9, 8, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();

      // Glowing golden Angel Halo floating above!
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(0, -46, 22, 6.5, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Tiny ghost banana floating beside him
      this._drawMiniBanana(ctx, 42, -16, 1.0);

      ctx.restore();
    }

    _drawMenuMonkeyRaft(ctx, x, y) {
      ctx.save();
      ctx.translate(x, y);
      // Little wooden raft floating calmly on the sunlit ocean
      ctx.fillStyle = '#92400E';
      ctx.beginPath();
      ctx.roundRect(-38, 14, 76, 12, 6);
      ctx.fill();
      ctx.fillStyle = '#B45309';
      ctx.fillRect(-34, 14, 68, 4);
      // Cute little monkey waving on the raft!
      this._drawCuteMiniMonkey(ctx, 0, -8, 0.58, Math.sin(this.time * 2.2) * 0.06, true);
      ctx.restore();
    }

    _drawCuteMiniMonkey(ctx, x, y, scale, rot, waveArms) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot || 0);
      ctx.scale(scale, scale);

      // Waving arms!
      const armWave = waveArms ? Math.sin(this.time * 9) * 10 : 0;
      ctx.strokeStyle = '#7C4A22';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-24, 24);
      ctx.lineTo(-48, 2 - armWave);
      ctx.moveTo(24, 24);
      ctx.lineTo(48, 2 + armWave);
      ctx.stroke();

      // Little brown body
      ctx.fillStyle = '#7C4A22';
      ctx.beginPath();
      ctx.ellipse(0, 34, 26, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F2C18D';
      ctx.beginPath();
      ctx.ellipse(0, 36, 16, 14, 0, 0, Math.PI * 2);
      ctx.fill();

      // Ears
      ctx.fillStyle = '#7C4A22';
      ctx.beginPath();
      ctx.arc(-36, -6, 13, 0, Math.PI * 2);
      ctx.arc(36, -6, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F2C18D';
      ctx.beginPath();
      ctx.arc(-36, -6, 7.5, 0, Math.PI * 2);
      ctx.arc(36, -6, 7.5, 0, Math.PI * 2);
      ctx.fill();

      // Head
      ctx.fillStyle = '#7C4A22';
      ctx.beginPath();
      ctx.ellipse(0, 0, 36, 32, 0, 0, Math.PI * 2);
      ctx.fill();

      // Face mask
      ctx.fillStyle = '#F2C18D';
      ctx.beginPath();
      ctx.arc(-11, -6, 14, 0, Math.PI * 2);
      ctx.arc(11, -6, 14, 0, Math.PI * 2);
      ctx.ellipse(0, 11, 24, 17, 0, 0, Math.PI * 2);
      ctx.fill();

      // Golden-rimmed cool sunglasses
      ctx.fillStyle = '#0B1633';
      ctx.strokeStyle = '#FFD166';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-24, -15, 20, 13, 4);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(4, -15, 20, 13, 4);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-4, -9);
      ctx.lineTo(4, -9);
      ctx.stroke();

      // Cheerful grin
      ctx.strokeStyle = '#4A250C';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 10, 12, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();

      // Tiny golden crown
      ctx.fillStyle = '#FFD166';
      ctx.strokeStyle = '#B45309';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-15, -28);
      ctx.lineTo(-18, -42);
      ctx.lineTo(-6, -34);
      ctx.lineTo(0, -46);
      ctx.lineTo(6, -34);
      ctx.lineTo(18, -42);
      ctx.lineTo(15, -28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    }

    // ===============================================================
    // HANDCRAFTED EASTER EGGS & WILDLIFE
    // ===============================================================
    _drawSunkenShip(ctx, x, y) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.12);
      ctx.fillStyle = 'rgba(12, 22, 52, 0.78)';
      // Hull
      ctx.beginPath();
      ctx.moveTo(-54, 0);
      ctx.lineTo(54, 0);
      ctx.lineTo(36, 26);
      ctx.lineTo(-38, 26);
      ctx.closePath();
      ctx.fill();
      // Broken masts
      ctx.strokeStyle = 'rgba(30, 50, 96, 0.75)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-12, 0);
      ctx.lineTo(-16, -46);
      ctx.moveTo(18, 0);
      ctx.lineTo(24, -34);
      ctx.stroke();
      // Tiny glowing lantern inside cabin
      ctx.fillStyle = 'rgba(253, 224, 71, 0.65)';
      ctx.beginPath();
      ctx.arc(24, 10, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawVintageDivingBell(ctx, x, y) {
      ctx.save();
      ctx.translate(x, y);
      // Cable
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(0, -90);
      ctx.stroke();
      // Brass bell dome
      ctx.fillStyle = '#B45309';
      ctx.beginPath();
      ctx.arc(0, 0, 18, Math.PI, 0);
      ctx.lineTo(22, 18);
      ctx.lineTo(-22, 18);
      ctx.closePath();
      ctx.fill();
      // Glowing glass porthole
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(0, 2, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawHydrothermalVent(ctx, x, y) {
      ctx.save();
      ctx.translate(x, y);
      // Shimmering heated plume rising
      for (let i = 0; i < 4; i++) {
        const py = -22 - ((this.time * 28 + i * 24) % 96);
        const px = Math.sin(this.time * 2 + i) * 7;
        const alpha = clamp(1 - (-py - 22) / 96, 0, 0.32);
        ctx.fillStyle = `rgba(192, 132, 252, ${alpha})`;
        ctx.beginPath();
        ctx.arc(px, py, 10 + i * 3, 0, Math.PI * 2);
        ctx.fill();
      }
      // Chimney cone
      ctx.fillStyle = '#140C20';
      ctx.beginPath();
      ctx.moveTo(-26, 48);
      ctx.lineTo(-10, -20);
      ctx.lineTo(10, -20);
      ctx.lineTo(28, 48);
      ctx.closePath();
      ctx.fill();
      // Glowing mouth
      ctx.fillStyle = 'rgba(251, 146, 60, 0.72)';
      ctx.beginPath();
      ctx.ellipse(0, -20, 9, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawBuriedRelic(ctx, x, y) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(0.22);
      ctx.fillStyle = '#D97706';
      ctx.beginPath();
      ctx.ellipse(0, 4, 13, 17, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-5, -18, 10, 8);
      ctx.strokeStyle = '#FBBF24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(-13, -4, 6, Math.PI * 0.5, Math.PI * 1.5);
      ctx.arc(13, -4, 6, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.stroke();
      ctx.restore();
    }

    _drawFireSalamander(ctx, x, y) {
      ctx.save();
      ctx.translate(x, y);
      const wiggle = Math.sin(this.time * 4) * 5;
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-24, wiggle);
      ctx.quadraticCurveTo(-4, -wiggle, 18, 0);
      ctx.stroke();
      ctx.fillStyle = '#FB923C';
      ctx.beginPath();
      ctx.arc(20, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFDF0';
      ctx.beginPath();
      ctx.arc(22, -2, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawRubberDuck(ctx, x, y) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.sin(this.time * 2.4) * 0.1);
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.ellipse(0, 4, 12, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(7, -5, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FB923C';
      ctx.beginPath();
      ctx.moveTo(12, -5);
      ctx.lineTo(18, -3.5);
      ctx.lineTo(12, -2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(9, -6.5, 1.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawCapybaraFloat(ctx, x, y) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.sin(this.time * 1.8) * 0.06);
      ctx.fillStyle = '#FB7185';
      ctx.beginPath();
      ctx.ellipse(0, 6, 24, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#925B36';
      ctx.beginPath();
      ctx.roundRect(-14, -14, 28, 19, 8);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-8, -14, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#3B1E0D';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(3, -8);
      ctx.lineTo(8, -8);
      ctx.stroke();
      ctx.fillStyle = '#FB923C';
      ctx.beginPath();
      ctx.arc(2, -18, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4ADE80';
      ctx.beginPath();
      ctx.ellipse(4, -22, 3, 1.4, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawTinyDiver(ctx, x, y) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.15 + Math.sin(this.time * 2) * 0.06);
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.roundRect(-16, -5, 26, 10, 5);
      ctx.fill();
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.moveTo(-16, -2);
      ctx.lineTo(-27, -7);
      ctx.lineTo(-25, 1);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.roundRect(-10, -10, 14, 5, 2.5);
      ctx.fill();
      ctx.fillStyle = '#FDBA74';
      ctx.beginPath();
      ctx.arc(14, -1, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(15, -4, 5, 4);
      ctx.restore();
    }

    _drawSeaTurtle(ctx, x, y) {
      ctx.save();
      ctx.translate(x, y);
      const flap = Math.sin(this.time * 3.2) * 0.35;
      ctx.fillStyle = 'rgba(45, 212, 191, 0.65)';
      ctx.save();
      ctx.translate(4, 6);
      ctx.rotate(flap);
      ctx.beginPath();
      ctx.ellipse(0, 10, 6, 15, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.translate(4, -6);
      ctx.rotate(-flap);
      ctx.beginPath();
      ctx.ellipse(0, -10, 5, 13, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = 'rgba(15, 118, 110, 0.85)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 22, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(153, 246, 228, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = 'rgba(45, 212, 191, 0.78)';
      ctx.beginPath();
      ctx.ellipse(25, 0, 8, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawTreasureChest(ctx, x, y) {
      ctx.save();
      ctx.translate(x, y);
      const glow = ctx.createRadialGradient(0, -4, 2, 0, -4, 34);
      glow.addColorStop(0, 'rgba(255, 209, 102, 0.55)');
      glow.addColorStop(1, 'rgba(255, 209, 102, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, -4, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#78350F';
      ctx.beginPath();
      ctx.roundRect(-20, -4, 40, 22, 4);
      ctx.fill();
      ctx.fillStyle = '#92400E';
      ctx.beginPath();
      ctx.roundRect(-21, -18, 42, 11, 5);
      ctx.fill();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(-8, -5, 4.5, 0, Math.PI * 2);
      ctx.arc(0, -7, 5, 0, Math.PI * 2);
      ctx.arc(9, -5, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F5B700';
      ctx.fillRect(-3, -4, 6, 9);
      ctx.restore();
    }

    _drawUnderwaterPineapple(ctx, x, y) {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = '#15803D';
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(-14, -44);
      ctx.lineTo(-4, -30);
      ctx.lineTo(0, -48);
      ctx.lineTo(5, -30);
      ctx.lineTo(15, -43);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.ellipse(0, 0, 20, 27, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#7DD3FC';
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(-6, -8, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#64748B';
      ctx.beginPath();
      ctx.roundRect(-6, 8, 12, 17, [6, 6, 0, 0]);
      ctx.fill();
      ctx.restore();
    }

    _drawCoolPenguin(ctx, x, y) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.18);
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.ellipse(0, 0, 18, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(0, 3, 12, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FB923C';
      ctx.beginPath();
      ctx.moveTo(-17, -1);
      ctx.lineTo(-24, 1);
      ctx.lineTo(-17, 3);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#F5B700';
      ctx.fillRect(-14, -4, 7, 3);
      ctx.restore();
    }

    _drawMantaRay(ctx, x, y) {
      ctx.save();
      ctx.translate(x, y);
      const wing = Math.sin(this.time * 2.2) * 8;
      ctx.fillStyle = 'rgba(30, 58, 138, 0.58)';
      ctx.beginPath();
      ctx.moveTo(-26, 0);
      ctx.quadraticCurveTo(0, -28 + wing, 20, 0);
      ctx.quadraticCurveTo(0, 28 - wing, -26, 0);
      ctx.fill();
      ctx.strokeStyle = 'rgba(30, 58, 138, 0.58)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(18, 0);
      ctx.quadraticCurveTo(36, 4, 52, -2);
      ctx.stroke();
      ctx.restore();
    }

    _drawMessageBottle(ctx, x, y) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.4 + Math.sin(this.time * 1.4) * 0.12);
      ctx.fillStyle = 'rgba(186, 230, 253, 0.28)';
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-8, -10, 16, 24, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(-3.5, -17, 7, 7);
      ctx.fillStyle = '#B45309';
      ctx.fillRect(-3, -20, 6, 4);
      ctx.fillStyle = '#FEF3C7';
      ctx.fillRect(-3, -5, 6, 14);
      ctx.restore();
    }

    _drawScubaCat(ctx, x, y) {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = '#FB923C';
      ctx.beginPath();
      ctx.ellipse(-6, 10, 14, 9, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, -4, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-8, -10);
      ctx.lineTo(-10, -19);
      ctx.lineTo(-2, -13);
      ctx.moveTo(8, -10);
      ctx.lineTo(10, -19);
      ctx.lineTo(2, -13);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(-3.5, -4, 1.5, 0, Math.PI * 2);
      ctx.arc(3.5, -4, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
      ctx.fillStyle = 'rgba(186, 230, 253, 0.16)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -5, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    _drawGiantSquid(ctx, x, y) {
      ctx.save();
      ctx.translate(x, y + Math.sin(this.time * 1.1) * 10);
      ctx.fillStyle = 'rgba(139, 92, 246, 0.36)';
      ctx.beginPath();
      ctx.moveTo(-20, -46);
      ctx.quadraticCurveTo(0, -76, 20, -46);
      ctx.quadraticCurveTo(22, 0, 10, 16);
      ctx.lineTo(-10, 16);
      ctx.quadraticCurveTo(-22, 0, -20, -46);
      ctx.fill();
      ctx.fillStyle = '#5EEAD4';
      ctx.beginPath();
      ctx.arc(-7, 4, 3.8, 0, Math.PI * 2);
      ctx.arc(7, 4, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(167, 139, 250, 0.44)';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 4.5, 16);
        ctx.quadraticCurveTo(
          i * 10 + Math.sin(this.time * 2 + i) * 12,
          48,
          i * 12 + Math.cos(this.time * 1.6 + i) * 14,
          82
        );
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawSunkenUFO(ctx, x, y) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.14);
      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 46);
      glow.addColorStop(0, 'rgba(94, 234, 212, 0.42)');
      glow.addColorStop(1, 'rgba(94, 234, 212, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 46, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(165, 243, 252, 0.55)';
      ctx.beginPath();
      ctx.arc(0, -4, 15, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.ellipse(0, 0, 32, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      for (let i = -2; i <= 2; i++) {
        const on = Math.sin(this.time * 5 + i) > 0;
        ctx.fillStyle = on ? '#5EEAD4' : '#334155';
        ctx.beginPath();
        ctx.arc(i * 10, 1, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawDinoFossil(ctx, x, y) {
      ctx.save();
      ctx.translate(x, y);
      ctx.strokeStyle = 'rgba(247, 244, 235, 0.52)';
      ctx.fillStyle = 'rgba(247, 244, 235, 0.46)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-36, 4);
      ctx.quadraticCurveTo(-8, -4, 18, 0);
      ctx.stroke();
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.arc(-26 + i * 9, 6, 7, -0.4, 2.3);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.roundRect(18, -11, 20, 12, 4);
      ctx.fill();
      ctx.fillStyle = '#1A1110';
      ctx.beginPath();
      ctx.arc(27, -6, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawCrystalCluster(ctx, x, y) {
      ctx.save();
      ctx.translate(x, y);
      const shards = [
        [-12, 0, 13, 38, -0.35, '#C084FC'],
        [4, -8, 16, 48, 0.12, '#E879F9'],
        [20, 6, 12, 32, 0.45, '#38BDF8'],
      ];
      for (const [sx, sy, sw, sh, rot, col] of shards) {
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(rot);
        ctx.fillStyle = col;
        ctx.globalAlpha = 0.82;
        ctx.beginPath();
        ctx.moveTo(-sw / 2, 0);
        ctx.lineTo(0, -sh);
        ctx.lineTo(sw / 2, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    _drawMinerMole(ctx, x, y) {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = '#090306';
      ctx.beginPath();
      ctx.arc(0, 4, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#78716C';
      ctx.beginPath();
      ctx.arc(0, 6, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FDA4AF';
      ctx.beginPath();
      ctx.arc(-8, 8, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(0, -1, 15, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(-18, -2, 36, 4);
      const beam = ctx.createRadialGradient(-13, -6, 1, -38, -6, 36);
      beam.addColorStop(0, 'rgba(254, 249, 195, 0.85)');
      beam.addColorStop(1, 'rgba(254, 249, 195, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.arc(-28, -6, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawGoldenLeaf(ctx, x, y, rot) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot + Math.sin(this.time * 1.6) * 0.05);
      ctx.fillStyle = 'rgba(74, 222, 128, 0.24)';
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.36)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, 22, 54, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    _drawZoneWatermark(ctx, x, y, text, color) {
      if (this.width < 720) return;
      ctx.save();
      ctx.fillStyle = color;
      ctx.font = '700 11px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(text, x, y);
      ctx.restore();
    }

    _drawMiniBanana(ctx, x, y, scale) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      ctx.fillStyle = '#FFE066';
      ctx.strokeStyle = '#C27803';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-8, -5);
      ctx.quadraticCurveTo(0, 10, 10, -3);
      ctx.quadraticCurveTo(2, 3, -8, -5);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    _drawParticles(ctx, w, h, d) {
      ctx.save();
      for (const p of this.particles) {
        const px = p.x * w + Math.sin(this.time * 1.4 + p.phase) * 10;
        const py = p.y * h;
        if (d < 3.5 / MAX_BAND) {
          ctx.strokeStyle = `rgba(255, 255, 255, ${p.alpha * 0.42})`;
          ctx.fillStyle = `rgba(255, 255, 255, ${p.alpha * 0.12})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(px, py, p.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (d < 6 / MAX_BAND) {
          ctx.fillStyle =
            p.phase > 3
              ? `rgba(46, 196, 182, ${p.alpha * 0.85})`
              : `rgba(192, 132, 252, ${p.alpha * 0.85})`;
          ctx.beginPath();
          ctx.arc(px, py, p.r * 0.72, 0, Math.PI * 2);
          ctx.fill();
        } else if (d < 7.8 / MAX_BAND) {
          ctx.fillStyle =
            p.phase > 3
              ? `rgba(232, 121, 249, ${p.alpha * 0.85})`
              : `rgba(125, 211, 252, ${p.alpha * 0.78})`;
          ctx.beginPath();
          ctx.arc(px, py, p.r * 0.7, 0, Math.PI * 2);
          ctx.fill();
        } else if (d < 10.5 / MAX_BAND) {
          ctx.fillStyle =
            p.phase > 3
              ? `rgba(255, 209, 102, ${p.alpha * 0.9})`
              : `rgba(251, 146, 60, ${p.alpha * 0.85})`;
          ctx.beginPath();
          ctx.arc(px, py, p.r * 0.72, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = `rgba(255, 226, 128, ${p.alpha * 0.88})`;
          ctx.beginPath();
          ctx.arc(px, py, p.r * 0.68, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    _drawProbe(ctx, x, y, d, diving, tilt, speedNorm) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(tilt + (diving ? Math.sin(this.time * (6 + speedNorm * 10)) * 0.024 : 0));

      if (d > 2 / MAX_BAND && d < 8 / MAX_BAND) {
        const beamAlpha = clamp(1 - Math.abs(d - 5 / MAX_BAND) / (3 / MAX_BAND), 0.16, 0.45);
        const cone = ctx.createLinearGradient(0, 18, 0, 165);
        cone.addColorStop(0, `rgba(255, 248, 210, ${beamAlpha})`);
        cone.addColorStop(1, 'rgba(255, 248, 210, 0)');
        ctx.fillStyle = cone;
        ctx.beginPath();
        ctx.moveTo(-10, 18);
        ctx.lineTo(10, 18);
        ctx.lineTo(62, 165);
        ctx.lineTo(-62, 165);
        ctx.closePath();
        ctx.fill();
      }

      if (diving && speedNorm > 0.05) {
        const jetLen = 30 + speedNorm * 34;
        const jetGrad = ctx.createLinearGradient(0, -24, 0, -24 - jetLen);
        jetGrad.addColorStop(0, d > 7 / MAX_BAND ? 'rgba(255, 209, 102, 0.85)' : 'rgba(255, 255, 255, 0.72)');
        jetGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = jetGrad;
        ctx.beginPath();
        ctx.moveTo(-7, -24);
        ctx.lineTo(7, -24);
        ctx.lineTo(0, -24 - jetLen - Math.sin(this.time * 24) * 5);
        ctx.closePath();
        ctx.fill();
      }

      ctx.fillStyle = '#F43F5E';
      ctx.beginPath();
      ctx.roundRect(-29, -5, 10, 14, 4);
      ctx.roundRect(19, -5, 10, 14, 4);
      ctx.fill();

      const hullGrad = ctx.createLinearGradient(-20, -20, 20, 20);
      hullGrad.addColorStop(0, '#FFFDF5');
      hullGrad.addColorStop(0.55, '#FFE066');
      hullGrad.addColorStop(1, '#F5B700');
      ctx.fillStyle = hullGrad;
      ctx.beginPath();
      ctx.roundRect(-21, -22, 42, 42, 18);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(-8, -27, 16, 7, 3.5);
      ctx.fill();

      const glassGrad = ctx.createRadialGradient(-3, -3, 2, 0, 0, 11.5);
      glassGrad.addColorStop(0, '#E0F2FE');
      glassGrad.addColorStop(0.55, '#38BDF8');
      glassGrad.addColorStop(1, '#0C4A6E');
      ctx.fillStyle = glassGrad;
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.arc(-3.5, -3.5, 2.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { DiveRenderer, suspenseDecelEase, MAX_BAND };
  }
  root.UmEmUmMilhao = root.UmEmUmMilhao || {};
  root.UmEmUmMilhao.DiveRenderer = DiveRenderer;
})(typeof window !== 'undefined' ? window : globalThis);
